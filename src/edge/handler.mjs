/**
 * Shared Edge Serverless Request Handler for Mireo Source Bridge.
 * Zero Node.js built-in imports; runs natively on:
 * - Cloudflare Workers (KV + Static Assets)
 * - Tencent EdgeOne Pages (Edge Functions + KV)
 * - Aliyun ESA Pages (Edge Routine + EdgeKV)
 */

import { kgProvider } from "../providers/kg.mjs";
import { kwProvider } from "../providers/kw.mjs";
import { txProvider } from "../providers/tx.mjs";
import { wyProvider } from "../providers/wy.mjs";
import { resolveWithHttpTemplate } from "../runners/http-runner.mjs";
import { parseLxScriptToHttpTemplate } from "../runners/lx-parser.mjs";
import {
  PLATFORM_ORDER,
  SUPPORTED_PLATFORMS,
  buildChannelsForSource,
  buildQualityCandidates,
  inferAudioFormat,
} from "../shared/platforms.mjs";
import {
  DEFAULT_STATS_TIMEZONE,
  buildStatsResponse,
  cacheTrackHints,
  ensureStats,
  getTrackHint,
  recordPlaybackEvent,
  recordStreamPlay,
  resetStats,
  validatePlaybackEventPayload,
} from "../shared/stats.mjs";

const PROVIDERS = {
  wy: wyProvider,
  tx: txProvider,
  kw: kwProvider,
  kg: kgProvider,
};

const KV_STATE_KEY = "mireo_bridge_state_v1";
const COOKIE_NAME = "mireo_bridge_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const encoder = new TextEncoder();
const trackHintCache = new Map();

// ---------------------------------------------------------------------------
// Web Crypto Helpers
// ---------------------------------------------------------------------------

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function randomHex(byteLength) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

async function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(hashA, hashB);
  }
  const viewA = new Uint8Array(hashA);
  const viewB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < viewA.length; i += 1) diff |= viewA[i] ^ viewB[i];
  return diff === 0;
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    baseKey,
    256
  );
  return `pbkdf2:${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "pbkdf2") return false;
  const [, saltHex, expectedHex] = parts;
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password ?? "")),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations: 100000, hash: "SHA-256" },
    baseKey,
    256
  );
  return constantTimeEqual(toHex(new Uint8Array(bits)), expectedHex);
}

async function signHmac(message, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(new Uint8Array(sig));
}

async function buildSessionCookieHeader(secret, isHttps) {
  const exp = String(Date.now() + SESSION_TTL_MS);
  const sig = await signHmac(exp, secret);
  const token = encodeURIComponent(`${exp}.${sig}`);
  const securePart = isHttps ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax${securePart}; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}

async function verifySessionCookie(request, state) {
  if (!state.adminPasswordHash) return false;
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  let val;
  try {
    val = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  } catch {
    return false;
  }
  const dot = val.indexOf(".");
  if (dot <= 0) return false;
  const payload = val.slice(0, dot);
  const sig = val.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = await signHmac(payload, state.sessionSecret);
  return constantTimeEqual(sig, expected);
}

// ---------------------------------------------------------------------------
// Platform-Agnostic KV Persistence
// ---------------------------------------------------------------------------

async function loadState(kv, envVars, requestOrigin, runtimeName, statsTimeZone = DEFAULT_STATS_TIMEZONE) {
  if (!kv) {
    throw Object.assign(
      new Error(`未配置或未绑定边缘 KV 存储（当前运行环境：${runtimeName}），请按 README 绑定 KV 后重试。`),
      { httpStatus: 500, errorCode: "kv_not_bound" }
    );
  }
  const raw = await kv.get(KV_STATE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const loaded = {
        schemaVersion: 1,
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        sessionSecret: parsed.sessionSecret || randomHex(32),
        service: {
          id: parsed.service?.id || "mireo-source-bridge",
          name: parsed.service?.name || "Mireo 聚合音源",
          description:
            parsed.service?.description ||
            `运行在 ${runtimeName} 的通用觅乐 Open Source API v1 音源转换服务`,
          publicBaseUrl: (parsed.service?.publicBaseUrl || requestOrigin).replace(/\/+$/, ""),
        },
        auth: {
          mireoToken: parsed.auth?.mireoToken || `mireo_${randomHex(24)}`,
          autoQualityFallback: parsed.auth?.autoQualityFallback ?? true,
        },
        activeSourceId: parsed.activeSourceId ?? null,
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
        stats: parsed.stats ?? null,
      };
      ensureStats(loaded, statsTimeZone);
      return loaded;
    } catch {
      // fall through to fresh state
    }
  }

  const initial = {
    schemaVersion: 1,
    adminPasswordHash: envVars?.ADMIN_PASSWORD ? await hashPassword(envVars.ADMIN_PASSWORD) : null,
    sessionSecret: envVars?.SESSION_SECRET || randomHex(32),
    service: {
      id: envVars?.SERVICE_ID || "mireo-source-bridge",
      name: envVars?.SERVICE_NAME || "Mireo 聚合音源",
      description: `运行在 ${runtimeName} 的通用觅乐 Open Source API v1 音源转换服务`,
      publicBaseUrl: (envVars?.PUBLIC_BASE_URL || requestOrigin).replace(/\/+$/, ""),
    },
    auth: {
      mireoToken: envVars?.MIREO_TOKEN || `mireo_${randomHex(24)}`,
      autoQualityFallback: true,
    },
    activeSourceId: null,
    sources: [],
  };
  ensureStats(initial, statsTimeZone);

  await saveState(kv, initial);
  return initial;
}

async function saveState(kv, state, options = undefined) {
  await kv.put(KV_STATE_KEY, JSON.stringify(state), options);
}

function getActiveSource(state) {
  if (!state.sources.length) return null;
  if (state.activeSourceId) {
    const found = state.sources.find((s) => s.id === state.activeSourceId);
    if (found) return found;
  }
  return state.sources[0];
}

function buildMireoConfig(state, overrideBaseUrl = null) {
  const baseURL = (overrideBaseUrl || state.service.publicBaseUrl).replace(/\/+$/, "");
  return {
    schema: "mireo.source.v1",
    name: state.service.name,
    baseURL,
    auth: { type: "bearer", token: state.auth.mireoToken },
  };
}

function buildMireoDeepLink(state, overrideBaseUrl = null) {
  const cfg = buildMireoConfig(state, overrideBaseUrl);
  const params = new URLSearchParams({
    v: "1",
    name: cfg.name,
    baseURL: cfg.baseURL,
    authType: "bearer",
  });
  return `mireo://source/add?${params.toString()}`;
}

