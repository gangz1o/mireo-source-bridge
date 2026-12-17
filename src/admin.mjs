import crypto from "node:crypto";

import {
  CONFIG,
  PLATFORM_ORDER,
  SUPPORTED_PLATFORMS,
  generateToken,
  hashPassword,
  verifyPassword,
} from "./config.mjs";
import { resolveStreamWithSource } from "./resolver.mjs";
import { clearLxRunnerCache, initializeLxScript } from "./runners/lx-runner.mjs";
import {
  buildMireoConfig,
  buildMireoDeepLink,
  getActiveChannels,
  getActiveSource,
  getStatsInStore,
  getStore,
  resetStatsInStore,
  sanitizeSourceForUi,
  saveStore,
} from "./store.mjs";

const COOKIE_NAME = "mireo_bridge_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

function signSession(expiresAt, secret) {
  const payload = String(expiresAt);
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifySessionCookie(req) {
  const store = getStore();
  if (!store.adminPasswordHash) return false;
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  const val = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  const dot = val.indexOf(".");
  if (dot <= 0) return false;
  const payload = val.slice(0, dot);
  const sig = val.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto.createHmac("sha256", store.sessionSecret).update(payload).digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function setSessionCookie(res) {
  const store = getStore();
  const exp = Date.now() + SESSION_TTL_MS;
  const token = signSession(exp, store.sessionSecret);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  );
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("请求体超过 2MB 限制"), { httpStatus: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (total === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("无效的 JSON 请求体"), { httpStatus: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function detectRequestOrigin(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || `127.0.0.1:${CONFIG.port}`)
    .split(",")[0]
    .trim();
  return `${proto}://${host}`;
}

export async function fetchAndImportLxUrl(sourceUrl) {
  const parsed = new URL(sourceUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw Object.assign(new Error("仅支持 http:// 或 https:// 音源地址"), { httpStatus: 400 });
  }
  const res = await fetch(parsed.href, {
    headers: { "User-Agent": "lx-music-desktop/2.0.0" },
    signal: AbortSignal.timeout(CONFIG.citTimeoutMs),
  });
  if (!res.ok) {
    throw Object.assign(new Error(`拉取脚本失败 (HTTP ${res.status})`), { httpStatus: 502 });
  }
  const script = await res.text();
  if (script.length > 1024 * 1024) {
    throw Object.assign(new Error("脚本文件过大（超过 1MB）"), { httpStatus: 400 });
  }
  const runner = await initializeLxScript(script);
  return { script, runner };
}

export async function handleAdminRequest(req, res, pathname, providers, sendJson, sendError) {
  const method = (req.method || "GET").toUpperCase();
  const store = getStore();

  // Auth status (public)
  if (method === "GET" && pathname === "/admin/api/auth/status") {
    return sendJson(res, 200, {
      initialized: Boolean(store.adminPasswordHash),
      authenticated: verifySessionCookie(req),
      hasSources: store.sources.length > 0,
      runtime: "node-docker",
    });
  }

  // First-time setup (public only when not initialized)
  if (method === "POST" && pathname === "/admin/api/auth/setup") {
    if (store.adminPasswordHash) {
      return sendError(res, 409, "already_initialized", "管理员密码已初始化，请直接登录。");
    }
    const body = await readJsonBody(req);
    const password = String(body.password || "");
    if (password.length < 6 || password.length > 128) {
      return sendError(res, 400, "bad_request", "密码长度需在 6 ~ 128 位之间。");
    }
    store.adminPasswordHash = hashPassword(password);
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      store.service.publicBaseUrl = body.publicBaseUrl.trim().replace(/\/+$/, "");
    }
    saveStore();
    setSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  // Login
  if (method === "POST" && pathname === "/admin/api/auth/login") {
    if (!store.adminPasswordHash) {
      return sendError(res, 400, "not_initialized", "请先初始化管理员密码。");
    }
    const body = await readJsonBody(req);
    if (!verifyPassword(body.password, store.adminPasswordHash)) {
      return sendError(res, 401, "invalid_credentials", "管理员密码错误。");
    }
    setSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  // Logout
  if (method === "POST" && pathname === "/admin/api/auth/logout") {
    clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  // Require admin session for all remaining /admin/api/* routes
  if (!verifySessionCookie(req)) {
    return sendError(res, 401, "unauthorized", "请先登录管理后台。");
  }

  // GET /admin/api/stats
  if (method === "GET" && pathname === "/admin/api/stats") {
    const urlObj = new URL(req.url || pathname, "http://localhost");
    const daysParam = urlObj.searchParams.get("days");
    const days = daysParam ? Number(daysParam) : 30;
    return sendJson(res, 200, getStatsInStore(days));
  }

  // DELETE /admin/api/stats
  if (method === "DELETE" && pathname === "/admin/api/stats") {
    resetStatsInStore();
    return sendJson(res, 200, { ok: true });
  }

  // GET /admin/api/state
  if (method === "GET" && pathname === "/admin/api/state") {
    const reqOrigin = detectRequestOrigin(req);
    const effectiveBaseUrl = store.service.publicBaseUrl || reqOrigin;
    return sendJson(res, 200, {
      runtime: "node-docker",
      service: store.service,
      suggestedBaseUrl: reqOrigin,
      auth: {
        mireoToken: store.auth.mireoToken,
        autoQualityFallback: store.auth.autoQualityFallback,
      },
      activeSourceId: getActiveSource()?.id || null,
      activeChannels: getActiveChannels(),
      sources: store.sources.map(sanitizeSourceForUi),
      mireoConfig: buildMireoConfig(effectiveBaseUrl),
      deepLink: buildMireoDeepLink(effectiveBaseUrl, false),
      deepLinkWithToken: buildMireoDeepLink(effectiveBaseUrl, true),
      supportedPlatforms: Object.values(SUPPORTED_PLATFORMS).map((p) => ({
        id: p.id,
        displayName: p.displayName,
        defaultQualities: p.defaultQualities,
      })),
    });
  }

  // PUT /admin/api/settings
  if (method === "PUT" && pathname === "/admin/api/settings") {
    const body = await readJsonBody(req);
    if (typeof body.serviceName === "string" && body.serviceName.trim()) {
      store.service.name = body.serviceName.trim().slice(0, 80);
    }
    if (typeof body.serviceId === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(body.serviceId.trim())) {
      store.service.id = body.serviceId.trim();
    }
    if (typeof body.serviceDescription === "string") {
      store.service.description = body.serviceDescription.trim().slice(0, 300);
    }
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      const cleaned = body.publicBaseUrl.trim().replace(/\/+$/, "");
      try {
        const u = new URL(cleaned);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad scheme");
        if (u.search || u.hash || u.username || u.password) throw new Error("bad parts");
      } catch {
        return sendError(
          res,
          400,
          "bad_request",
          "publicBaseUrl 必须是合法的 http:// 或 https:// 地址，且不能包含查询参数或凭据。"
        );
      }
      store.service.publicBaseUrl = cleaned;
    }
    if (typeof body.autoQualityFallback === "boolean") {
      store.auth.autoQualityFallback = body.autoQualityFallback;
    }
    if (body.rotateToken === true) {
      store.auth.mireoToken = generateToken("mireo_");
    } else if (typeof body.mireoToken === "string" && body.mireoToken.trim().length >= 8) {
      store.auth.mireoToken = body.mireoToken.trim().slice(0, 256);
    }
    if (typeof body.newAdminPassword === "string" && body.newAdminPassword.length >= 6) {
      store.adminPasswordHash = hashPassword(body.newAdminPassword);
    }
    saveStore();
    return sendJson(res, 200, { ok: true });
  }

  // GET /admin/api/export/mireosource
  if (method === "GET" && pathname === "/admin/api/export/mireosource") {
    const cfg = buildMireoConfig();
    const content = Buffer.from(JSON.stringify(cfg, null, 2), "utf8");
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mireo-source.mireosource"',
      "Content-Length": content.length,
      "Cache-Control": "no-store",
    });
    return res.end(content);
  }

  // POST /admin/api/sources/import-lx
  if (method === "POST" && pathname === "/admin/api/sources/import-lx") {
    const body = await readJsonBody(req);
    let script = typeof body.script === "string" ? body.script : "";
    let sourceUrl = typeof body.sourceUrl === "string" && body.sourceUrl.trim() ? body.sourceUrl.trim() : null;
    let runner;

    if (sourceUrl && !script.trim()) {
      const imported = await fetchAndImportLxUrl(sourceUrl);
      script = imported.script;
      runner = imported.runner;
    } else if (script.trim()) {
      runner = await initializeLxScript(script);
    } else {
      return sendError(res, 400, "bad_request", "请提供洛雪 .js 音源链接或粘贴脚本内容。");
    }

    const enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(runner.detectedPlatforms[p]));
    const now = new Date().toISOString();
    const newSource = {
      id: `src_${crypto.randomBytes(6).toString("hex")}`,
      name: (typeof body.name === "string" && body.name.trim()) || runner.meta.name || "未命名洛雪音源",
      kind: "lx-script",
      sourceUrl,
      script,
      meta: runner.meta,
      detectedPlatforms: runner.detectedPlatforms,
      enabledPlatforms,
      createdAt: now,
      updatedAt: now,
    };

    store.sources.unshift(newSource);
    if (body.activate !== false || !store.activeSourceId) {
      store.activeSourceId = newSource.id;
    }
    saveStore();
    return sendJson(res, 201, {
      source: sanitizeSourceForUi(newSource),
      allDeclaredPlatforms: runner.allDeclaredPlatforms,
      activeSourceId: store.activeSourceId,
    });
  }

  // POST /admin/api/sources/import-http
  if (method === "POST" && pathname === "/admin/api/sources/import-http") {
    const body = await readJsonBody(req);
    const tplUrl = String(body.url || "").trim();
    if (!tplUrl || !/^https?:\/\//i.test(tplUrl)) {
      return sendError(res, 400, "bad_request", "请提供合法的 http:// 或 https:// 取流接口模板地址。");
    }

    const platforms = Array.isArray(body.platforms) && body.platforms.length
      ? body.platforms.filter((p) => SUPPORTED_PLATFORMS[p])
      : ["wy", "tx", "kw", "kg"];

    if (!platforms.length) {
      return sendError(res, 400, "bad_request", "请至少选择一个支持的平台。");
    }

    const qualitiesInput = Array.isArray(body.qualities) && body.qualities.length
      ? body.qualities.map((q) => String(q).trim()).filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q))
      : ["128k", "320k", "flac"];

    const detectedPlatforms = {};
    for (const p of platforms) {
      detectedPlatforms[p] = {
        name: SUPPORTED_PLATFORMS[p].displayName,
        qualities: qualitiesInput.length ? qualitiesInput : SUPPORTED_PLATFORMS[p].defaultQualities,
      };
    }

    let headersObj = {};
    if (body.headers && typeof body.headers === "object" && !Array.isArray(body.headers)) {
      headersObj = body.headers;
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
      id: `src_${crypto.randomBytes(6).toString("hex")}`,
      name: (typeof body.name === "string" && body.name.trim()) || "自定义 HTTP 音源",
      kind: "http-template",
      sourceUrl: null,
      meta: {
        name: (typeof body.name === "string" && body.name.trim()) || "自定义 HTTP 音源",
        version: "1.0",
        description: "通用 HTTP 取流模板",
      },
      template: {
        url: tplUrl,
        method: String(body.method || "GET").toUpperCase(),
        headers: headersObj,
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

    store.sources.unshift(newSource);
    if (body.activate !== false || !store.activeSourceId) {
      store.activeSourceId = newSource.id;
    }
    saveStore();
    return sendJson(res, 201, {
      source: sanitizeSourceForUi(newSource),
      activeSourceId: store.activeSourceId,
    });
  }

  // Source item routes: /admin/api/sources/:id[/(activate|refresh)]
  const srcMatch = pathname.match(/^\/admin\/api\/sources\/([^/]+)(?:\/(activate|refresh))?$/);
  if (srcMatch) {
    const sourceId = decodeURIComponent(srcMatch[1]);
    const action = srcMatch[2] || null;
    const idx = store.sources.findIndex((s) => s.id === sourceId);
    if (idx < 0) {
      return sendError(res, 404, "not_found", "未找到指定音源。");
    }
    const target = store.sources[idx];

    if (method === "POST" && action === "activate") {
      store.activeSourceId = target.id;
      saveStore();
      return sendJson(res, 200, { ok: true, activeSourceId: target.id });
    }

    if (method === "POST" && action === "refresh") {
      if (target.kind !== "lx-script" || !target.sourceUrl) {
        return sendError(res, 400, "bad_request", "仅通过远程链接导入的洛雪 .js 音源支持在线刷新。");
      }
      const { script, runner } = await fetchAndImportLxUrl(target.sourceUrl);
      target.script = script;
      target.meta = runner.meta;
      target.detectedPlatforms = runner.detectedPlatforms;
      target.enabledPlatforms = target.enabledPlatforms.filter((p) => Boolean(runner.detectedPlatforms[p]));
      if (!target.enabledPlatforms.length) {
        target.enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(runner.detectedPlatforms[p]));
      }
      target.updatedAt = new Date().toISOString();
      clearLxRunnerCache(target.id);
      saveStore();
      return sendJson(res, 200, { source: sanitizeSourceForUi(target) });
    }

    if (method === "PATCH" && !action) {
      const body = await readJsonBody(req);
      if (typeof body.name === "string" && body.name.trim()) {
        target.name = body.name.trim().slice(0, 80);
      }
      if (Array.isArray(body.enabledPlatforms)) {
        const valid = body.enabledPlatforms.filter((p) => Boolean(target.detectedPlatforms?.[p]));
        if (!valid.length) {
          return sendError(res, 400, "bad_request", "至少需要启用一个已检测到的平台。");
        }
        target.enabledPlatforms = valid;
      }
      target.updatedAt = new Date().toISOString();
      saveStore();
      return sendJson(res, 200, { source: sanitizeSourceForUi(target) });
    }

    if (method === "DELETE" && !action) {
      store.sources.splice(idx, 1);
      clearLxRunnerCache(target.id);
      if (store.activeSourceId === target.id) {
        store.activeSourceId = store.sources[0]?.id || null;
      }
      saveStore();
      return sendJson(res, 200, { ok: true, activeSourceId: store.activeSourceId });
    }
  }

  // POST /admin/api/test — Live E2E self-check from Web UI
  if (method === "POST" && pathname === "/admin/api/test") {
    const body = await readJsonBody(req);
    const channel = String(body.channel || "wy").toLowerCase();
    const query = String(body.query || "周杰伦").trim() || "周杰伦";
    const quality = String(body.quality || "320k").trim() || "320k";
    const source = body.sourceId
      ? store.sources.find((s) => s.id === body.sourceId)
      : getActiveSource();

    const provider = providers[channel];
    if (!provider) {
      return sendError(res, 400, "bad_request", `不支持的测试平台: ${channel}`);
    }
    if (!source) {
      return sendError(res, 400, "no_source", "当前未配置任何可用音源。");
    }

    const report = {
      channel,
      sourceName: source.name,
      query,
      requestedQuality: quality,
      steps: [],
      sampleTrack: null,
      stream: null,
    };

    // Step 1: Search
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
          ? `返回 ${searchRes.tracks.length} 首，首曲：${sampleTrack.title} - ${sampleTrack.artist} (ID: ${sampleTrack.id})`
          : "未搜索到任何曲目",
      });
    } catch (err) {
      report.steps.push({ name: "搜索曲目 (L1)", ok: false, ms: Date.now() - t1, detail: err.message });
      return sendJson(res, 200, report);
    }

    if (!sampleTrack) return sendJson(res, 200, report);

    // Step 2: Stream resolve
    const t2 = Date.now();
    let stream = null;
    try {
      stream = await resolveStreamWithSource(source, channel, sampleTrack.id, quality, sampleTrack);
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

    // Step 3: HTTP Range 206 verification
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

    // Step 4: Lyrics
    const t4 = Date.now();
    try {
      const lrc = await provider.getLyrics(sampleTrack.id);
      report.steps.push({
        name: "歌词拉取 (L2)",
        ok: true,
        ms: Date.now() - t4,
        detail: lrc?.text ? `获取成功（${lrc.text.length} 字符${lrc.translation ? " + 翻译" : ""}）` : "该曲暂无歌词 (204)",
      });
    } catch (err) {
      report.steps.push({ name: "歌词拉取 (L2)", ok: false, ms: Date.now() - t4, detail: err.message });
    }

    return sendJson(res, 200, report);
  }

  return sendError(res, 404, "not_found", "Admin API endpoint not found.");
}
