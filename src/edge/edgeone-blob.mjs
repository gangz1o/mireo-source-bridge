/**
 * Shared adapter for Tencent Cloud EdgeOne Makers Cloud Functions (`cloud-functions/`).
 * Uses `@edgeone/pages-blob` with strong consistency — auto-creates namespace on first call,
 * zero console setup and zero approval required.
 */

import { getStore } from "@edgeone/pages-blob";

import { handleEdgeRequest } from "./handler.mjs";

export function handleEdgeOneCloud(context) {
  const storeName = context?.env?.EDGEONE_BLOB_STORE || "mireo-bridge";
  const store = getStore({ name: storeName, consistency: "strong" });

  const kv = {
    async get(key) {
      const val = await store.get(`${key}.json`, { type: "text", consistency: "strong" });
      return val ?? null;
    },
    async put(key, value) {
      await store.set(`${key}.json`, String(value));
    },
  };

  return handleEdgeRequest(context.request, {
    runtime: "edgeone-makers",
    kv,
    envVars: context?.env || {},
  });
}
