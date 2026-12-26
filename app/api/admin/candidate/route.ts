import { NextRequest, NextResponse } from "next/server";
import { parsePhotoRef } from "@/lib/photos";
import { readPhoto } from "@/lib/photoStore";

export const runtime = "nodejs";

// Streams a candidate image from Vercel Blob to the admin create screen.
// The proxy (same-origin, admin-authed via /api/admin/* middleware) avoids any
// cross-origin/canvas-taint issues when the browser composites the pages.
// Only blob storage URLs are allowed — this must never become an open proxy.
export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get("src") || "";
  const ref = parsePhotoRef(src); // a customer photo, in private storage
  if (ref) {
    const bytes = await readPhoto(ref).catch(() => null);
    if (!bytes) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    return new NextResponse(new Uint8Array(bytes), { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store" } });
  }
  let host = "";
  try { host = new URL(src).hostname; } catch { /* invalid URL */ }
  // Blob = pipeline art + character sheets; Cloudinary = photos on older orders that haven't been moved yet.
  // Airtable attachments = files dropped on the order's "Art Files for Reference".
  if (!/\.blob\.vercel-storage\.com$/.test(host) && host !== "res.cloudinary.com" && !/\.airtableusercontent\.com$/.test(host)) {
    return NextResponse.json({ error: "Only blob storage, order-photo and Airtable attachment URLs are allowed" }, { status: 400 });
  }
  const res = await fetch(src, { cache: "no-store" });
  if (!res.ok) return NextResponse.json({ error: `Fetch failed (${res.status})` }, { status: 502 });
  return new NextResponse(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") || "image/jpeg",
      "cache-control": "private, max-age=300",
    },
  });
}
