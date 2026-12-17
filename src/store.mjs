import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  CONFIG,
  PLATFORM_ORDER,
  SUPPORTED_PLATFORMS,
  generateToken,
  hashPassword,
} from "./config.mjs";
import {
  buildStatsResponse,
  ensureStats,
  recordPlaybackEvent,
  recordStreamPlay,
  resetStats,
} from "./shared/stats.mjs";

const STORE_FILE = path.join(CONFIG.dataDir, "config.json");

let state = null;

function buildDefaultCitSource() {
  return {
    id: "src_default_cit",
    name: "CIT 聚合音源（预设）",
    kind: "http-template",
    sourceUrl: null,
    meta: {
      name: "CIT 聚合音源",
      version: "1.3.1-cn",
      author: "次惜筑梦工作室",
      description: "由环境变量 CIT_API_KEY 自动初始化的取流模板",
      homepage: "https://music.qingjiucx.com",
    },
    template: {
      url: `${CONFIG.citApiUrl}?platform={platform}&id={id}&quality={quality}&key={key}`,
      method: "GET",
      headers: {},
      body: "",
      apiKey: CONFIG.citApiKey,
      responseUrlPath: "url",
      successCodePath: "code",
      successCodeValue: "200",
      platformMap: { wy: "wy", tx: "tx", kw: "kw", kg: "kg" },
    },
    detectedPlatforms: {
      wy: { name: "网易云音乐", qualities: SUPPORTED_PLATFORMS.wy.defaultQualities },
      tx: { name: "QQ 音乐", qualities: SUPPORTED_PLATFORMS.tx.defaultQualities },
      kw: { name: "酷我音乐", qualities: SUPPORTED_PLATFORMS.kw.defaultQualities },
      kg: { name: "酷狗音乐", qualities: SUPPORTED_PLATFORMS.kg.defaultQualities },
    },
    enabledPlatforms: CONFIG.enabledChannels.filter((p) => SUPPORTED_PLATFORMS[p]),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function createInitialState() {
  const sources = [];
  let activeSourceId = null;

  if (CONFIG.citApiKey) {
    const cit = buildDefaultCitSource();
    sources.push(cit);
    activeSourceId = cit.id;
  }

  const initial = {
    schemaVersion: 1,
    adminPasswordHash: CONFIG.adminPassword ? hashPassword(CONFIG.adminPassword) : null,
    sessionSecret: CONFIG.sessionSecret || crypto.randomBytes(32).toString("hex"),
    service: {
      id: CONFIG.serviceId,
      name: CONFIG.serviceName,
      description: CONFIG.serviceDescription,
      publicBaseUrl: CONFIG.publicBaseUrl,
    },
    auth: {
      mireoToken: CONFIG.mireoToken || generateToken("mireo_"),
      autoQualityFallback: CONFIG.autoQualityFallback,
    },
    activeSourceId,
    sources,
  };
  ensureStats(initial, CONFIG.statsTimeZone);
  return initial;
}

export function loadStore() {
  if (state) return state;
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  if (fs.existsSync(STORE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      state = {
        schemaVersion: 1,
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        sessionSecret: parsed.sessionSecret || crypto.randomBytes(32).toString("hex"),
        service: {
          id: parsed.service?.id || CONFIG.serviceId,
          name: parsed.service?.name || CONFIG.serviceName,
          description: parsed.service?.description || CONFIG.serviceDescription,
          publicBaseUrl: (parsed.service?.publicBaseUrl || CONFIG.publicBaseUrl).replace(/\/+$/, ""),
        },
        auth: {
          mireoToken: parsed.auth?.mireoToken || CONFIG.mireoToken || generateToken("mireo_"),
          autoQualityFallback: parsed.auth?.autoQualityFallback ?? CONFIG.autoQualityFallback,
        },
        activeSourceId: parsed.activeSourceId ?? null,
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
        stats: parsed.stats ?? null,
      };
      ensureStats(state, CONFIG.statsTimeZone);
      if (CONFIG.adminPassword && !state.adminPasswordHash) {
        state.adminPasswordHash = hashPassword(CONFIG.adminPassword);
      }
      saveStore();
      return state;
    } catch (err) {
      console.error("[store] Failed to parse config.json, recreating:", err.message);
    }
  }
  state = createInitialState();
  saveStore();
  return state;
}

export function saveStore() {
  if (!state) return;
  fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, STORE_FILE);
}

export function getStore() {
  return state || loadStore();
}

export function getActiveSource() {
  const s = getStore();
  if (!s.sources.length) return null;
  if (s.activeSourceId) {
    const match = s.sources.find((x) => x.id === s.activeSourceId);
    if (match) return match;
  }
  return s.sources[0];
}

export function getActiveChannels() {
  const src = getActiveSource();
  if (!src) return [];

  const detected = src.detectedPlatforms || {};
  const enabled = Array.isArray(src.enabledPlatforms) && src.enabledPlatforms.length
    ? src.enabledPlatforms
    : Object.keys(detected);

  const channels = [];
  for (const pid of PLATFORM_ORDER) {
    if (!enabled.includes(pid)) continue;
    const base = SUPPORTED_PLATFORMS[pid];
    if (!base) continue;
    const rawQualities = detected[pid]?.qualities;
    const qualities = Array.isArray(rawQualities) && rawQualities.length
      ? rawQualities
          .map((q) => String(q).trim())
          .filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q))
          .slice(0, 16)
      : base.defaultQualities;

    channels.push({
      id: base.id,
      displayName: base.displayName,
      qualities: qualities.length ? qualities : ["128k", "320k"],
      capabilities: base.capabilities,
      discoverySections: base.discoverySections,
    });
  }
  return channels;
}

