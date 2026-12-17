import { SUPPORTED_PLATFORMS } from "./config.mjs";
import { resolveWithHttpTemplate } from "./runners/http-runner.mjs";
import { getCachedLxRunner } from "./runners/lx-runner.mjs";
import { getActiveSource, getStore } from "./store.mjs";

const EXT_TO_MIME = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/opus",
  wav: "audio/wav",
};

const QUALITY_ORDER = ["32k", "128k", "320k", "flac", "flac24bit", "hires", "atmos", "master", "original"];

function inferAudioFormat(streamUrl, quality) {
  let ext = null;
  try {
    const pathname = new URL(streamUrl).pathname.toLowerCase();
    const m = pathname.match(/\.([a-z0-9]{2,5})$/);
    if (m && EXT_TO_MIME[m[1]]) ext = m[1];
  } catch {
    // ignore
  }
  if (!ext) {
    const q = String(quality || "").toLowerCase();
    if (["flac", "flac24bit", "hires", "master", "atmos"].includes(q)) {
      ext = "flac";
    } else {
      ext = "mp3";
    }
  }
  return {
    fileExtension: ext,
    mimeType: EXT_TO_MIME[ext] || "audio/mpeg",
  };
}

function buildQualityCandidates(supportedQualities, requestedQuality, autoFallback) {
  const supported = Array.isArray(supportedQualities) && supportedQualities.length
    ? supportedQualities
    : [requestedQuality];
  if (!autoFallback) return [requestedQuality];

  const candidates = [requestedQuality];
  const reqIdx = QUALITY_ORDER.indexOf(requestedQuality);
  if (reqIdx > 0) {
    for (let i = reqIdx - 1; i >= 0; i -= 1) {
      const q = QUALITY_ORDER[i];
      if (supported.includes(q) && !candidates.includes(q)) {
        candidates.push(q);
      }
    }
  }
  if (requestedQuality === "128k" && supported.includes("320k") && !candidates.includes("320k")) {
    candidates.push("320k");
  }
  return candidates;
}

export async function resolveStreamWithSource(source, platform, trackId, requestedQuality, trackMeta = null) {
  if (!source) {
    const err = new Error("尚未配置任何可用音源，请先打开 Web 管理页面导入音源。");
    err.httpStatus = 503;
    err.errorCode = "no_source_configured";
    throw err;
  }

  const store = getStore();
  const detectedQualities =
    source.detectedPlatforms?.[platform]?.qualities ||
    SUPPORTED_PLATFORMS[platform]?.defaultQualities ||
    [requestedQuality];

  const candidates = buildQualityCandidates(
    detectedQualities,
    requestedQuality,
    Boolean(store.auth.autoQualityFallback)
  );

  let lastError = null;
  for (const q of candidates) {
    try {
      let resolved;
      if (source.kind === "lx-script") {
        const runner = await getCachedLxRunner(source);
        resolved = await runner.resolveUrl(platform, trackId, q, trackMeta);
      } else if (source.kind === "http-template") {
        resolved = await resolveWithHttpTemplate(source, platform, trackId, q);
      } else {
        throw Object.assign(new Error(`未知的音源类型: ${source.kind}`), {
          httpStatus: 500,
          errorCode: "invalid_source_kind",
        });
      }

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
      if (err?.httpStatus === 403) {
        throw err;
      }
    }
  }

  const finalErr = lastError || new Error("无法解析音频流");
  if (!finalErr.httpStatus) finalErr.httpStatus = 502;
  if (!finalErr.errorCode) finalErr.errorCode = "upstream_error";
  throw finalErr;
}

export async function resolveActiveStream(platform, trackId, requestedQuality, trackMeta = null) {
  const source = getActiveSource();
  return resolveStreamWithSource(source, platform, trackId, requestedQuality, trackMeta);
}
