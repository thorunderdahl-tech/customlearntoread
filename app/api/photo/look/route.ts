import { NextRequest, NextResponse } from "next/server";
import { visionAsk } from "@/lib/openai";
import { parsePhotoRef } from "@/lib/photos";
import { consentForPhoto } from "@/lib/consentStore";
import { isAdmin, maySee, readPhoto } from "@/lib/photoStore";
import { cleanPeople, LOOK_PROMPT } from "@/lib/photoLook";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reads one uploaded photo and suggests words for the "Their look" boxes. The parent sees
// every word and can change it. If this fails the form still works; they just type.
export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json().catch(() => ({}));
    const ref = parsePhotoRef(url);
    if (!ref || !(await maySee(req, ref))) return NextResponse.json({ error: "Unknown photo" }, { status: 400 });
    // AI never reads a family's photo unless the agreement it was sent under is for the child.
    if (!(await isAdmin(req)) && !(await consentForPhoto(ref, "child"))) return NextResponse.json({ error: "Please sign the photo agreement first." }, { status: 403 });
    const hour = 60 * 60 * 1000;
    if (tooMany(`look:${callerIp(req.headers)}`, 10, hour) || tooMany("look:everyone", 200, hour)) {
      return NextResponse.json({ error: "Busy" }, { status: 429 });
    }
    const bytes = await readPhoto(ref);
    if (!bytes) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    const raw = await visionAsk(LOOK_PROMPT, bytes.toString("base64"));
    return NextResponse.json({ people: cleanPeople(raw) });
  } catch (e: any) {
    console.error("photo look failed:", String(e?.message || e).slice(0, 200));
    return NextResponse.json({ error: "Couldn't read the photo" }, { status: 502 });
  }
}
