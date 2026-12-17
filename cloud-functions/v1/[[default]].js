import { handleEdgeOneCloud } from "../../src/edge/edgeone-blob.mjs";

export function onRequest(context) {
  return handleEdgeOneCloud(context);
}