function sanitizeSourceForUi(src) {
  return {
    id: src.id,
    name: src.name,
    kind: src.kind,
    sourceUrl: src.sourceUrl || null,
    meta: src.meta || {},
    template: src.template
      ? {
          ...src.template,
          apiKeyMasked: src.template.apiKey
            ? `${src.template.apiKey.slice(0, 6)}***${src.template.apiKey.slice(-4)}`
            : "",
          hasApiKey: Boolean(src.template.apiKey),
          apiKey: undefined,
        }
      : null,
    detectedPlatforms: src.detectedPlatforms || {},
    enabledPlatforms: src.enabledPlatforms || [],
    createdAt: src.createdAt,
    updatedAt: src.updatedAt,
  };
}

function jsonRes(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function errorRes(status, code, message, extraHeaders = {}) {
  return jsonRes(status, { error: { code, message } }, extraHeaders);
}

function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function parsePage(urlObj) {
  const raw = urlObj.searchParams.get("page");
  if (!raw) return 1;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}

async function resolveStream(state, source, platform, trackId, requestedQuality) {
  if (!source) {
    throw Object.assign(new Error("尚未配置任何可用音源，请先打开 Web 管理页面导入音源。"), {
      httpStatus: 503,
      errorCode: "no_source_configured",
    });
  }
  const detectedQualities =
    source.detectedPlatforms?.[platform]?.qualities ||
    SUPPORTED_PLATFORMS[platform]?.defaultQualities ||
    [requestedQuality];

  const candidates = buildQualityCandidates(
    detectedQualities,
    requestedQuality,
    Boolean(state.auth.autoQualityFallback)
  );

  let lastError = null;
  for (const q of candidates) {
    try {
      const resolved = await resolveWithHttpTemplate(source, platform, trackId, q);
      if (!resolved?.url || !/^https?:\/\//i.test(resolved.url)) {
        throw Object.assign(new Error("音源未返回有效的 HTTP/HTTPS 音频地址"), {
          httpStatus: 502,
          errorCode: "upstream_error",
        });
      }
      const actualQuality = resolved.quality || q;
      const { fileExtension, mimeType } = inferAudioFormat(resolved.url, actualQuality);
      return {
        url: resolved.url,
        quality: actualQuality,
        mimeType,
        fileExtension,
        expiresAt: null,
        requiresAuth: false,
      };
    } catch (err) {
      lastError = err;
      if (err?.httpStatus === 403) throw err;
    }
  }

  const finalErr = lastError || new Error("无法解析音频流");
  if (!finalErr.httpStatus) finalErr.httpStatus = 502;
  if (!finalErr.errorCode) finalErr.errorCode = "upstream_error";
  throw finalErr;
}

// ---------------------------------------------------------------------------
// Mireo Open Source API v1 Router
// ---------------------------------------------------------------------------

async function handleMireoV1(request, urlObj, pathname, kv, state, statsTimeZone) {
  const method = request.method.toUpperCase();
  const isPlaybackEventRoute = /^\/v1\/channels\/[^/]+\/playback\/events$/.test(pathname);
  if (isPlaybackEventRoute) {
    if (method !== "POST") {
      return errorRes(405, "method_not_allowed", `Method ${method} is not supported.`);
    }
  } else if (method !== "GET") {
    return errorRes(405, "method_not_allowed", `Method ${method} is not supported.`);
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const authorized = token && (await constantTimeEqual(token, state.auth.mireoToken));
  if (!authorized) {
    return errorRes(401, "unauthorized", "Missing or invalid Bearer token.", {
      "WWW-Authenticate": 'Bearer realm="Mireo"',
    });
  }

  const activeSource = getActiveSource(state);
  const channels = buildChannelsForSource(activeSource);

  if (pathname === "/v1/manifest") {
    return jsonRes(200, {
      protocolVersion: "1.0",
      service: {
        id: state.service.id,
        name: state.service.name,
        description: state.service.description,
        homepage: state.service.publicBaseUrl || "https://openapi.mmusic.vip",
      },
      auth: { methods: ["bearer"] },
      channels,
    });
  }

  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "v1" || parts[1] !== "channels" || parts.length < 4) {
    return errorRes(404, "not_found", "Endpoint not found.");
  }

  const channelId = safeDecode(parts[2]);
  if (!channelId) return errorRes(400, "bad_request", "Invalid channelId encoding.");
  const channel = channels.find((c) => c.id === channelId);
  const provider = channel ? PROVIDERS[channel.id] : null;
  if (!channel || !provider) {
    return errorRes(404, "not_found", `Unknown or disabled channel "${channelId}".`);
  }

  const sub = parts.slice(3);

  if (sub.length === 2 && sub[0] === "tracks" && sub[1] === "search") {
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return errorRes(400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return errorRes(400, "bad_request", '"page" must be an integer >= 1.');
    const data = await provider.searchTracks(q, page);
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return jsonRes(200, data);
  }

  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "stream") {
    const trackId = safeDecode(sub[1]);
    const quality = (urlObj.searchParams.get("quality") || "").trim();
    if (!trackId) return errorRes(400, "bad_request", "Invalid trackId.");
    if (!quality) return errorRes(400, "bad_request", 'Query parameter "quality" is required.');
    if (!channel.qualities.includes(quality)) {
      return errorRes(400, "invalid_quality", `Unsupported quality "${quality}" for channel "${channel.id}".`);
    }
    const stream = await resolveStream(state, activeSource, channel.id, trackId, quality);
    recordStreamPlay(state, {
      channel: channel.id,
      trackId,
      quality: stream.quality || quality,
      trackMeta: getTrackHint(trackHintCache, channel.id, trackId),
      timeZone: statsTimeZone,
    });
    await saveState(kv, state, { preserveMetaCache: true });
    return jsonRes(200, stream);
  }

  if (method === "POST" && sub.length === 2 && sub[0] === "playback" && sub[1] === "events") {
    if (!channel.capabilities.scrobble) {
      return errorRes(404, "not_supported", "Scrobble capability is disabled for this channel.");
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return errorRes(400, "bad_request", "Request body must be valid JSON.");
    }
    const validationError = validatePlaybackEventPayload(body);
    if (validationError) {
      return errorRes(400, "bad_request", validationError);
    }
    const result = recordPlaybackEvent(state, {
      channel: channel.id,
      payload: body,
      trackMeta: getTrackHint(trackHintCache, channel.id, body.trackId),
      timeZone: statsTimeZone,
    });
    if (result.changed) {
      await saveState(kv, state, { preserveMetaCache: true });
    }
    return jsonRes(200, { accepted: result.accepted, deduplicated: result.deduplicated });
  }

  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "lyrics") {
    if (!channel.capabilities.lyrics || !provider.getLyrics) {
      return errorRes(404, "not_supported", "Lyrics disabled.");
    }
    const trackId = safeDecode(sub[1]);
    if (!trackId) return errorRes(400, "bad_request", "Invalid trackId.");
    const lyrics = await provider.getLyrics(trackId);
    if (!lyrics || !lyrics.text) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    return jsonRes(200, lyrics);
  }

  if (sub.length === 2 && sub[0] === "tracks") {
    const trackId = safeDecode(sub[1]);
    if (!trackId || !provider.getTrack) return errorRes(404, "not_found", "Track not found.");
    const track = await provider.getTrack(trackId);
    if (track) cacheTrackHints(trackHintCache, channel.id, track);
    return track ? jsonRes(200, track) : errorRes(404, "not_found", "Track not found.");
  }

  if (sub.length === 2 && sub[0] === "albums" && sub[1] === "search") {
    if (!channel.capabilities.searchAlbums || !provider.searchAlbums) {
      return errorRes(404, "not_supported", "Album search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchAlbums(q, page));
  }
  if (sub.length === 3 && sub[0] === "albums" && sub[2] === "tracks") {
    if (!channel.capabilities.searchAlbums || !provider.getAlbumTracks) {
      return errorRes(404, "not_supported", "Album tracks disabled.");
    }
    const albumId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!albumId || page === null) return errorRes(400, "bad_request", "Invalid parameters.");
    const data = await provider.getAlbumTracks(albumId, page);
    if (data) cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Album not found.");
  }

  if (sub.length === 2 && sub[0] === "artists" && sub[1] === "search") {
    if (!channel.capabilities.searchArtists || !provider.searchArtists) {
      return errorRes(404, "not_supported", "Artist search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchArtists(q, page));
  }
  if (sub.length === 3 && sub[0] === "artists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchArtists || !provider.getArtistTracks) {
      return errorRes(404, "not_supported", "Artist tracks disabled.");
    }
    const artistId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!artistId || page === null) return errorRes(400, "bad_request", "Invalid parameters.");
    const data = await provider.getArtistTracks(artistId, page);
    if (data) cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Artist not found.");
  }
  if (sub.length === 2 && sub[0] === "artists") {
    if (!channel.capabilities.searchArtists || !provider.getArtistProfile) {
      return errorRes(404, "not_supported", "Artist profile disabled.");
    }
    const artistId = safeDecode(sub[1]);
    if (!artistId) return errorRes(400, "bad_request", "Invalid artistId.");
    const data = await provider.getArtistProfile(artistId);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Artist not found.");
  }

  if (sub.length === 2 && sub[0] === "playlists" && sub[1] === "search") {
    if (!channel.capabilities.searchPlaylists || !provider.searchPlaylists) {
      return errorRes(404, "not_supported", "Playlist search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchPlaylists(q, page));
  }
  if (sub.length === 3 && sub[0] === "playlists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchPlaylists || !provider.getPlaylistTracks) {
      return errorRes(404, "not_supported", "Playlist tracks disabled.");
    }
    const playlistId = safeDecode(sub[1]);
    if (!playlistId) return errorRes(400, "bad_request", "Invalid playlistId.");
    const data = await provider.getPlaylistTracks(playlistId, urlObj.searchParams.get("cursor") || null);
    if (data) cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Playlist not found.");
  }

  if (sub.length === 1 && sub[0] === "charts") {
    if (!channel.capabilities.charts || !provider.listChartGroups) {
      return errorRes(404, "not_supported", "Charts disabled.");
    }
    return jsonRes(200, await provider.listChartGroups());
  }
  if (sub.length === 3 && sub[0] === "charts" && sub[2] === "tracks") {
    if (!channel.capabilities.charts || !provider.getChartTracks) {
      return errorRes(404, "not_supported", "Chart tracks disabled.");
    }
    const chartId = safeDecode(sub[1]);
    if (!chartId) return errorRes(400, "bad_request", "Invalid chartId.");
    const data = await provider.getChartTracks(chartId, urlObj.searchParams.get("cursor") || null);
    if (data) cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Chart not found.");
  }

  if (sub.length === 2 && sub[0] === "discover") {
    const section = safeDecode(sub[1]);
    if (
      !channel.capabilities.discover ||
      !provider.discover ||
      !section ||
      !channel.discoverySections.includes(section)
    ) {
      return errorRes(404, "not_found", `Discovery section "${section}" not available.`);
    }
    const data = await provider.discover(section, urlObj.searchParams.get("cursor") || null);
    if (data) cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Discovery section not found.");
  }

  return errorRes(404, "not_found", "Endpoint not found.");
}

// ---------------------------------------------------------------------------
// Admin API Router
// ---------------------------------------------------------------------------

async function fetchRemoteScript(sourceUrl) {
  const parsed = new URL(sourceUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw Object.assign(new Error("仅支持 http:// 或 https:// 音源地址"), { httpStatus: 400 });
  }
  const res = await fetch(parsed.href, {
    headers: { "User-Agent": "lx-music-desktop/2.0.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw Object.assign(new Error(`拉取脚本失败 (HTTP ${res.status})`), { httpStatus: 502 });
  }
  const text = await res.text();
  if (text.length > 512 * 1024) {
    throw Object.assign(new Error("脚本文件过大（超过 512KB）"), { httpStatus: 400 });
  }
  return text;
}

async function handleAdminApi(request, urlObj, pathname, kv, state, runtime, statsTimeZone) {
  const method = request.method.toUpperCase();
  const isHttps = urlObj.protocol === "https:";

  if (method === "GET" && pathname === "/admin/api/auth/status") {
    return jsonRes(200, {
      initialized: Boolean(state.adminPasswordHash),
      authenticated: await verifySessionCookie(request, state),
      hasSources: state.sources.length > 0,
      runtime,
    });
  }

  if (method === "POST" && pathname === "/admin/api/auth/setup") {
    if (state.adminPasswordHash) {
      return errorRes(409, "already_initialized", "管理员密码已初始化，请直接登录。");
    }
    const body = await request.json().catch(() => ({}));
    const password = String(body.password || "");
    if (password.length < 6 || password.length > 128) {
      return errorRes(400, "bad_request", "密码长度需在 6 ~ 128 位之间。");
    }
    state.adminPasswordHash = await hashPassword(password);
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      state.service.publicBaseUrl = body.publicBaseUrl.trim().replace(/\/+$/, "");
    }
    await saveState(kv, state);
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": await buildSessionCookieHeader(state.sessionSecret, isHttps),
    });
  }

  if (method === "POST" && pathname === "/admin/api/auth/login") {
    if (!state.adminPasswordHash) {
      return errorRes(400, "not_initialized", "请先初始化管理员密码。");
    }
    const body = await request.json().catch(() => ({}));
    if (!(await verifyPassword(body.password, state.adminPasswordHash))) {
      return errorRes(401, "invalid_credentials", "管理员密码错误。");
    }
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": await buildSessionCookieHeader(state.sessionSecret, isHttps),
    });
  }

  if (method === "POST" && pathname === "/admin/api/auth/logout") {
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    });
  }

  if (!(await verifySessionCookie(request, state))) {
    return errorRes(401, "unauthorized", "请先登录管理后台。");
  }

  if (method === "GET" && pathname === "/admin/api/stats") {
    const daysParam = urlObj.searchParams.get("days");
    const days = daysParam ? Number(daysParam) : 30;
    return jsonRes(200, buildStatsResponse(state, days, statsTimeZone));
  }

  if (method === "DELETE" && pathname === "/admin/api/stats") {
    resetStats(state);
    await saveState(kv, state, { preserveMetaCache: true });
    return jsonRes(200, { ok: true });
  }

  if (method === "GET" && pathname === "/admin/api/state") {
    const active = getActiveSource(state);
    const effectiveBase = state.service.publicBaseUrl || urlObj.origin;
    return jsonRes(200, {
      runtime,
      service: state.service,
      suggestedBaseUrl: urlObj.origin,
      auth: {
        mireoToken: state.auth.mireoToken,
        autoQualityFallback: state.auth.autoQualityFallback,
      },
      activeSourceId: active?.id || null,
      activeChannels: buildChannelsForSource(active),
      sources: state.sources.map(sanitizeSourceForUi),
      mireoConfig: buildMireoConfig(state, effectiveBase),
      deepLink: buildMireoDeepLink(state, effectiveBase),
      supportedPlatforms: Object.values(SUPPORTED_PLATFORMS).map((p) => ({
        id: p.id,
        displayName: p.displayName,
        defaultQualities: p.defaultQualities,
      })),
    });
  }

  if (method === "PUT" && pathname === "/admin/api/settings") {
    const body = await request.json().catch(() => ({}));
    if (typeof body.serviceName === "string" && body.serviceName.trim()) {
      state.service.name = body.serviceName.trim().slice(0, 80);
    }
    if (typeof body.serviceId === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(body.serviceId.trim())) {
      state.service.id = body.serviceId.trim();
    }
    if (typeof body.serviceDescription === "string") {
      state.service.description = body.serviceDescription.trim().slice(0, 300);
    }
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      const cleaned = body.publicBaseUrl.trim().replace(/\/+$/, "");
      try {
        const u = new URL(cleaned);
        if ((u.protocol !== "http:" && u.protocol !== "https:") || u.search || u.hash || u.username || u.password) {
          throw new Error("invalid");
        }
      } catch {
        return errorRes(400, "bad_request", "publicBaseUrl 必须是合法的 http:// 或 https:// 地址。");
      }
      state.service.publicBaseUrl = cleaned;
    }
    if (typeof body.autoQualityFallback === "boolean") {
      state.auth.autoQualityFallback = body.autoQualityFallback;
    }
    if (body.rotateToken === true) {
      state.auth.mireoToken = `mireo_${randomHex(24)}`;
    }
    if (typeof body.newAdminPassword === "string" && body.newAdminPassword.length >= 6) {
      state.adminPasswordHash = await hashPassword(body.newAdminPassword);
    }
    await saveState(kv, state);
    return jsonRes(200, { ok: true });
  }

  if (method === "GET" && pathname === "/admin/api/export/mireosource") {
    const cfg = buildMireoConfig(state, state.service.publicBaseUrl || urlObj.origin);
    return new Response(JSON.stringify(cfg, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="mireo-source.mireosource"',
        "Cache-Control": "no-store",
      },
    });
  }

  if (method === "POST" && pathname === "/admin/api/sources/import-lx") {
    const body = await request.json().catch(() => ({}));
    const sourceUrl =
      typeof body.sourceUrl === "string" && body.sourceUrl.trim() ? body.sourceUrl.trim() : null;
    let script = typeof body.script === "string" ? body.script : "";
    if (sourceUrl && !script.trim()) {
      script = await fetchRemoteScript(sourceUrl);
    }
    if (!script.trim()) {
      return errorRes(400, "bad_request", "请提供洛雪 .js 音源链接或粘贴脚本内容。");
    }

    const parsed = parseLxScriptToHttpTemplate(script);
    const enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(parsed.detectedPlatforms[p]));
    const now = new Date().toISOString();
    const newSource = {
      id: `src_${randomHex(6)}`,
      name: (typeof body.name === "string" && body.name.trim()) || parsed.meta.name || "已转换洛雪音源",
      kind: "http-template",
      convertedFromLx: true,
      sourceUrl,
      meta: parsed.meta,
      template: parsed.template,
      detectedPlatforms: parsed.detectedPlatforms,
      enabledPlatforms,
      createdAt: now,
      updatedAt: now,
    };

    state.sources.unshift(newSource);
    if (body.activate !== false || !state.activeSourceId) {
      state.activeSourceId = newSource.id;
    }
    await saveState(kv, state);
    return jsonRes(201, {
      source: sanitizeSourceForUi(newSource),
      activeSourceId: state.activeSourceId,
    });
  }

  if (method === "POST" && pathname === "/admin/api/sources/import-http") {
    const body = await request.json().catch(() => ({}));
    const tplUrl = String(body.url || "").trim();
    if (!tplUrl || !/^https?:\/\//i.test(tplUrl)) {
      return errorRes(400, "bad_request", "请提供合法的 http:// 或 https:// 取流接口模板地址。");
    }
    const platforms =
      Array.isArray(body.platforms) && body.platforms.length
        ? body.platforms.filter((p) => SUPPORTED_PLATFORMS[p])
        : ["wy", "tx", "kw", "kg"];
    const qualitiesInput =
      Array.isArray(body.qualities) && body.qualities.length
        ? body.qualities.map((q) => String(q).trim()).filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q))
        : ["128k", "320k", "flac"];

    const detectedPlatforms = {};
    for (const p of platforms) {
      detectedPlatforms[p] = {
        name: SUPPORTED_PLATFORMS[p].displayName,
        qualities: qualitiesInput.length ? qualitiesInput : SUPPORTED_PLATFORMS[p].defaultQualities,
      };
    }

    const platformMap = { wy: "wy", tx: "tx", kw: "kw", kg: "kg" };
    if (body.platformMap && typeof body.platformMap === "object") {
      for (const p of PLATFORM_ORDER) {
        if (typeof body.platformMap[p] === "string" && body.platformMap[p].trim()) {
          platformMap[p] = body.platformMap[p].trim();
        }
      }
    }

    const now = new Date().toISOString();
    const newSource = {
      id: `src_${randomHex(6)}`,
      name: (typeof body.name === "string" && body.name.trim()) || "自定义 HTTP 音源",
      kind: "http-template",
      sourceUrl: null,
      meta: { name: body.name || "自定义 HTTP 音源", version: "1.0", description: "通用 HTTP 取流模板" },
      template: {
        url: tplUrl,
        method: String(body.method || "GET").toUpperCase(),
        headers: body.headers && typeof body.headers === "object" ? body.headers : {},
        body: typeof body.body === "string" ? body.body : "",
        apiKey: typeof body.apiKey === "string" ? body.apiKey.trim() : "",
        responseUrlPath: typeof body.responseUrlPath === "string" ? body.responseUrlPath.trim() : "url",
        successCodePath: typeof body.successCodePath === "string" ? body.successCodePath.trim() : "",
        successCodeValue: body.successCodeValue !== undefined ? String(body.successCodeValue).trim() : "",
        platformMap,
      },
      detectedPlatforms,
      enabledPlatforms: platforms,
      createdAt: now,
      updatedAt: now,
    };

    state.sources.unshift(newSource);
    if (body.activate !== false || !state.activeSourceId) {
      state.activeSourceId = newSource.id;
    }
    await saveState(kv, state);
    return jsonRes(201, {
      source: sanitizeSourceForUi(newSource),
      activeSourceId: state.activeSourceId,
    });
  }

  const srcMatch = pathname.match(/^\/admin\/api\/sources\/([^/]+)(?:\/(activate|refresh))?$/);
  if (srcMatch) {
    const sourceId = safeDecode(srcMatch[1]);
    const action = srcMatch[2] || null;
    const idx = state.sources.findIndex((s) => s.id === sourceId);
    if (idx < 0) return errorRes(404, "not_found", "未找到指定音源。");
    const target = state.sources[idx];

    if (method === "POST" && action === "activate") {
      state.activeSourceId = target.id;
      await saveState(kv, state);
      return jsonRes(200, { ok: true, activeSourceId: target.id });
    }

    if (method === "POST" && action === "refresh") {
      if (!target.sourceUrl) {
        return errorRes(400, "bad_request", "仅通过远程链接导入的音源支持在线刷新。");
      }
      const script = await fetchRemoteScript(target.sourceUrl);
      const parsed = parseLxScriptToHttpTemplate(script);
      target.meta = parsed.meta;
      target.template = parsed.template;
      target.detectedPlatforms = parsed.detectedPlatforms;
      target.enabledPlatforms = target.enabledPlatforms.filter((p) => Boolean(parsed.detectedPlatforms[p]));
      if (!target.enabledPlatforms.length) {
        target.enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(parsed.detectedPlatforms[p]));
      }
      target.updatedAt = new Date().toISOString();
      await saveState(kv, state);
      return jsonRes(200, { source: sanitizeSourceForUi(target) });
    }

    if (method === "PATCH" && !action) {
      const body = await request.json().catch(() => ({}));
      if (typeof body.name === "string" && body.name.trim()) {
        target.name = body.name.trim().slice(0, 80);
      }
      if (Array.isArray(body.enabledPlatforms)) {
        const valid = body.enabledPlatforms.filter((p) => Boolean(target.detectedPlatforms?.[p]));
        if (!valid.length) return errorRes(400, "bad_request", "至少需要启用一个平台。");
        target.enabledPlatforms = valid;
      }
      target.updatedAt = new Date().toISOString();
      await saveState(kv, state);
      return jsonRes(200, { source: sanitizeSourceForUi(target) });
    }

    if (method === "DELETE" && !action) {
      state.sources.splice(idx, 1);
      if (state.activeSourceId === target.id) {
        state.activeSourceId = state.sources[0]?.id || null;
      }
      await saveState(kv, state);
      return jsonRes(200, { ok: true, activeSourceId: state.activeSourceId });
    }
  }

  if (method === "POST" && pathname === "/admin/api/test") {
    const body = await request.json().catch(() => ({}));
    const channel = String(body.channel || "wy").toLowerCase();
    const query = String(body.query || "周杰伦").trim() || "周杰伦";
    const quality = String(body.quality || "320k").trim() || "320k";
    const source = body.sourceId
      ? state.sources.find((s) => s.id === body.sourceId)
      : getActiveSource(state);
    const provider = PROVIDERS[channel];
    if (!provider) return errorRes(400, "bad_request", `不支持的测试平台: ${channel}`);
    if (!source) return errorRes(400, "no_source", "当前未配置任何可用音源。");

    const report = { channel, sourceName: source.name, query, requestedQuality: quality, steps: [], sampleTrack: null, stream: null };

    const t1 = Date.now();
    let sampleTrack = null;
    try {
      const searchRes = await provider.searchTracks(query, 1);
      sampleTrack = searchRes?.tracks?.[0] || null;
      report.sampleTrack = sampleTrack;
      report.steps.push({
        name: "搜索曲目 (L1)",
        ok: Boolean(sampleTrack),
        ms: Date.now() - t1,
        detail: sampleTrack
          ? `返回 ${searchRes.tracks.length} 首，首曲：${sampleTrack.title} - ${sampleTrack.artist}`
          : "未搜索到曲目",
      });
    } catch (err) {
      report.steps.push({ name: "搜索曲目 (L1)", ok: false, ms: Date.now() - t1, detail: err.message });
      return jsonRes(200, report);
    }

    if (!sampleTrack) return jsonRes(200, report);

    const t2 = Date.now();
    let stream = null;
    try {
      stream = await resolveStream(state, source, channel, sampleTrack.id, quality);
      report.stream = stream;
      report.steps.push({
        name: "解析音频直链 (L1)",
        ok: true,
        ms: Date.now() - t2,
        detail: `音质=${stream.quality}，格式=${stream.fileExtension} (${stream.mimeType})`,
      });
    } catch (err) {
      report.steps.push({ name: "解析音频直链 (L1)", ok: false, ms: Date.now() - t2, detail: err.message });
    }

    if (stream?.url) {
      const t3 = Date.now();
      try {
        const rangeRes = await fetch(stream.url, {
          headers: { Range: "bytes=0-1023" },
          signal: AbortSignal.timeout(12000),
        });
        const buf = new Uint8Array(await rangeRes.arrayBuffer());
        const cr = rangeRes.headers.get("content-range");
        const ok = rangeRes.status === 206 && Boolean(cr) && buf.length > 0 && buf.length <= 1024;
        report.steps.push({
          name: "HTTP Range 206 拖拽校验",
          ok,
          ms: Date.now() - t3,
          detail: ok
            ? `HTTP 206，Content-Range: ${cr} (${buf.length} bytes)`
            : `HTTP ${rangeRes.status}，Content-Range: ${cr || "缺失"}`,
        });
      } catch (err) {
        report.steps.push({ name: "HTTP Range 206 拖拽校验", ok: false, ms: Date.now() - t3, detail: err.message });
      }
    }

    const t4 = Date.now();
    try {
      const lrc = await provider.getLyrics(sampleTrack.id);
      report.steps.push({
        name: "歌词拉取 (L2)",
        ok: true,
        ms: Date.now() - t4,
        detail: lrc?.text ? `获取成功（${lrc.text.length} 字符）` : "该曲暂无歌词 (204)",
      });
    } catch (err) {
      report.steps.push({ name: "歌词拉取 (L2)", ok: false, ms: Date.now() - t4, detail: err.message });
    }

    return jsonRes(200, report);
  }

  return errorRes(404, "not_found", "Admin API endpoint not found.");
}

