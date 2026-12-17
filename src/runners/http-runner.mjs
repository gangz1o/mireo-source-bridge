const DEFAULT_HTTP_TIMEOUT_MS = 20000;

function getByDotPath(obj, pathStr) {
  if (!pathStr || typeof pathStr !== "string") return undefined;
  const segments = pathStr.split(".").map((s) => s.trim()).filter(Boolean);
  let cur = obj;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[seg];
  }
  return cur;
}

function interpolate(str, vars, encodeValues = false) {
  if (typeof str !== "string") return "";
  return str.replace(/\{(platform|id|quality|key)\}/g, (_, k) => {
    const val = String(vars[k] ?? "");
    return encodeValues ? encodeURIComponent(val) : val;
  });
}

export async function resolveWithHttpTemplate(source, platform, trackId, quality, timeoutMs = DEFAULT_HTTP_TIMEOUT_MS) {
  const tpl = source.template || {};
  if (!tpl.url || typeof tpl.url !== "string") {
    const err = new Error("HTTP 模板未配置请求 URL");
    err.httpStatus = 500;
    err.errorCode = "server_misconfigured";
    throw err;
  }

  const mappedPlatform = tpl.platformMap?.[platform] || platform;
  const vars = {
    platform: mappedPlatform,
    id: trackId,
    quality,
    key: tpl.apiKey || "",
  };

  const url = interpolate(tpl.url, vars, true);
  const method = String(tpl.method || "GET").toUpperCase();
  const headers = {
    "User-Agent": "mireo-source-bridge/1.0",
    Accept: "application/json, text/plain, */*",
  };
  if (tpl.headers && typeof tpl.headers === "object") {
    for (const [k, v] of Object.entries(tpl.headers)) {
      if (k && v !== undefined && v !== null) {
        headers[k] = interpolate(String(v), vars, false);
      }
    }
  }

  const fetchOpts = {
    method,
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (method !== "GET" && method !== "HEAD" && tpl.body) {
    fetchOpts.body = interpolate(String(tpl.body), vars, false);
    if (!headers["Content-Type"] && !headers["content-type"]) {
      headers["Content-Type"] = "application/json";
    }
  }

  const res = await fetch(url, fetchOpts);
  const text = await res.text();

  // If responseUrlPath is "$text" or empty and body itself is an http(s) URL
  const trimmed = text.trim();
  if ((tpl.responseUrlPath === "$text" || !tpl.responseUrlPath) && /^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, quality };
  }

  let body;
  try {
    body = JSON.parse(text);
  } catch {
    const err = new Error(`上游返回非 JSON 响应 (HTTP ${res.status})`);
    err.httpStatus = 502;
    err.errorCode = "upstream_error";
    throw err;
  }

  if (tpl.successCodePath && tpl.successCodeValue !== undefined && tpl.successCodeValue !== "") {
    const actualCode = getByDotPath(body, tpl.successCodePath);
    if (String(actualCode) !== String(tpl.successCodeValue)) {
      const msg = body?.message || body?.msg || `上游返回错误码 (${actualCode ?? res.status})`;
      const err = new Error(msg);
      err.httpStatus = Number(actualCode) === 403 || res.status === 403 ? 403 : Number(actualCode) === 404 ? 404 : 502;
      err.errorCode = err.httpStatus === 403 ? "forbidden" : err.httpStatus === 404 ? "not_found" : "upstream_error";
      throw err;
    }
  }

  const resolvedUrl = getByDotPath(body, tpl.responseUrlPath || "url");
  if (typeof resolvedUrl === "string" && /^https?:\/\//i.test(resolvedUrl.trim())) {
    const actualQuality =
      getByDotPath(body, "quality") ||
      getByDotPath(body, "data.quality") ||
      quality;
    return {
      url: resolvedUrl.trim(),
      quality: typeof actualQuality === "string" ? actualQuality : quality,
    };
  }

  const err = new Error(body?.message || body?.msg || `未从响应字段 "${tpl.responseUrlPath || "url"}" 提取到有效音频 URL`);
  err.httpStatus = res.status === 403 ? 403 : 404;
  err.errorCode = err.httpStatus === 403 ? "forbidden" : "not_found";
  throw err;
}
