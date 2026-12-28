import { NextRequest, NextResponse } from "next/server";
import { consentProblem, thingsProblem } from "@/lib/photoConsent";
import { rememberConsent, saveConsent } from "@/lib/consentStore";
import { newOwner, ownerFrom, photosReady, rememberOwner } from "@/lib/photoStore";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const runtime = "nodejs";

// Saves the photo agreement a parent just signed. Nothing can be uploaded until this has worked.
export async function POST(req: NextRequest) {
  if (!photosReady()) return NextResponse.json({ error: "We can't take photos right now. You can still order: tell us how they look instead." }, { status: 503 });
  if (req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (tooMany(`consent:${callerIp(req.headers)}`, 20, 60 * 60 * 1000)) return NextResponse.json({ error: "Please try again in an hour." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const kind = body?.kind === "things" ? "things" : "child";
  const problem = kind === "things" ? thingsProblem(body) : consentProblem(body || {});
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  try {
    const owner = ownerFrom(req) || newOwner();
    const signed = await saveConsent(owner, body, kind);
    const res = NextResponse.json({ ok: true, at: signed.at });
    rememberOwner(res, owner);
    rememberConsent(res, signed);
    return res;
  } catch (e: any) {
    console.error("photo agreement could not be saved:", e?.message || e);
    return NextResponse.json({ error: "We couldn't save that. Please try again, or tell us how they look instead." }, { status: 500 });
  }
}
