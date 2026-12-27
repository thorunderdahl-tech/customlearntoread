// The only place that reads or writes customer photos. Server only.
//
// Photos live in their own private Vercel Blob store, separate from the public one that holds finished
// books. If that store or the signing secret is missing, nothing is accepted: there is no public fallback.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { del, get, list, put } from "private-blob";
import type { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { ADMIN_COOKIE, sessionSecret, verifySession } from "@/lib/auth";
import { parsePhotoRef, photoPath, PHOTO_PREFIX, type PhotoRef, type StoredPhoto } from "@/lib/photos";

// ---- storage ----

type StoreAuth = { token: string } | { storeId: string };

/** Vercel names these after the prefix chosen when the store is connected (PHOTOS), with or without BLOB in the middle. */
function storeAuth(): StoreAuth | null {
  const env = process.env;
  const token = env.PHOTOS_READ_WRITE_TOKEN || env.PHOTOS_BLOB_READ_WRITE_TOKEN;
  if (token) return { token };
  const storeId = env.PHOTOS_STORE_ID || env.PHOTOS_BLOB_STORE_ID; // signs in with Vercel's own short-lived token
  return storeId ? { storeId } : null;
}

export const photosReady = () => !!storeAuth() && sessionSecret().length >= 8;

function auth(): StoreAuth {
  const a = storeAuth();
  if (!a) throw new Error("private photo storage isn't connected");
  return a;
}

/** Right way up, a sensible size, and with the location and camera details stripped out. Throws if it isn't a picture. */
export const cleanPhoto = (bytes: Buffer, size = 1600) =>
  sharp(bytes, { limitInputPixels: 60_000_000 }).rotate().resize(size, size, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();

export async function savePhoto(ref: PhotoRef, jpg: Buffer, allowOverwrite = false): Promise<PhotoRef> {
  await put(photoPath(ref), jpg, { ...auth(), access: "private", contentType: "image/jpeg", addRandomSuffix: false, allowOverwrite, cacheControlMaxAge: 60 });
  return ref;
}

export async function readPhoto(ref: PhotoRef): Promise<Buffer | null> {
  const found = await get(photoPath(ref), { ...auth(), access: "private", useCache: false });
  if (!found || found.statusCode !== 200) return null;
  return Buffer.from(await new Response(found.stream).arrayBuffer());
}

/** Every stored photo, named the way photoKey names it, and when it was saved. */
export async function storedPhotos(): Promise<StoredPhoto[]> {
  const out: StoredPhoto[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ ...auth(), prefix: PHOTO_PREFIX, cursor, limit: 1000 });
    out.push(...page.blobs.map((b) => ({ key: b.pathname, savedAt: new Date(b.uploadedAt).getTime() })));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

export async function deletePhotos(paths: string[]): Promise<void> {
  const mine = paths.filter((p) => p.startsWith(PHOTO_PREFIX));
  if (mine.length) await del(mine, auth());
}

// Small records kept beside the photos: signed agreements and the deletion log. Photo deletion can't reach them,
// because deletePhotos only accepts names that start with PHOTO_PREFIX.
export async function saveJson(path: string, data: unknown, allowOverwrite = false): Promise<void> {
  if (path.startsWith(PHOTO_PREFIX)) throw new Error("records don't go in the photo folder");
  await put(path, JSON.stringify(data, null, 1), { ...auth(), access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite, cacheControlMaxAge: 60 });
}
export async function readJson<T>(path: string): Promise<T | null> {
  const found = await get(path, { ...auth(), access: "private", useCache: false });
  if (!found || found.statusCode !== 200) return null;
  return (await new Response(found.stream).json()) as T;
}

/** Any picture an order points to: private photos from the store, everything else (art, attachments) by its address. */
export async function imageBytes(url: string): Promise<Buffer> {
  const ref = parsePhotoRef(url);
  if (ref) {
    const bytes = await readPhoto(ref);
    if (!bytes) throw new Error("photo not found");
    return bytes;
  }
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`ref fetch failed (${res.status}): ${url.slice(0, 80)}`);
  return Buffer.from(await res.arrayBuffer());
}

// ---- who may see a photo ----
// The browser that sends a photo gets a signed cookie that page scripts can't read. It opens that browser's
// photos and nobody else's. Thor and Lydia's admin sign-in opens all of them.

export const OWNER_COOKIE = "__Host-clr_photos";
const OWNER_DAYS = 30;

const sign = (body: string) => createHmac("sha256", sessionSecret()).update(`photo-owner:${body}`).digest();

export function ownerFrom(req: NextRequest): string | null {
  if (!sessionSecret()) return null;
  const [owner, exp, sig, extra] = (req.cookies.get(OWNER_COOKIE)?.value || "").split(".");
  if (!owner || !exp || !sig || extra !== undefined || !/^[0-9a-f-]{36}$/.test(owner) || !/^\d{13}$/.test(exp)) return null;
  const want = sign(`${owner}.${exp}`);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  return Date.now() < Number(exp) ? owner : null;
}

export const newOwner = () => randomUUID();

export function rememberOwner(res: NextResponse, owner: string): void {
  const body = `${owner}.${Date.now() + OWNER_DAYS * 864e5}`;
  res.cookies.set(OWNER_COOKIE, `${body}.${sign(body).toString("base64url")}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: OWNER_DAYS * 86400 });
}

export const isAdmin = (req: NextRequest) => verifySession(req.cookies.get(ADMIN_COOKIE)?.value, sessionSecret());

export async function maySee(req: NextRequest, ref: PhotoRef): Promise<boolean> {
  return ownerFrom(req) === ref.owner || (await isAdmin(req));
}
