#!/usr/bin/env node
/**
 * Mireo Source Bridge — Universal Music Source Converter & Mireo Open Source API v1 Server
 * Zero external dependencies (Node.js 18+)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { fetchAndImportLxUrl, handleAdminRequest, readJsonBody } from "./admin.mjs";
import { CONFIG, PLATFORM_ORDER } from "./config.mjs";
import { kgProvider } from "./providers/kg.mjs";
import { kwProvider } from "./providers/kw.mjs";
import { txProvider } from "./providers/tx.mjs";
import { wyProvider } from "./providers/wy.mjs";
import { resolveActiveStream } from "./resolver.mjs";
import { cacheTrackHints, getTrackHint, validatePlaybackEventPayload } from "./shared/stats.mjs";
import {
  buildMireoConfig,
  getActiveChannels,
  getActiveSource,
  getStore,
  loadStore,
  recordPlaybackEventInStore,
  recordStreamPlayInStore,
  saveStore,
} from "./store.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const PUBLIC_INDEX = path.join(PUBLIC_DIR, "index.html");
const trackHintCache = new Map();

const STATIC_MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const PROVIDERS = {
  wy: wyProvider,
  tx: txProvider,
  kw: kwProvider,
  kg: kgProvider,
};

loadStore();

if (process.argv.includes("--emit-config")) {
  console.log(JSON.stringify(buildMireoConfig(), null, 2));
  process.exit(0);
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function sendNoContent(res) {
  res.writeHead(204, { "Cache-Control": "no-store" });
  res.end();
}

function sendError(res, status, code, message) {
  sendJson(res, status, { error: { code, message } });
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isMireoAuthorized(req) {
  const expected = getStore().auth.mireoToken;
  if (!expected) return false;
  const authHeader = req.headers["authorization"];
  if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    return timingSafeEqualStr(token, expected);
  }
  return false;
}

function parsePage(urlObj) {
  const raw = urlObj.searchParams.get("page");
  if (!raw) return 1;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}

function getChannelAndProvider(channelId) {
  const channels = getActiveChannels();
  const channel = channels.find((c) => c.id === channelId);
  if (!channel) return null;
  const provider = PROVIDERS[channel.id];
  if (!provider) return null;
  return { channel, provider };
}

function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

async function handleMireoV1(req, res, urlObj, pathname) {
  const method = (req.method || "GET").toUpperCase();
  const isPlaybackEventRoute = /^\/v1\/channels\/[^/]+\/playback\/events$/.test(pathname);
  if (isPlaybackEventRoute) {
    if (method !== "POST") {
      return sendError(res, 405, "method_not_allowed", `Method ${method} is not supported.`);
    }
  } else if (method !== "GET") {
    return sendError(res, 405, "method_not_allowed", `Method ${method} is not supported.`);
  }

  if (!isMireoAuthorized(req)) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="Mireo"');
    return sendError(res, 401, "unauthorized", "Missing or invalid Bearer token.");
  }

  const store = getStore();

  // L1: GET /v1/manifest
  if (pathname === "/v1/manifest") {
    return sendJson(res, 200, {
      protocolVersion: "1.0",
      service: {
        id: store.service.id,
        name: store.service.name,
        description: store.service.description,
        homepage: store.service.publicBaseUrl || "https://openapi.mmusic.vip",
      },
      auth: {
        methods: ["bearer"],
      },
      channels: getActiveChannels(),
    });
  }

  // Match /v1/channels/{channelId}/...
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "v1" || parts[1] !== "channels" || parts.length < 4) {
    return sendError(res, 404, "not_found", "Endpoint not found.");
  }

  const channelId = safeDecode(parts[2]);
  if (!channelId) {
    return sendError(res, 400, "bad_request", "Invalid channelId encoding.");
  }
  const found = getChannelAndProvider(channelId);
  if (!found) {
    return sendError(res, 404, "not_found", `Unknown or disabled channel "${channelId}".`);
  }
  const { channel, provider } = found;
  const sub = parts.slice(3);

  // L1: GET /v1/channels/{channelId}/tracks/search
  if (sub.length === 2 && sub[0] === "tracks" && sub[1] === "search") {
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return sendError(res, 400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return sendError(res, 400, "bad_request", '"page" must be an integer >= 1.');
    const data = await provider.searchTracks(q, page);
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  // L1: GET /v1/channels/{channelId}/tracks/{trackId}/stream
  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "stream") {
    const trackId = safeDecode(sub[1]);
    const quality = (urlObj.searchParams.get("quality") || "").trim();
    if (!trackId) return sendError(res, 400, "bad_request", "Invalid trackId.");
    if (!quality) return sendError(res, 400, "bad_request", 'Query parameter "quality" is required.');
    if (!channel.qualities.includes(quality)) {
      return sendError(
        res,
        400,
        "invalid_quality",
        `Unsupported quality "${quality}" for channel "${channel.id}". Allowed: ${channel.qualities.join(", ")}`
      );
    }
    const stream = await resolveActiveStream(channel.id, trackId, quality);
    recordStreamPlayInStore({
      channel: channel.id,
      trackId,
      quality: stream.quality || quality,
      trackMeta: getTrackHint(trackHintCache, channel.id, trackId),
    });
    return sendJson(res, 200, stream);
  }

  // L3: POST /v1/channels/{channelId}/playback/events (idempotent scrobble / nowPlaying)
  if (method === "POST" && sub.length === 2 && sub[0] === "playback" && sub[1] === "events") {
    if (!channel.capabilities.scrobble) {
      return sendError(res, 404, "not_supported", "Scrobble capability is disabled for this channel.");
    }
    const body = await readJsonBody(req);
    const validationError = validatePlaybackEventPayload(body);
    if (validationError) {
      return sendError(res, 400, "bad_request", validationError);
    }
    const ack = recordPlaybackEventInStore({
      channel: channel.id,
      payload: body,
      trackMeta: getTrackHint(trackHintCache, channel.id, body.trackId),
    });
    return sendJson(res, 200, ack);
  }

  // L2: GET /v1/channels/{channelId}/tracks/{trackId}/lyrics
  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "lyrics") {
    if (!channel.capabilities.lyrics || !provider.getLyrics) {
      return sendError(res, 404, "not_supported", "Lyrics capability is disabled for this channel.");
    }
    const trackId = safeDecode(sub[1]);
    if (!trackId) return sendError(res, 400, "bad_request", "Invalid trackId.");
    const lyrics = await provider.getLyrics(trackId);
    if (!lyrics || !lyrics.text) return sendNoContent(res);
    return sendJson(res, 200, lyrics);
  }

  // L2: GET /v1/channels/{channelId}/tracks/{trackId}
  if (sub.length === 2 && sub[0] === "tracks") {
    const trackId = safeDecode(sub[1]);
    if (!trackId || !provider.getTrack) {
      return sendError(res, 404, "not_found", "Track metadata endpoint not available.");
    }
    const track = await provider.getTrack(trackId);
    if (!track) return sendError(res, 404, "not_found", "Track not found.");
    cacheTrackHints(trackHintCache, channel.id, track);
    return sendJson(res, 200, track);
  }

  // L2: GET /v1/channels/{channelId}/albums/search
  if (sub.length === 2 && sub[0] === "albums" && sub[1] === "search") {
    if (!channel.capabilities.searchAlbums || !provider.searchAlbums) {
      return sendError(res, 404, "not_supported", "Album search is disabled for this channel.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return sendError(res, 400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return sendError(res, 400, "bad_request", '"page" must be an integer >= 1.');
    return sendJson(res, 200, await provider.searchAlbums(q, page));
  }

  // L2: GET /v1/channels/{channelId}/albums/{albumId}/tracks
  if (sub.length === 3 && sub[0] === "albums" && sub[2] === "tracks") {
    if (!channel.capabilities.searchAlbums || !provider.getAlbumTracks) {
      return sendError(res, 404, "not_supported", "Album tracks not supported.");
    }
    const albumId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!albumId || page === null) return sendError(res, 400, "bad_request", "Invalid parameters.");
    const data = await provider.getAlbumTracks(albumId, page);
    if (!data) return sendError(res, 404, "not_found", "Album not found.");
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  // L2: GET /v1/channels/{channelId}/artists/search
  if (sub.length === 2 && sub[0] === "artists" && sub[1] === "search") {
    if (!channel.capabilities.searchArtists || !provider.searchArtists) {
      return sendError(res, 404, "not_supported", "Artist search is disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return sendError(res, 400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return sendError(res, 400, "bad_request", '"page" must be an integer >= 1.');
    return sendJson(res, 200, await provider.searchArtists(q, page));
  }

  // L2: GET /v1/channels/{channelId}/artists/{artistId}/tracks
  if (sub.length === 3 && sub[0] === "artists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchArtists || !provider.getArtistTracks) {
      return sendError(res, 404, "not_supported", "Artist tracks not supported.");
    }
    const artistId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!artistId || page === null) return sendError(res, 400, "bad_request", "Invalid parameters.");
    const data = await provider.getArtistTracks(artistId, page);
    if (!data) return sendError(res, 404, "not_found", "Artist not found.");
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  // L2: GET /v1/channels/{channelId}/artists/{artistId}
  if (sub.length === 2 && sub[0] === "artists") {
    if (!channel.capabilities.searchArtists || !provider.getArtistProfile) {
      return sendError(res, 404, "not_supported", "Artist profile not supported.");
    }
    const artistId = safeDecode(sub[1]);
    if (!artistId) return sendError(res, 400, "bad_request", "Invalid artistId.");
    const data = await provider.getArtistProfile(artistId);
    if (!data) return sendError(res, 404, "not_found", "Artist not found.");
    return sendJson(res, 200, data);
  }

  // L2: GET /v1/channels/{channelId}/playlists/search
  if (sub.length === 2 && sub[0] === "playlists" && sub[1] === "search") {
    if (!channel.capabilities.searchPlaylists || !provider.searchPlaylists) {
      return sendError(res, 404, "not_supported", "Playlist search is disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return sendError(res, 400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return sendError(res, 400, "bad_request", '"page" must be an integer >= 1.');
    return sendJson(res, 200, await provider.searchPlaylists(q, page));
  }

  // L2: GET /v1/channels/{channelId}/playlists/{playlistId}/tracks
  if (sub.length === 3 && sub[0] === "playlists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchPlaylists || !provider.getPlaylistTracks) {
      return sendError(res, 404, "not_supported", "Playlist tracks not supported.");
    }
    const playlistId = safeDecode(sub[1]);
    if (!playlistId) return sendError(res, 400, "bad_request", "Invalid playlistId.");
    const cursor = urlObj.searchParams.get("cursor") || null;
    const data = await provider.getPlaylistTracks(playlistId, cursor);
    if (!data) return sendError(res, 404, "not_found", "Playlist not found.");
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  // L2: GET /v1/channels/{channelId}/charts
  if (sub.length === 1 && sub[0] === "charts") {
    if (!channel.capabilities.charts || !provider.listChartGroups) {
      return sendError(res, 404, "not_supported", "Charts are disabled.");
    }
    return sendJson(res, 200, await provider.listChartGroups());
  }

  // L2: GET /v1/channels/{channelId}/charts/{chartId}/tracks
  if (sub.length === 3 && sub[0] === "charts" && sub[2] === "tracks") {
    if (!channel.capabilities.charts || !provider.getChartTracks) {
      return sendError(res, 404, "not_supported", "Chart tracks are disabled.");
    }
    const chartId = safeDecode(sub[1]);
    if (!chartId) return sendError(res, 400, "bad_request", "Invalid chartId.");
    const cursor = urlObj.searchParams.get("cursor") || null;
    const data = await provider.getChartTracks(chartId, cursor);
    if (!data) return sendError(res, 404, "not_found", "Chart not found.");
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  // L2: GET /v1/channels/{channelId}/discover/{section}
  if (sub.length === 2 && sub[0] === "discover") {
    const section = safeDecode(sub[1]);
    if (
      !channel.capabilities.discover ||
      !provider.discover ||
      !section ||
      !channel.discoverySections.includes(section)
    ) {
      return sendError(res, 404, "not_found", `Discovery section "${section}" not available.`);
    }
    const cursor = urlObj.searchParams.get("cursor") || null;
    const data = await provider.discover(section, cursor);
    if (!data) return sendError(res, 404, "not_found", `Discovery section "${section}" not found.`);
    cacheTrackHints(trackHintCache, channel.id, data?.tracks);
    return sendJson(res, 200, data);
  }

  return sendError(res, 404, "not_found", "Endpoint not found.");
}

function serveStaticAsset(req, res, pathname, method) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return sendError(res, 400, "bad_request", "Invalid URL path.");
  }

  const isHtmlShellRoute = decodedPath === "/" || decodedPath === "/index.html" || decodedPath === "/admin";
  let targetFile = null;

  if (isHtmlShellRoute) {
    targetFile = PUBLIC_INDEX;
  } else {
    const rel = decodedPath.replace(/^\/+/, "");
    const resolved = path.resolve(PUBLIC_DIR, rel);
    if (!resolved.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
      return sendError(res, 403, "forbidden", "Access denied.");
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      targetFile = resolved;
    } else if (!path.extname(rel) && fs.existsSync(PUBLIC_INDEX)) {
      // SPA fallback for client routes without a file extension
      targetFile = PUBLIC_INDEX;
    }
  }

  if (!targetFile || !fs.existsSync(targetFile)) {
    return sendError(res, 404, "not_found", "Static asset not found.");
  }

  const ext = path.extname(targetFile).toLowerCase();
  const contentType = STATIC_MIME_TYPES[ext] || "application/octet-stream";
  const isHashedAsset = targetFile.startsWith(path.join(PUBLIC_DIR, "assets") + path.sep);
  const cacheControl =
    ext === ".html"
      ? "no-cache"
      : isHashedAsset
        ? "public, max-age=31536000, immutable"
        : "public, max-age=86400";

  const content = fs.readFileSync(targetFile);
  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": content.length,
    "Cache-Control": cacheControl,
  });
  return res.end(method === "HEAD" ? undefined : content);
}

async function handleRequest(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname.replace(/\/+$/, "") || "/";

  // Public health check
  if (method === "GET" && pathname === "/health") {
    const active = getActiveSource();
    return sendJson(res, 200, {
      status: "ok",
      service: getStore().service.id,
      activeSource: active ? { id: active.id, name: active.name, kind: active.kind } : null,
      channels: getActiveChannels().map((c) => c.id),
    });
  }

  // Mireo Open Source API v1
  if (pathname.startsWith("/v1/")) {
    return handleMireoV1(req, res, urlObj, pathname);
  }

  // Web Console Admin API
  if (pathname.startsWith("/admin/api/")) {
    return handleAdminRequest(req, res, pathname, PROVIDERS, sendJson, sendError);
  }

  // Web Console UI & Static Assets from ./public
  if (method === "GET" || method === "HEAD") {
    return serveStaticAsset(req, res, pathname, method);
  }

  return sendError(res, 404, "not_found", "Route not found.");
}

async function bootstrapOptionalLxUrl() {
  const store = getStore();
  if (store.sources.length === 0 && CONFIG.lxSourceUrl) {
    try {
      const { script, runner } = await fetchAndImportLxUrl(CONFIG.lxSourceUrl);
      const now = new Date().toISOString();
      const src = {
        id: `src_${crypto.randomBytes(6).toString("hex")}`,
        name: runner.meta.name || "初始洛雪音源",
        kind: "lx-script",
        sourceUrl: CONFIG.lxSourceUrl,
        script,
        meta: runner.meta,
        detectedPlatforms: runner.detectedPlatforms,
        enabledPlatforms: PLATFORM_ORDER.filter((p) => Boolean(runner.detectedPlatforms[p])),
        createdAt: now,
        updatedAt: now,
      };
      store.sources.push(src);
      store.activeSourceId = src.id;
      saveStore();
      console.log(`[mireo-source-bridge] Auto-imported LX_SOURCE_URL: ${src.name}`);
    } catch (err) {
      console.error("[mireo-source-bridge] Failed to auto-import LX_SOURCE_URL:", err.message);
    }
  }
}

await bootstrapOptionalLxUrl();

const server = http.createServer(async (req, res) => {
  try {
    await handleRequest(req, res);
  } catch (err) {
    const status = Number.isInteger(err?.httpStatus) ? err.httpStatus : 502;
    const code = err?.errorCode || (status === 404 ? "not_found" : "upstream_error");
    console.error(`[mireo-source-bridge] ${req.method} ${req.url} -> ${status}:`, err?.message || err);
    if (!res.headersSent) {
      sendError(res, status, code, err?.message || "Internal server error.");
    }
  }
});

server.listen(CONFIG.port, CONFIG.host, () => {
  const chIds = getActiveChannels().map((c) => c.id).join(", ") || "none";
  console.log(
    `[mireo-source-bridge] Listening on http://${CONFIG.host}:${CONFIG.port} (Web UI: /, Mireo API: /v1/manifest, channels: ${chIds})`
  );
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
