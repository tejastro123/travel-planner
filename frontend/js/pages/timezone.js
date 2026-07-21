import { renderTimezoneClock } from "../advanced.js";
export async function init(container) {
  const cleanup = renderTimezoneClock(container);
  return cleanup;
}
