// Keeps the signed photo agreements, and which photos each one covers. Server only.
//
// Each agreement is its own small file in the private photo store, under photo-consents/. They are our proof that a parent
// said yes, so photo deletion never touches them. If one can't be saved, the photo isn't taken.
//
// The chain: a photo names the one agreement it was sent under, and that agreement names one person. Both files are written
// here, never by the browser. The browser only says which agreement it means, and it has to be one of its own.
import { randomUUID } from "node:crypto";
import { AGREEMENT, AUTHORITY, PERSON_AGREEMENT, THINGS_AGREEMENT, cleanAbout, cleanSignature, consentTrouble, CONSENT_VERSION, isId, sameName, type ConsentInput, type ConsentKind, type ConsentTrouble, type SignedConsent } from "@/lib/photoConsent";
import { parsePhotoRef, photoPath, type PhotoRef } from "@/lib/photos";
import { readJson, saveJson } from "@/lib/photoStore";

const PREFIX = "photo-consents/";
const path = (owner: string, id: string) => `${PREFIX}${owner}/${id}.json`;
const photoNote = (ref: PhotoRef) => `${PREFIX}${ref.owner}/photo-${ref.id}.json`;
const orderNote = (orderId: string) => `${PREFIX}orders/${orderId.replace(/[^\w-]/g, "")}.json`;

/** `owner` comes from the signed cookie. For anyone's photos, the caller has already checked `person` is an id. */
export async function saveConsent(owner: string, c: ConsentInput, kind: ConsentKind): Promise<SignedConsent> {
  const things = kind === "things";
  const signed: SignedConsent = { kind, id: randomUUID(), owner, at: new Date().toISOString(), version: CONSENT_VERSION, name: cleanSignature(c.name), childState: things ? "" : String(c.state), ...(things ? {} : { person: String(c.person), about: cleanAbout(c.about) }), authority: AUTHORITY[kind], text: kind === "child" ? AGREEMENT : things ? THINGS_AGREEMENT : PERSON_AGREEMENT };
  await saveJson(path(owner, signed.id), signed);
  return signed;
}

/** Throws if storage can't be reached, so a hiccup is never mistaken for "nobody signed". */
export const readConsent = (owner: string, id: unknown) => (isId(owner) && isId(id) ? readJson<SignedConsent>(path(owner, id)) : Promise.resolve(null));

/** Written before the photo itself, so there is never a photo we can't trace to a signature. */
export const tiePhoto = (ref: PhotoRef, c: SignedConsent) => saveJson(photoNote(ref), { photo: photoPath(ref), consent: c.id, at: new Date().toISOString() });
const agreementOf = async (ref: PhotoRef) => (await readJson<{ consent: string }>(photoNote(ref)))?.consent || null;

/** The agreement one stored photo was sent under, if it still covers photos of this kind. */
export async function consentForPhoto(ref: PhotoRef, kind: ConsentKind): Promise<SignedConsent | null> {
  const c = await readConsent(ref.owner, await agreementOf(ref));
  return consentTrouble(c, { owner: ref.owner, kind, person: c?.person }) ? null : c;
}

/** Photos of one person, or of the things they love, and the agreement said to cover them. */
export type Album = { kind: ConsentKind; person?: string; name?: string; agreement: unknown; photos: (PhotoRef | null)[] };
export type Checked = { signed: SignedConsent[]; trouble?: undefined } | { trouble: ConsentTrouble | "wrong photo"; album: Album };

/** Run before every payment. One bad album stops the whole order. Albums with no photos need no agreement. */
export async function checkAlbums(owner: string | null, albums: Album[], now = Date.now()): Promise<Checked> {
  const signed: SignedConsent[] = [], people = new Set<string>(), used = new Set<string>();
  for (const album of albums) {
    if (!album.photos.length) continue;
    if (!owner) return { trouble: "missing", album };
    const c = await readConsent(owner, album.agreement);
    const trouble = consentTrouble(c, { owner, kind: album.kind, person: album.person, name: album.name ?? "" }, now);
    if (trouble) return { trouble, album };
    if (people.has(c!.person || album.kind)) return { trouble: "someone else", album };
    people.add(c!.person || album.kind);
    for (const ref of album.photos) {
      if (!ref || ref.owner !== owner || used.has(ref.id) || (await agreementOf(ref)) !== c!.id) return { trouble: "wrong photo", album };
      used.add(ref.id);
    }
    signed.push(c!);
  }
  return { signed };
}

/** Ties a signed agreement to an order. The signed copy itself is never changed. */
export async function linkConsent(c: SignedConsent, order: { orderId: string; email: string; child: string; photos: number }): Promise<void> {
  await saveJson(`${PREFIX}${c.owner}/${c.id}-order-${order.orderId.replace(/[^\w-]/g, "")}.json`, { ...order, at: new Date().toISOString(), consent: c });
}

// ---- orders finished later ----
// The "finish your order" email opens a new payment, often in another browser. So the order keeps its own note of what was
// checked: whose browser sent the photos, who is in them, and which agreement covers each one.

type OrderNote = { owner: string; child: string; /** The lines in Special details that name the extra characters. */ lines: string[]; albums: (Omit<Album, "photos"> & { photos: string[] })[] };
export type PhotoRow = { child: string; details: string; photos: string[]; themes: string[]; characters: string[] };

export const saveOrderNote = (orderId: string, owner: string, child: string, lines: string[], albums: Album[]) =>
  saveJson(orderNote(orderId), { owner, child, lines, at: new Date().toISOString(), albums: albums.filter((a) => a.photos.length).map((a) => ({ ...a, photos: a.photos.map((r) => photoPath(r!)) })) });

/** True when every photo on a saved order is still covered. An order from before these notes has none, so its photos need a new agreement. */
export async function orderStillCovered(orderId: string, row: PhotoRow, now = Date.now()): Promise<boolean> {
  if (![...row.photos, ...row.themes, ...row.characters].length) return true;
  const note = await readJson<OrderNote>(orderNote(orderId));
  if (!note) return false;
  // The order has to say exactly what was checked: same child, same characters, same photos in the same places.
  const refs = (list: string[]) => list.map(parsePhotoRef), key = (list: (PhotoRef | null)[]) => list.map((r) => (r ? photoPath(r) : "?")).join();
  const kept = (f: (k: ConsentKind) => boolean) => note.albums.filter((a) => f(a.kind)).flatMap((a) => a.photos).join();
  const details = row.details.split("\n");
  if (!sameName(note.child, row.child) || !note.lines.every((l) => details.includes(l))) return false;
  if (details.filter((l) => l.startsWith("Also in the story: ")).length !== note.lines.length) return false;
  if (kept((k) => k === "child") !== key(refs(row.photos)) || kept((k) => k === "things") !== key(refs(row.themes)) || kept((k) => k !== "child" && k !== "things") !== key(refs(row.characters))) return false;
  const byPath = new Map(refs([...row.photos, ...row.themes, ...row.characters]).map((r) => [photoPath(r!), r]));
  const albums = note.albums.map((a) => ({ ...a, ...(a.kind === "child" ? { name: row.child } : {}), photos: a.photos.map((p) => byPath.get(p) || null) }));
  return !(await checkAlbums(note.owner, albums, now)).trouble;
}
