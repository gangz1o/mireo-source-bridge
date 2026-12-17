/**
 * Mireo Source Bridge — Cloudflare Workers Entrypoint
 */

import { handleEdgeRequest } from "../src/edge/handler.mjs";

export default {
  async fetch(request, env, _ctx) {
    const kv = env.MIREO_KV
      ? {
          get: (k) => env.MIREO_KV.get(k),
          put: (k, v) => env.MIREO_KV.put(k, v),
        }
      : null;

    return handleEdgeRequest(request, {
      runtime: "cloudflare-workers",
      kv,
      envVars: env,
      serveStatic: env.ASSETS
        ? (req, urlObj) => {
            const p = urlObj.pathname.replace(/\/+$/, "") || "/";
            if (p === "/" || p === "/index.html" || p === "/admin" || !/\.[a-z0-9]{1,8}$/i.test(p)) {
              return env.ASSETS.fetch(new Request(new URL("/", urlObj.origin), req));
            }
            return env.ASSETS.fetch(req);
          }
        : null,
    });
  },
};
