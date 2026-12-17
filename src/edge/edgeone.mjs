/**
 * Shared adapter for Tencent Cloud EdgeOne Pages Edge Functions.
 * Supports KV bound either as global variable `MIREO_KV` (EdgeOne standard)
 * or on `context.env.MIREO_KV`.
 */

import { handleEdgeRequest } from "./handler.mjs";

export function handleEdgeOneContext(context) {
  const rawKv =
    context?.env?.MIREO_KV ??
    (typeof globalThis !== "undefined" ? globalThis.MIREO_KV : null) ??
    null;

  const kv = rawKv
    ? {
        get: (k) => rawKv.get(k),
        put: (k, v) => rawKv.put(k, v),
      }
    : null;

  return handleEdgeRequest(context.request, {
    runtime: "edgeone-pages",
    kv,
    envVars: context?.env || {},
  });
}
