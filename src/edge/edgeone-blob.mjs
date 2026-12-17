/**
 * Shared adapter for Tencent Cloud EdgeOne Makers Cloud Functions (`cloud-functions/`).
 * Uses `@edgeone/pages-blob` with strong consistency for writes & admin reads,
 * plus a short in-memory TTL cache (60s) for read-only `/v1/*` and `/health` paths
 * so playback/search requests avoid paying ~700ms remote Blob round-trips on every call.
 */

import { getStore } from "@edgeone/pages-blob";

import { handleEdgeRequest } from "./handler.mjs";

const STATE_CACHE_TTL_MS = 60_000;
const stateCache = new Map(); // key -> { value: string | null, expiresAt: number }

const META_CACHE_MAX_ENTRIES = 200;
const metaCache = new Map(); // cacheKey -> { status, body, contentType, expiresAt }

const enc = new TextEncoder();

async function safeTokenEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i += 1) diff |= va[i] ^ vb[i];
  return diff === 0;
}

function getMetaTtlMs(pathname) {
  if (!pathname.startsWith("/v1/channels/")) return 0;
  if (pathname.endsWith("/stream")) return 0; // always resolve fresh audio URLs
  if (pathname.endsWith("/lyrics")) return 10 * 60_000;
  if (pathname.endsWith("/charts") || pathname.includes("/charts/")) return 5 * 60_000;
  if (pathname.includes("/discover/")) return 2 * 60_000;
  return 60_000; // search / albums / artists / playlists
}

function setMetaCache(key, entry) {
  if (metaCache.size >= META_CACHE_MAX_ENTRIES) {
    const oldestKey = metaCache.keys().next().value;
    if (oldestKey !== undefined) metaCache.delete(oldestKey);
  }
  metaCache.set(key, entry);
}

export async function handleEdgeOneCloud(context) {
  const storeName = context?.env?.EDGEONE_BLOB_STORE || "mireo-bridge";
  const store = getStore({ name: storeName, consistency: "strong" });
  const urlObj = new URL(context.request.url);
  const pathname = urlObj.pathname.replace(/\/+$/, "") || "/";
  const isAdminPath = pathname.startsWith("/admin/");

  const kv = {
    async get(key) {
      const cacheKey = `${storeName}:${key}`;
      if (!isAdminPath) {
        const hit = stateCache.get(cacheKey);
        if (hit && hit.expiresAt > Date.now()) {
          return hit.value;
        }
      }
      const val = await store.get(`${key}.json`, { type: "text", consistency: "strong" });
      const normalized = val ?? null;
      stateCache.set(cacheKey, {
        value: normalized,
        expiresAt: Date.now() + STATE_CACHE_TTL_MS,
      });
      return normalized;
    },
    async put(key, value, options) {
      const strVal = String(value);
      await store.set(`${key}.json`, strVal);
      stateCache.set(`${storeName}:${key}`, {
        value: strVal,
        expiresAt: Date.now() + STATE_CACHE_TTL_MS,
      });
      // Clear metadata cache on config changes (e.g. switching sources/platforms)
      if (!options?.preserveMetaCache) {
        metaCache.clear();
      }
    },
  };

  // Serve cached L1/L2 metadata responses only AFTER validating Bearer auth
  const ttlMs = context.request.method === "GET" ? getMetaTtlMs(pathname) : 0;
  if (ttlMs > 0) {
    const authHeader = context.request.headers.get("authorization") || "";
    const metaKey = `${pathname}?${urlObj.searchParams.toString()}`;
    const cached = metaCache.get(metaKey);
    if (cached && cached.expiresAt > Date.now() && authHeader.toLowerCase().startsWith("bearer ")) {
      // Quickly verify token against cached state
      const rawState = await kv.get("mireo_bridge_state_v1");
      if (rawState) {
        try {
          const st = JSON.parse(rawState);
          const token = authHeader.slice(7).trim();
          if (token && st?.auth?.mireoToken && (await safeTokenEquals(token, st.auth.mireoToken))) {
            return new Response(cached.body, {
              status: cached.status,
              headers: {
                ...(cached.contentType ? { "Content-Type": cached.contentType } : {}),
                "Cache-Control": "no-store",
                "X-Bridge-Cache": "HIT",
              },
            });
          }
        } catch {
          // fall through to normal handler
        }
      }
    }
  }

  const response = await handleEdgeRequest(context.request, {
    runtime: "edgeone-makers",
    kv,
    envVars: context?.env || {},
  });

  if (ttlMs > 0 && (response.status === 200 || response.status === 204)) {
    const body = response.status === 204 ? null : await response.clone().text();
    const metaKey = `${pathname}?${urlObj.searchParams.toString()}`;
    setMetaCache(metaKey, {
      status: response.status,
      body,
      contentType: response.headers.get("content-type"),
      expiresAt: Date.now() + ttlMs,
    });
  }

  return response;
}
