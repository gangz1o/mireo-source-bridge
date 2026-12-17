import crypto from "node:crypto";
import vm from "node:vm";
import zlib from "node:zlib";

import { CONFIG, PLATFORM_ORDER, SUPPORTED_PLATFORMS } from "../config.mjs";

const EVENT_NAMES = Object.freeze({
  request: "request",
  inited: "inited",
  updateAlert: "updateAlert",
});

const runnerCache = new Map();

export function parseLxScriptHeader(code) {
  const headerMatch = String(code || "").match(/\/\*\*([\s\S]*?)\*\//);
  const meta = {
    name: "",
    description: "",
    version: "",
    author: "",
    homepage: "",
    srcUrl: "",
  };
  if (!headerMatch) return meta;
  const block = headerMatch[1];
  for (const key of Object.keys(meta)) {
    const m = block.match(new RegExp(`@${key}\\s+([^\\r\\n]+)`));
    if (m) meta[key] = m[1].trim();
  }
  return meta;
}

function createLxRequestFn() {
  return function lxRequest(url, optionsOrCb, maybeCb) {
    let options = {};
    let callback = maybeCb;
    if (typeof optionsOrCb === "function") {
      callback = optionsOrCb;
    } else if (optionsOrCb && typeof optionsOrCb === "object") {
      options = optionsOrCb;
    }

    const controller = new AbortController();
    const timeoutMs = Number(options.timeout || CONFIG.citTimeoutMs || 20000);
    const timer = setTimeout(() => controller.abort(new Error("Request timeout")), timeoutMs);

    const method = String(options.method || "GET").toUpperCase();
    const headers = {
      "User-Agent": "lx-music-request/2.0.0",
      ...(options.headers || {}),
    };

    let body;
    if (method !== "GET" && method !== "HEAD") {
      if (options.form && typeof options.form === "object") {
        body = new URLSearchParams(options.form).toString();
        if (!headers["Content-Type"] && !headers["content-type"]) {
          headers["Content-Type"] = "application/x-www-form-urlencoded";
        }
      } else if (options.body !== undefined && options.body !== null) {
        if (typeof options.body === "object" && !(options.body instanceof Uint8Array)) {
          body = JSON.stringify(options.body);
          if (!headers["Content-Type"] && !headers["content-type"]) {
            headers["Content-Type"] = "application/json";
          }
        } else {
          body = options.body;
        }
      }
    }

    fetch(String(url), {
      method,
      headers,
      body,
      signal: controller.signal,
    })
      .then(async (res) => {
        const raw = await res.text();
        let parsedBody = raw;
        try {
          parsedBody = JSON.parse(raw);
        } catch {
          // keep string body
        }
        const respHeaders = {};
        res.headers.forEach((v, k) => {
          respHeaders[k.toLowerCase()] = v;
        });
        const resp = {
          statusCode: res.status,
          statusMessage: res.statusText,
          headers: respHeaders,
          body: parsedBody,
          raw,
        };
        clearTimeout(timer);
        if (typeof callback === "function") {
          callback(null, resp, parsedBody);
        }
      })
      .catch((err) => {
        clearTimeout(timer);
        if (typeof callback === "function") {
          callback(err instanceof Error ? err : new Error(String(err)), null, null);
        }
      });

    return () => {
      clearTimeout(timer);
      controller.abort(new Error("Aborted"));
    };
  };
}

function createLxUtils() {
  return {
    buffer: {
      from: (...args) => Buffer.from(...args),
      bufToString: (buf, format = "utf8") => Buffer.from(buf).toString(format),
    },
    crypto: {
      md5: (str) => crypto.createHash("md5").update(String(str)).digest("hex"),
      randomBytes: (size) => crypto.randomBytes(size),
      aesEncrypt: (buffer, mode, key, iv) => {
        const cipher = crypto.createCipheriv(mode, key, iv);
        return Buffer.concat([cipher.update(buffer), cipher.final()]);
      },
      rsaEncrypt: (buffer, key) => {
        const padded = Buffer.concat([Buffer.alloc(128 - buffer.length), buffer]);
        return crypto.publicEncrypt(
          { key, padding: crypto.constants.RSA_NO_PADDING },
          padded
        );
      },
    },
    zlib: {
      inflate: (buf) =>
        new Promise((resolve, reject) =>
          zlib.inflate(buf, (err, data) => (err ? reject(err) : resolve(data)))
        ),
      deflate: (buf) =>
        new Promise((resolve, reject) =>
          zlib.deflate(buf, (err, data) => (err ? reject(err) : resolve(data)))
        ),
    },
  };
}

export async function initializeLxScript(code, timeoutMs = 8000) {
  if (typeof code !== "string" || !code.trim()) {
    throw new Error("脚本内容不能为空");
  }
  const meta = parseLxScriptHeader(code);
  const handlers = new Map();

  let resolveInited;
  let rejectInited;
  const initedPromise = new Promise((resolve, reject) => {
    resolveInited = resolve;
    rejectInited = reject;
  });

  const lx = {
    EVENT_NAMES,
    version: "2.0.0",
    env: "desktop",
    currentScriptInfo: {
      name: meta.name || "Custom LX Source",
      description: meta.description || "",
      version: meta.version || "1.0.0",
      author: meta.author || "",
      homepage: meta.homepage || "",
      rawScript: code,
    },
    request: createLxRequestFn(),
    utils: createLxUtils(),
    on(eventName, handler) {
      if (typeof handler === "function") {
        handlers.set(eventName, handler);
      }
    },
    send(eventName, data) {
      if (eventName === EVENT_NAMES.inited) {
        if (data?.status === false) {
          rejectInited(new Error(data?.message || "LX 脚本初始化返回 status=false"));
        } else {
          resolveInited(data || {});
        }
      }
      return Promise.resolve();
    },
  };

  const sandbox = {
    lx,
    console: {
      log: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
    },
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    Buffer,
    atob,
    btoa,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Map,
    Set,
    Error,
    TypeError,
    encodeURIComponent,
    decodeURIComponent,
    encodeURI,
    decodeURI,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  const context = vm.createContext(sandbox);
  const script = new vm.Script(code, { filename: "lx-custom-source.js" });

  try {
    script.runInContext(context, { timeout: 3000 });
  } catch (err) {
    throw new Error(`LX 脚本执行失败: ${err.message}`);
  }

  let timer;
  const initedData = await Promise.race([
    initedPromise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("等待 LX 脚本调用 send(EVENT_NAMES.inited) 超时")),
        timeoutMs
      );
    }),
  ]);

  const requestHandler = handlers.get(EVENT_NAMES.request);
  if (typeof requestHandler !== "function") {
    throw new Error("LX 脚本未注册 on(EVENT_NAMES.request, ...) 处理器");
  }

  const rawSources = initedData?.sources || {};
  const detectedPlatforms = {};
  const allDetectedKeys = [];

  for (const [rawKey, def] of Object.entries(rawSources)) {
    const key = String(rawKey).toLowerCase();
    allDetectedKeys.push(key);
    if (!SUPPORTED_PLATFORMS[key]) continue;
    const actions = Array.isArray(def?.actions) ? def.actions : ["musicUrl"];
    if (!actions.includes("musicUrl")) continue;
    const qualities = Array.isArray(def?.qualitys) && def.qualitys.length
      ? def.qualitys.map((q) => String(q).trim()).filter(Boolean)
      : SUPPORTED_PLATFORMS[key].defaultQualities;
    detectedPlatforms[key] = {
      name: def?.name || SUPPORTED_PLATFORMS[key].displayName,
      qualities,
    };
  }

  if (Object.keys(detectedPlatforms).length === 0) {
    throw new Error(
      `脚本初始化成功，但未检测到 Mireo 支持的平台（当前支持 ${PLATFORM_ORDER.join("/")}，脚本返回了: ${allDetectedKeys.join(", ") || "无"}）`
    );
  }

  return {
    meta,
    detectedPlatforms,
    allDeclaredPlatforms: allDetectedKeys,
    async resolveUrl(platform, trackId, quality, trackMeta = null) {
      const musicInfo = {
        id: trackId,
        songmid: trackId,
        hash: trackId,
        musicrid: platform === "kw" ? `MUSIC_${trackId}` : trackId,
        strMediaMid: trackId,
        name: trackMeta?.title || "",
        singer: trackMeta?.artist || "",
        albumName: trackMeta?.album || "",
        interval: trackMeta?.duration ? String(trackMeta.duration) : "",
        source: platform,
      };
      const result = await requestHandler({
        source: platform,
        action: "musicUrl",
        info: {
          type: quality,
          musicInfo,
        },
      });
      if (typeof result === "string" && result.trim()) {
        return { url: result.trim(), quality };
      }
      if (result && typeof result === "object" && typeof result.url === "string" && result.url.trim()) {
        return { url: result.url.trim(), quality: result.quality || quality };
      }
      throw new Error("LX 脚本未返回有效的音频 URL");
    },
  };
}

export async function getCachedLxRunner(source) {
  const cacheKey = `${source.id}:${source.updatedAt || ""}`;
  if (runnerCache.has(cacheKey)) {
    return runnerCache.get(cacheKey);
  }
  // Evict stale versions of this source
  for (const key of runnerCache.keys()) {
    if (key.startsWith(`${source.id}:`)) runnerCache.delete(key);
  }
  const runner = await initializeLxScript(source.script);
  runnerCache.set(cacheKey, runner);
  return runner;
}

export function clearLxRunnerCache(sourceId = null) {
  if (!sourceId) {
    runnerCache.clear();
    return;
  }
  for (const key of runnerCache.keys()) {
    if (key.startsWith(`${sourceId}:`)) runnerCache.delete(key);
  }
}
