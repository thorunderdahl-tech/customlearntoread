import { NextRequest, NextResponse } from "next/server";
import { parsePhotoRef } from "@/lib/photos";
import { maySee, readPhoto } from "@/lib/photoStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
};

// Shows one customer photo to the browser that sent it, or to admin. Someone who isn't allowed gets the
// same answer whether or not the photo exists.
export async function GET(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const ref = parsePhotoRef(pathname);
  if (!ref || !(await maySee(req, ref))) {
    // A link tapped in an order email: offer the admin sign-in, then come back here.
    if (req.headers.get("sec-fetch-dest") === "document") {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url, { headers: PRIVATE });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: PRIVATE });
  }
  try {
    const bytes = await readPhoto(ref);
    if (!bytes) return NextResponse.json({ error: "Not found" }, { status: 404, headers: PRIVATE });
    return new NextResponse(new Uint8Array(bytes), { headers: { ...PRIVATE, "Content-Type": "image/jpeg", "Content-Disposition": "inline" } });
  } catch (e: any) {
    console.error("photo read failed:", e?.message || e);
    return NextResponse.json({ error: "Couldn't open the photo" }, { status: 502, headers: PRIVATE });
  }
}
