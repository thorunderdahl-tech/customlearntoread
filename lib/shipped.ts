export function trackingLink(v: unknown): string {
  try {
    const u = new URL(String(v || "").trim());
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}
