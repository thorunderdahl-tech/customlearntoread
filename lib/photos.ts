// Customer photos: what a photo link looks like, and when photos go.
//
// Every photo sits in private storage. A link looks like /api/photo/<owner>/<id> and is only an
// address: app/api/photo/[owner]/[id] checks who is asking before it sends anything. lib/photoStore.ts
// does the reading and writing. This file has no server code, so the order form can use it too.
//
// When photos go (Thor, Dec 24 and Dec 27 2026):
//   arrived     every paid book that uses the photo arrived two full weeks ago
//   unfinished  no paid order uses it, and 30 days have passed since the photo and the newest order that names it.
//               The clean-up checks Stripe first, because a lost payment notice can make a real order look unpaid.
//   limit       a paid order still isn't marked Delivered after 180 days. A person hears about it from day 90.

/** The order form suggests three photos of the child and takes up to five. Theme photos stay at three. */
export const MAX_CHILD_PHOTOS = 5;
export const MAX_THEME_PHOTOS = 3;
/** Photos of each extra character, such as a grandparent or a friend. */
export const MAX_PERSON_PHOTOS = 2;

/** Every place an order keeps photo links: the column in Airtable, and the box on the Stripe payment. The daily clean-up reads all of them. */
export const PHOTO_COLUMNS = ["Reference photos", "Theme photos", "Character photos"] as const;
export const PHOTO_BOXES = ["photos", "theme_photos", "character_photos"] as const;

export const PHOTO_PREFIX = "customer-photos/";
export const DAYS_AFTER_ARRIVAL = 14;
export const UNFINISHED_DAYS = 30;
export const WARN_DAYS = 90;
export const LIMIT_DAYS = 180;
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

export type StoredPhoto = { key: string; savedAt: number };
export type OrderFacts = { id?: string; status: string; deliveredOn?: string; createdTime: string; photos: string[] };
export type Why = "arrived" | "unfinished" | "limit";
export type Verdict = { photo: StoredPhoto; do: "delete" | "warn" | "keep"; why?: Why; orders: string[] };
const UNPAID = new Set(["", "Started", "Pending payment", "Abandoned", "Cancelled"]);

/** What should happen to each stored photo today. Pure, so it can be tested. `key` may be a link or a photoKey name. */
export function photoVerdicts(stored: StoredPhoto[], orders: OrderFacts[], now: number): Verdict[] {
  const start = new Date(`${POLICY_START}T00:00:00Z`).getTime();
  const uses = orders.map((o) => ({ o, at: new Date(o.createdTime).getTime(), keys: new Set(o.photos.map(photoKey)) }));
  return stored.map((photo): Verdict => {
    const mine = uses.filter(({ keys }) => keys.has(photoKey(photo.key)));
    const ids = mine.map(({ o }) => o.id || "").filter(Boolean);
    const say = (d: Verdict["do"], why?: Why): Verdict => ({ photo, do: d, why, orders: ids });
    // Orders from before the rule are a person's call, and so is anything with a date we can't read.
    if (!Number.isFinite(photo.savedAt) || mine.some(({ at }) => !Number.isFinite(at) || at < start)) return say("keep");
    const paid = mine.filter(({ o }) => !UNPAID.has(o.status));
    if (!paid.length) {
      const newest = Math.max(photo.savedAt, ...mine.map(({ at }) => at));
      return now - newest >= UNFINISHED_DAYS * DAY ? say("delete", "unfinished") : say("keep");
    }
    // Every paid order that uses the photo has to have arrived two full weeks ago.
    const arrived = paid.every(({ o }) => {
      const at = o.deliveredOn ? new Date(o.deliveredOn).getTime() : NaN;
      return o.status === "Delivered" && Number.isFinite(at) && now - at >= (DAYS_AFTER_ARRIVAL + 1) * DAY;
    });
    if (arrived) return say("delete", "arrived");
    // Waiting on a book that has a delivery date is normal. Waiting on one that doesn't can't go on forever.
    const stuck = paid.filter(({ o }) => !(o.status === "Delivered" && o.deliveredOn && Number.isFinite(new Date(o.deliveredOn).getTime())));
    if (!stuck.length) return say("keep");
    const age = now - Math.max(...stuck.map(({ at }) => at));
    return age >= LIMIT_DAYS * DAY ? say("delete", "limit") : age >= WARN_DAYS * DAY ? say("warn", "limit") : say("keep");
  });
}