// ---------------------------------------------------------------------------
// Public Multi-Cloud Edge Entrypoint
// ---------------------------------------------------------------------------

export async function handleEdgeRequest(request, { runtime, kv, envVars = {}, serveStatic = null }) {
  const urlObj = new URL(request.url);
  const pathname = urlObj.pathname.replace(/\/+$/, "") || "/";
  const statsTimeZone = envVars?.STATS_TIMEZONE || DEFAULT_STATS_TIMEZONE;

  try {
    if (request.method === "GET" && pathname === "/health") {
      const state = await loadState(kv, envVars, urlObj.origin, runtime, statsTimeZone);
      const active = getActiveSource(state);
      return jsonRes(200, {
        status: "ok",
        runtime,
        service: state.service.id,
        activeSource: active ? { id: active.id, name: active.name, kind: active.kind } : null,
        channels: buildChannelsForSource(active).map((c) => c.id),
      });
    }

    if (pathname.startsWith("/v1/")) {
      const state = await loadState(kv, envVars, urlObj.origin, runtime, statsTimeZone);
      return await handleMireoV1(request, urlObj, pathname, kv, state, statsTimeZone);
    }

    if (pathname.startsWith("/admin/api/")) {
      const state = await loadState(kv, envVars, urlObj.origin, runtime, statsTimeZone);
      return await handleAdminApi(request, urlObj, pathname, kv, state, runtime, statsTimeZone);
    }

    if (request.method === "GET" || request.method === "HEAD") {
      if (typeof serveStatic === "function") {
        return await serveStatic(request, urlObj);
      }
      if (pathname === "/admin") {
        return Response.redirect(new URL("/", urlObj.origin).toString(), 302);
      }
      if (pathname === "/" || pathname === "/index.html") {
        return errorRes(404, "not_found", "Static UI handler is not configured.");
      }
    }

    return errorRes(404, "not_found", "Route not found.");
  } catch (err) {
    const status = Number.isInteger(err?.httpStatus) ? err.httpStatus : 502;
    const code = err?.errorCode || (status === 404 ? "not_found" : "upstream_error");
    console.error(
      JSON.stringify({
        level: "error",
        runtime,
        method: request.method,
        pathname,
        status,
        code,
        message: err?.message || String(err),
      })
    );
    return errorRes(status, code, err?.message || "Internal server error.");
  }
}
