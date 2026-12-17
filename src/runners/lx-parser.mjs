/**
 * Pure static analyzer (ZERO eval / ZERO vm) for converting standard HTTP-based
 * LX Music (.js) custom source scripts into declarative HTTP templates.
 * Runs identically in Cloudflare Workers and Node.js.
 */

import { PLATFORM_ORDER, SUPPORTED_PLATFORMS } from "../shared/platforms.mjs";

export function parseLxHeader(code) {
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

function extractStringConsts(code) {
  const vars = {};
  const re = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(['"`])((?:\\.|(?!\2)[^\\\r\n])*)\2/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    const [, name, , value] = m;
    if (!vars[name]) {
      vars[name] = value;
    }
  }
  return vars;
}

function extractDetectedPlatforms(code, consts) {
  const detected = {};
  let allowSet = null;
  const allowRaw = consts.PLAT_ALLOW || consts.ALLOW_PLATFORMS || consts.SOURCES;
  if (allowRaw && !allowRaw.startsWith("__") && allowRaw.includes(",")) {
    allowSet = new Set(
      allowRaw
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
  }

  for (const pid of PLATFORM_ORDER) {
    if (allowSet && !allowSet.has(pid)) continue;
    const entryRe = new RegExp(
      `(?:['"]?${pid}['"]?)\\s*:\\s*\\{[^{}]*?qualitys\\s*:\\s*\\[([^\\]]+)\\]`,
      "s"
    );
    const match = code.match(entryRe);
    if (match) {
      const qualities = [];
      const qRe = /['"]([^'"]+)['"]/g;
      let qm;
      while ((qm = qRe.exec(match[1])) !== null) {
        const q = qm[1].trim();
        if (/^[A-Za-z0-9._-]{1,32}$/.test(q) && !qualities.includes(q)) {
          qualities.push(q);
        }
      }
      if (qualities.length) {
        detected[pid] = {
          name: SUPPORTED_PLATFORMS[pid].displayName,
          qualities,
        };
      }
    }
  }

  if (Object.keys(detected).length === 0) {
    for (const pid of PLATFORM_ORDER) {
      if (allowSet && !allowSet.has(pid)) continue;
      if (new RegExp(`['"]${pid}['"]|\\b${pid}\\s*:`).test(code)) {
        detected[pid] = {
          name: SUPPORTED_PLATFORMS[pid].displayName,
          qualities: SUPPORTED_PLATFORMS[pid].defaultQualities,
        };
      }
    }
  }

  return detected;
}

function mapExprToPlaceholder(expr, consts, keyVarNames) {
  const clean = expr
    .trim()
    .replace(/^encodeURIComponent\(([\s\S]+)\)$/, "$1")
    .trim();

  // String literal
  const lit = clean.match(/^(['"])((?:\\.|(?!\1)[^\\])*)\1$/);
  if (lit) return lit[2];

  // Known API base or constant
  if (consts[clean] !== undefined) {
    if (keyVarNames.has(clean)) return "{key}";
    return consts[clean];
  }

  const lower = clean.toLowerCase();
  if (/\b(key|apikey|api_key|user_key|secret|token)\b/.test(lower)) return "{key}";
  if (/\b(quality|type|br|bitrate|level)\b/.test(lower)) return "{quality}";
  if (/\b(source|platform|plat|server)\b/.test(lower)) return "{platform}";
  if (/\b(id|songmid|songid|hash|mid|musicid|trackid|rid)\b/.test(lower)) return "{id}";

  return null;
}

function extractUrlTemplate(code, consts, keyVarNames) {
  // Pattern 1: String concatenation starting with an API variable or https:// URL
  // e.g. const url = API + '?platform=' + encodeURIComponent(source) + ...;
  const concatRe =
    /(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*([A-Za-z_$][\w$]*|['"]https?:\/\/[^'"]+['"])\s*\+\s*([^;]+);/g;
  let m;
  while ((m = concatRe.exec(code)) !== null) {
    const firstPart = m[1].trim();
    const firstVal = firstPart.startsWith("'") || firstPart.startsWith('"')
      ? firstPart.slice(1, -1)
      : consts[firstPart];
    if (!firstVal || !/^https?:\/\//i.test(firstVal)) continue;

    const restTokens = m[2].split(/\s*\+\s*/);
    let built = firstVal;
    let ok = true;
    for (const tok of restTokens) {
      const mapped = mapExprToPlaceholder(tok, consts, keyVarNames);
      if (mapped === null) {
        ok = false;
        break;
      }
      built += mapped;
    }
    if (ok && built.includes("{id}")) {
      return built;
    }
  }

  // Pattern 2: Template literal `...${...}...`
  const tplRe = /`([^`]*\$\{[^`]+)`/g;
  while ((m = tplRe.exec(code)) !== null) {
    const raw = m[1];
    let ok = true;
    const replaced = raw.replace(/\$\{([^}]+)\}/g, (_, expr) => {
      const mapped = mapExprToPlaceholder(expr, consts, keyVarNames);
      if (mapped === null) {
        ok = false;
        return "";
      }
      return mapped;
    });
    if (ok && /^https?:\/\//i.test(replaced) && replaced.includes("{id}")) {
      return replaced;
    }
  }

  return null;
}

function extractHeaders(code, consts, keyVarNames) {
  const headers = {};
  const hBlock = code.match(/headers\s*:\s*\{([^{}]+)\}/s);
  if (!hBlock) return headers;
  const pairRe = /['"]?([A-Za-z0-9_-]+)['"]?\s*:\s*([^,\r\n}]+)/g;
  let m;
  while ((m = pairRe.exec(hBlock[1])) !== null) {
    const k = m[1].trim();
    if (/^(user-agent|accept|content-type)$/i.test(k)) continue;
    const v = mapExprToPlaceholder(m[2].trim(), consts, keyVarNames);
    if (v !== null) headers[k] = v;
  }
  return headers;
}

function extractResponseSpec(code) {
  let responseUrlPath = "url";
  if (/\b(?:body|data|res|resp)\s*\.\s*data\s*\.\s*url\b/.test(code)) {
    responseUrlPath = "data.url";
  } else if (/return\s+(?:body|res)\s*\.\s*url\b/.test(code)) {
    responseUrlPath = "url";
  } else if (/return\s+(?:body|res)\s*\.\s*data\b/.test(code)) {
    responseUrlPath = "data";
  }

  let successCodePath = "";
  let successCodeValue = "";
  const codeCheck = code.match(/\b(?:body|res|data)\.code\s*(?:!==|!=|===|==)\s*['"]?(\d+)['"]?/);
  if (codeCheck) {
    successCodePath = "code";
    successCodeValue = codeCheck[1];
  }

  return { responseUrlPath, successCodePath, successCodeValue };
}

/**
 * Statically parse a standard HTTP-based LX Music .js script into a Mireo HTTP template source.
 * Throws a clear error if the script uses dynamic obfuscation/encryption that requires the Docker VM runtime.
 */
export function parseLxScriptToHttpTemplate(code) {
  if (typeof code !== "string" || !code.trim()) {
    throw new Error("脚本内容不能为空");
  }

  const meta = parseLxHeader(code);
  const consts = extractStringConsts(code);

  const keyVarNames = new Set();
  let apiKey = "";
  for (const [k, v] of Object.entries(consts)) {
    if (/(?:^|_)(?:key|apikey|secret|token)$/i.test(k) && v && !v.startsWith("__")) {
      keyVarNames.add(k);
      if (!apiKey) apiKey = v;
    }
  }

  const urlTemplate = extractUrlTemplate(code, consts, keyVarNames);
  if (!urlTemplate) {
    throw new Error(
      "该洛雪 .js 脚本包含自定义签名/混淆或非标准请求拼装，无法在 Cloudflare Workers 静态转换（Workers 禁止动态执行 JS）。请改用「通用 HTTP 取流模板」手动配置，或使用 Docker 全功能版（支持完整 VM 沙箱执行任意 .js）。"
    );
  }

  const detectedPlatforms = extractDetectedPlatforms(code, consts);
  if (Object.keys(detectedPlatforms).length === 0) {
    throw new Error("未在脚本中识别到受支持的平台（wy / tx / kw / kg）。");
  }

  const methodMatch = code.match(/method\s*:\s*['"](GET|POST)['"]/i);
  const method = methodMatch ? methodMatch[1].toUpperCase() : "GET";
  const headers = extractHeaders(code, consts, keyVarNames);
  const { responseUrlPath, successCodePath, successCodeValue } = extractResponseSpec(code);

  return {
    meta,
    detectedPlatforms,
    template: {
      url: urlTemplate,
      method,
      headers,
      body: "",
      apiKey,
      responseUrlPath,
      successCodePath,
      successCodeValue,
      platformMap: { wy: "wy", tx: "tx", kw: "kw", kg: "kg" },
    },
  };
}
