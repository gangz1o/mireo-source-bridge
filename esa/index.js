/**
 * Mireo Source Bridge — Aliyun ESA Pages Entrypoint
 * Uses Aliyun ESA global `EdgeKV` (`new EdgeKV({ namespace: "mireo_kv" })`) for state persistence.
 * Static Web Console (`./public/index.html`) is served directly by ESA Pages `assets`.
 */

import { handleEdgeRequest } from "../src/edge/handler.mjs";

const DEFAULT_ESA_NAMESPACE = "mireo_kv";

function createEsaKv(env) {
  if (typeof EdgeKV === "undefined") {
    return null;
  }
  const namespace = env?.ESA_KV_NAMESPACE || DEFAULT_ESA_NAMESPACE;
  const store = new EdgeKV({ namespace });
  return {
    async get(key) {
      const val = await store.get(key, { type: "text" });
      return val === undefined ? null : val;
    },
    async put(key, value) {
      await store.put(key, String(value));
    },
  };
}

export default {
  async fetch(request, env) {
    return handleEdgeRequest(request, {
      runtime: "aliyun-esa",
      kv: createEsaKv(env),
      envVars: env || {},
    });
  },
};
