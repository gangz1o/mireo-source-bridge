/**
 * Shared adapter for Tencent Cloud EdgeOne Makers / Pages Edge Functions.
 * On EdgeOne Makers, KV namespaces are injected as global variables (e.g. `MIREO_KV`),
 * NOT on `context.env`.
 */

import { handleEdgeRequest } from "./handler.mjs";

export function handleEdgeOneContext(context) {
  const rawKv =
    (typeof MIREO_KV !== "undefined" ? MIREO_KV : null) ??
    (typeof globalThis !== "undefined" && globalThis.MIREO_KV ? globalThis.MIREO_KV : null);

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
