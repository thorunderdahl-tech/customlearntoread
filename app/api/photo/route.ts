import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { listOrders } from "@/lib/airtable";
import { readConsent, tiePhoto } from "@/lib/consentStore";
import { consentKind, consentTrouble } from "@/lib/photoConsent";
import { PHOTO_COLUMNS, parsePhotoRef, photoKey, photoLink, photoPath } from "@/lib/photos";
import { cleanPhoto, deletePhotos, ownerFrom, photosReady, rememberOwner, savePhoto } from "@/lib/photoStore";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 30;

// Takes one photo from the order form and puts a clean copy in private storage. The address it
// gives back opens only for the browser that sent it, and for admin. No signed agreement for this person, no photo.
// ?of= says whose photos, &person= their id, &agreement= the signed copy. A name is never put in the address.
export async function POST(req: NextRequest) {
  // Checked before the file is read: with no private storage, we don't take photos at all.
  if (!photosReady()) {
    return NextResponse.json({ error: "We can't take photos right now. You can still order: tell us how they look instead." }, { status: 503 });
  }
  if (req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (tooMany(`photo:${callerIp(req.headers)}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "That's a lot of photos. Please try again in an hour." }, { status: 429 });
  }
  const owner = ownerFrom(req), q = req.nextUrl.searchParams;
  // Photos of things, and of each extra character, need their own signature. Anything else counts as a photo of the child.
  const kind = consentKind(q.get("of"));
  try {
    const signed = owner ? await readConsent(owner, q.get("agreement")) : null;
    if (!owner || !signed || consentTrouble(signed, { owner, kind, person: q.get("person") || undefined })) return NextResponse.json({ error: "Please sign the photo agreement first.", sign: true }, { status: 403 });
    const file = (await req.formData()).get("file");
    if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "Please choose a photo." }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
    let jpg: Buffer;
    try {
      jpg = await cleanPhoto(Buffer.from(await file.arrayBuffer()));
    } catch {
      return NextResponse.json({ error: "We couldn't open that file. Please use a JPG or PNG photo." }, { status: 415 });
    }
    const ref = { owner, id: randomUUID() };
    await tiePhoto(ref, signed);
    await savePhoto(ref, jpg);
    const res = NextResponse.json({ url: photoLink(ref) });
    rememberOwner(res, owner);
    return res;
  } catch (e: any) {
    console.error("photo upload failed:", e?.message || e);
    return NextResponse.json({ error: "The photo didn't upload. Please try again." }, { status: 500 });
  }
}

// A parent took a photo back off the form. It goes now, not in 30 days, unless an order already uses it.
export async function DELETE(req: NextRequest) {
  const { url } = await req.json().catch(() => ({}));
  const ref = parsePhotoRef(url);
  if (!ref || ownerFrom(req) !== ref.owner) return NextResponse.json({ error: "Unknown photo" }, { status: 404 });
  try {
    const key = photoPath(ref);
    const orders = await listOrders();
    const used = orders.some((o) => PHOTO_COLUMNS.some((f) => String(o.fields?.[f] || "").split(/\s+/).some((u) => u && photoKey(u) === key)));
    if (!used) await deletePhotos([key]);
    return NextResponse.json({ ok: true, deleted: !used });
  } catch (e: any) {
    console.error("photo take-back failed:", e?.message || e); // the daily clean-up will get it
    return NextResponse.json({ error: "Not deleted yet" }, { status: 500 });
  }
}
