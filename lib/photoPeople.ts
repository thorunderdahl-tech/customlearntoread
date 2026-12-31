// Keeps each person's photos and signed agreement together on the order form. No server code here.
// The server checks all of this again before payment (lib/consentStore.ts). This is so a family finds out right away, and why.
import { cleanAbout, CONSENT_VERSION, isId, newId, sameName } from "@/lib/photoConsent";

/** Someone who may be in photos: the child, or an extra character. `photo_for` is the name the agreement was opened for. */
export type InPhotos = { photo_id: string; photo_for: string; photo_state: string; photo_who: boolean; photo_use: boolean; photo_name: string; agreed: string; signed: string; photos: string[]; /** Photos taken off because the agreement no longer fit. They are not deleted here. */ came_off: number };

export const nobodyYet = (): InPhotos => ({ photo_id: newId(), photo_for: "", photo_state: "", photo_who: false, photo_use: false, photo_name: "", agreed: "", signed: "", photos: [], came_off: 0 });

/** A fresh start for these photos: new id, no answers, no signature. The old agreement can't come back, even if the name does. */
export const detach = (p: InPhotos): InPhotos => ({ ...nobodyYet(), came_off: p.came_off + p.photos.length });

/** The photo half of a person, once their name is settled. The same object back means nothing changed. */
export const settle = <T extends InPhotos>(p: T, name: string): T => (!p.photo_for || sameName(p.photo_for, name) ? p : { ...p, ...detach(p) });

/** What a saved draft may bring back. Anything signed before agreements named one person has to be signed again. */
export function restore(d: Partial<InPhotos> | null | undefined, name: string, isPhoto: (u: unknown) => unknown): InPhotos {
  const had = (Array.isArray(d?.photos) ? d!.photos : []).filter(isPhoto), came_off = Number(d?.came_off) || 0;
  if (!d || d.agreed !== CONSENT_VERSION || !isId(d.signed) || !isId(d.photo_id) || !cleanAbout(d.photo_for)) {
    // Not signed. The state they live in is worth keeping, as long as it was answered for this same person.
    const same = cleanAbout(d?.photo_for) !== "" && sameName(d!.photo_for, name);
    return { ...nobodyYet(), ...(same ? { photo_for: String(d!.photo_for), photo_state: String(d!.photo_state || "") } : {}), came_off: came_off + had.length };
  }
  return settle({ photo_id: d.photo_id, photo_for: String(d.photo_for), photo_state: String(d.photo_state || ""), photo_who: true, photo_use: true, photo_name: String(d.photo_name || ""), agreed: d.agreed, signed: d.signed, photos: had, came_off }, name);
}
