// Customer photos: what a photo link looks like, and when photos go.
//
// Every photo sits in private storage. A link looks like /api/photo/<owner>/<id> and is only an
// address: app/api/photo/[owner]/[id] checks who is asking before it sends anything. lib/photoStore.ts
// does the reading and writing. This file has no server code, so the order form can use it too.
//
// Rule (Thor, Dec 24 2026): nothing a customer sent is deleted until two weeks after their
// book has arrived. A photo with no paid, delivered order is never deleted automatically,
// because a lost payment notice can make a real order look unpaid.

export const PHOTO_PREFIX = "customer-photos/";
export const DAYS_AFTER_ARRIVAL = 14;
/** Orders placed before this day are never cleaned up automatically. A person decides about those. */
export const POLICY_START = "2026-12-24";

const DAY = 24 * 60 * 60 * 1000;

/** `owner` is the browser that sent it, the order it was added to in admin, or "moved" for older photos. */
export type PhotoRef = { owner: string; id: string };

const REF = /^(?:https?:\/\/[^/?#\s]+)?\/api\/photo\/([A-Za-z0-9-]{4,40})\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

/** The host is ignored on purpose: a link only ever names a file in our own private storage, never a place to fetch from. */
export function parsePhotoRef(url: unknown): PhotoRef | null {
  const m = typeof url === "string" ? REF.exec(url) : null;
  return m ? { owner: m[1], id: m[2] } : null;
}

export const photoLink = (p: PhotoRef, site = "") => `${site.replace(/\/+$/, "")}/api/photo/${p.owner}/${p.id}`;
export const photoPath = (p: PhotoRef) => `${PHOTO_PREFIX}${p.owner}/${p.id}.jpg`;

/** One name per photo, however its link was written. */
export function photoKey(url: string): string {
  const p = parsePhotoRef(url);
  return p ? photoPath(p) : url;
}

/** Photos saved before private storage: anyone who has one of these links can open it. */
export function isPublicPhoto(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (u.host === "res.cloudinary.com") return true;
    return u.host.endsWith(".public.blob.vercel-storage.com") && isPublicPhotoPath(u.pathname.slice(1));
  } catch {
    return false;
  }
}
/** In the public store, the order form used customer-photos/ and the admin tool used refs/<order>/photo-<time>.jpg. */
export const isPublicPhotoPath = (path: string) => /^customer-photos\/[\w-]+\.jpg$/.test(path) || /^refs\/[^/]+\/photo-\d+\.jpg$/.test(path);

export type OrderFacts = { status: string; deliveredOn?: string; createdTime: string; photos: string[] };
const UNPAID = new Set(["", "Pending payment", "Abandoned", "Cancelled"]);

/** Which stored photos may be deleted today. Pure, so it can be tested. Both sides may be links or photoKey names. */
export function photosDue(stored: string[], orders: OrderFacts[], now: number): string[] {
  const start = new Date(`${POLICY_START}T00:00:00Z`).getTime();
  const uses = orders.map((o) => ({ o, keys: new Set(o.photos.map(photoKey)) }));
  return stored.filter((url) => {
    const paid = uses.filter(({ o, keys }) => keys.has(photoKey(url)) && !UNPAID.has(o.status)).map(({ o }) => o);
    // Every paid order that uses the photo has to have arrived two full weeks ago.
    return paid.length > 0 && paid.every((o) => {
      const arrived = o.deliveredOn ? new Date(o.deliveredOn).getTime() : NaN;
      return o.status === "Delivered" && Number.isFinite(arrived) && now - arrived >= (DAYS_AFTER_ARRIVAL + 1) * DAY && new Date(o.createdTime).getTime() >= start;
    });
  });
}
