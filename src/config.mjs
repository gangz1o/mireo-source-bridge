import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { PLATFORM_ORDER, SUPPORTED_PLATFORMS } from "./shared/platforms.mjs";

export { PLATFORM_ORDER, SUPPORTED_PLATFORMS };

function loadDotEnv(filePath = path.resolve(process.cwd(), ".env")) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

export const CONFIG = {
  host: process.env.HOST || "0.0.0.0",
  port: Number(process.env.PORT || 8787),
  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || "./data"),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, ""),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  sessionSecret: process.env.SESSION_SECRET || "",
  serviceId: process.env.SERVICE_ID || "mireo-source-bridge",
  serviceName: process.env.SERVICE_NAME || "Mireo 聚合音源",
  serviceDescription:
    process.env.SERVICE_DESCRIPTION ||
    "通用音乐音源转换服务（支持洛雪 .js 音源与通用 HTTP 接口，输出标准 Mireo Open Source API v1）",
  mireoToken: process.env.MIREO_TOKEN || "",
  citApiUrl: (process.env.CIT_API_URL || "https://anime.xisb.cn/api/lx/url").replace(/\/+$/, ""),
  citApiKey: process.env.CIT_API_KEY || "",
  lxSourceUrl: process.env.LX_SOURCE_URL || "",
  citTimeoutMs: Number(process.env.CIT_TIMEOUT_MS || 20000),
  upstreamTimeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS || 12000),
  autoQualityFallback: (process.env.AUTO_QUALITY_FALLBACK ?? "true").toLowerCase() !== "false",
  enabledChannels: (process.env.ENABLED_CHANNELS || "wy,tx,kw,kg")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  statsTimeZone: process.env.STATS_TIMEZONE || "Asia/Shanghai",
};

export function generateToken(prefix = "mireo_") {
  return `${prefix}${crypto.randomBytes(24).toString("hex")}`;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const actual = crypto.scryptSync(String(password ?? ""), salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}
