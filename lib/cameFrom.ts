export const CAME_FROM_KEY = "clr_from";
const KEEP = 60 * 24 * 60 * 60 * 1000;
export function cameFrom(): string {
  try {
    const d = JSON.parse(localStorage.getItem(CAME_FROM_KEY) || "null");
    return d && Date.now() - d.at < KEEP ? String(d.v) : "";
  } catch { return ""; }
}
