import { handleEdgeOneContext } from "../../src/edge/edgeone.mjs";

export function onRequest(context) {
  return handleEdgeOneContext(context);
}
