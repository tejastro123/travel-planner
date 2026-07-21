import { renderTripMap } from "../features.js";
export async function init(container) {
  const cleanup = renderTripMap(container);
  return cleanup;
}