export function buildMireoConfig(overrideBaseUrl = null) {
  const s = getStore();
  const baseURL = (overrideBaseUrl || s.service.publicBaseUrl || CONFIG.publicBaseUrl).replace(/\/+$/, "");
  return {
    schema: "mireo.source.v1",
    name: s.service.name,
    baseURL,
    auth: {
      type: "bearer",
      token: s.auth.mireoToken,
    },
  };
}

export function buildMireoDeepLink(overrideBaseUrl = null, includeToken = false) {
  const cfg = buildMireoConfig(overrideBaseUrl);
  const params = new URLSearchParams({
    v: "1",
    name: cfg.name,
    baseURL: cfg.baseURL,
    authType: "bearer",
  });
  if (includeToken && cfg.auth?.token) {
    params.set("token", cfg.auth.token);
  }
  return `mireo://source/add?${params.toString()}`;
}

export function sanitizeSourceForUi(src) {
  return {
    id: src.id,
    name: src.name,
    kind: src.kind,
    sourceUrl: src.sourceUrl || null,
    meta: src.meta || {},
    scriptPreview: src.script ? `${src.script.slice(0, 400)}${src.script.length > 400 ? "\n..." : ""}` : null,
    scriptLength: src.script ? src.script.length : 0,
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

export function recordStreamPlayInStore({ channel, trackId, quality = null, trackMeta = null }) {
  const s = getStore();
  recordStreamPlay(s, {
    channel,
    trackId,
    quality,
    trackMeta,
    timeZone: CONFIG.statsTimeZone,
  });
  saveStore();
}

export function recordPlaybackEventInStore({ channel, payload, trackMeta = null }) {
  const s = getStore();
  const result = recordPlaybackEvent(s, {
    channel,
    payload,
    trackMeta,
    timeZone: CONFIG.statsTimeZone,
  });
  if (result.changed) saveStore();
  return { accepted: result.accepted, deduplicated: result.deduplicated };
}

export function getStatsInStore(days = 30) {
  const s = getStore();
  return buildStatsResponse(s, days, CONFIG.statsTimeZone);
}

export function resetStatsInStore() {
  const s = getStore();
  resetStats(s);
  saveStore();
}
