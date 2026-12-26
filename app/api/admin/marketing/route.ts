import { NextRequest, NextResponse } from "next/server";
import { STATUSES, cardPath, updatePlan } from "@/lib/marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Saves a yes, a skip or a change on the marketing page. Login is checked in middleware.ts.
export async function PATCH(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string" && /^rec[A-Za-z0-9]{14}$/.test(x)).slice(0, 60) : [];
  if (!ids.length) return NextResponse.json({ error: "Nothing to save." }, { status: 400 });
  if (b.status !== undefined && !STATUSES.includes(b.status)) return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  if (b.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return NextResponse.json({ error: "That date doesn't look right." }, { status: 400 });
  const text = (v: unknown, n: number) => (v === undefined ? undefined : String(v).slice(0, n));
  const headline = text(b.headline, 90);
  try {
    await updatePlan(ids, { status: b.status, words: text(b.words, 6000), headline, date: b.date });
    return NextResponse.json({ ok: true, image: headline ? await cardPath(headline, String(b.picture || "maya")) : undefined });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Couldn't save." }, { status: 502 });
  }
}

/** Makes the picture link for an ad, once a sport and a place are picked. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  return NextResponse.json({ image: await cardPath((q.get("h") || "").slice(0, 90), q.get("p") || "maya") });
}
