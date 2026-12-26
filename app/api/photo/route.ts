import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { photoLink } from "@/lib/photos";
import { cleanPhoto, newOwner, ownerFrom, photosReady, rememberOwner, savePhoto } from "@/lib/photoStore";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 30;

// Takes one photo from the order form and puts a clean copy in private storage. The address it
// gives back opens only for the browser that sent it, and for admin.
export async function POST(req: NextRequest) {
  // Checked before the file is read: with no private storage, we don't take photos at all.
  if (!photosReady()) {
    return NextResponse.json({ error: "We can't take photos right now. You can still order: tell us how they look instead." }, { status: 503 });
  }
  if (req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  try {
    if (tooMany(`photo:${callerIp(req.headers)}`, 20, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "That's a lot of photos. Please try again in an hour." }, { status: 429 });
    }
    const file = (await req.formData()).get("file");
    if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "Please choose a photo." }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
    let jpg: Buffer;
    try {
      jpg = await cleanPhoto(Buffer.from(await file.arrayBuffer()));
    } catch {
      return NextResponse.json({ error: "We couldn't open that file. Please use a JPG or PNG photo." }, { status: 415 });
    }
    const owner = ownerFrom(req) || newOwner();
    const ref = await savePhoto({ owner, id: randomUUID() }, jpg);
    const res = NextResponse.json({ url: photoLink(ref) });
    rememberOwner(res, owner);
    return res;
  } catch (e: any) {
    console.error("photo upload failed:", e?.message || e);
    return NextResponse.json({ error: "The photo didn't upload. Please try again." }, { status: 500 });
  }
}
