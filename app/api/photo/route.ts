import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { PHOTO_PREFIX } from "@/lib/photos";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 30;

// Takes one photo from the order form and stores a clean copy: turned the right way up,
// made smaller, and with the location and camera details stripped out.
export async function POST(req: NextRequest) {
  try {
    if (tooMany(`photo:${callerIp(req.headers)}`, 20, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "That's a lot of photos. Please try again in an hour." }, { status: 429 });
    }
    const file = (await req.formData()).get("file");
    if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "Please choose a photo." }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
    let jpg: Buffer;
    try {
      jpg = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 })
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 88 })
        .toBuffer();
    } catch {
      return NextResponse.json({ error: "We couldn't open that file. Please use a JPG or PNG photo." }, { status: 415 });
    }
    const blob = await put(`${PHOTO_PREFIX}${crypto.randomUUID()}.jpg`, jpg, { access: "public", contentType: "image/jpeg", addRandomSuffix: false });
    return NextResponse.json({ url: blob.url });
  } catch (e: any) {
    console.error("photo upload failed:", e?.message || e);
    return NextResponse.json({ error: "The photo didn't upload. Please try again." }, { status: 500 });
  }
}
