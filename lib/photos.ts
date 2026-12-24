// Customer photos: where they live, which links we trust, and when they go.
//
// Rule (Thor, Dec 24 2026): nothing a customer sent is deleted until two weeks after their
// book has arrived. A photo with no paid, delivered order is never deleted automatically,
// because a lost payment notice can make a real order look unpaid.

export const PHOTO_PREFIX = "customer-photos/";
export const DAYS_AFTER_ARRIVAL = 14;
/** Orders placed before this day are never cleaned up automatically. A person decides about those. */
export const POLICY_START = "2026-12-24";

const DAY = 24 * 60 * 60 * 1000;

/** The Blob token carries the store's id, so only links into our own store pass. */
function ourBlobHost(): string {
  const id = (process.env.BLOB_READ_WRITE_TOKEN || "").split("_")[3] || "";
  return id ? `${id.toLowerCase()}.public.blob.vercel-storage.com` : "";
}

export function isStoredPhoto(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !!ourBlobHost() && u.host === ourBlobHost() && /^\/customer-photos\/[\w-]+\.jpg$/.test(u.pathname);
  } catch {
    return false;
  }
}

/** Older orders kept their photos at Cloudinary. Saved drafts may still point there. */
export function isCustomerPhoto(url: unknown): url is string {
  if (isStoredPhoto(url)) return true;
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
  return typeof url === "string" && !!cloud && url.startsWith(`https://res.cloudinary.com/${cloud}/`);
}

export type OrderFacts = { status: string; deliveredOn?: string; createdTime: string; photos: string[] };
const UNPAID = new Set(["", "Pending payment", "Abandoned", "Cancelled"]);

/** Which stored photos may be deleted today. Pure, so it can be tested. */
export function photosDue(stored: string[], orders: OrderFacts[], now: number): string[] {
  const start = new Date(`${POLICY_START}T00:00:00Z`).getTime();
  return stored.filter((url) => {
    const paid = orders.filter((o) => o.photos.includes(url) && !UNPAID.has(o.status));
    // Every paid order that uses the photo has to have arrived two full weeks ago.
    return paid.length > 0 && paid.every((o) => {
      const arrived = o.deliveredOn ? new Date(o.deliveredOn).getTime() : NaN;
      return o.status === "Delivered" && Number.isFinite(arrived) && now - arrived >= (DAYS_AFTER_ARRIVAL + 1) * DAY && new Date(o.createdTime).getTime() >= start;
    });
  });
}
