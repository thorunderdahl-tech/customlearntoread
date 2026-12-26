import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { COL, UNFINISHED } from "@/lib/peek";
import { isLive, sendSamples, sendStep } from "@/lib/peekSend";
import { photoLink } from "@/lib/photos";
import { cleanPhoto, savePhoto } from "@/lib/photoStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// The finished cover, from /admin/covers. (Sign-in is checked by middleware.)
//   to=us      -> both emails, to us only. Nothing is saved.
//   to=family  -> saves the cover on the order and sends the first email.
export async function POST(req: NextRequest) {
  const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (req.headers.get("sec-fetch-site") === "cross-site") return no("Not allowed", 403);
  try {
    const form = await req.formData(), file = form.get("cover"), id = String(form.get("id") || "");
    if (!(file instanceof Blob) || !file.size) return no("Add the picture first.");
    let jpg: Buffer;
    try { jpg = await cleanPhoto(Buffer.from(await file.arrayBuffer())); } catch { return no("We couldn't open that picture. Please use a JPG or PNG."); }

    if (form.get("to") === "us") {
      const n = await sendSamples(String(form.get("child") || ""), String(form.get("product") || "Single Paperback"), jpg, Date.now());
      return NextResponse.json({ ok: true, said: `Sent both emails to us (${n} ${n === 1 ? "address" : "addresses"}). No customer got anything.` });
    }

    const order = /^rec[A-Za-z0-9]{14}$/.test(id) ? await getOrderRecord(id) : null;
    if (!order) return no("We couldn't find that order.", 404);
    if (!UNFINISHED.has(String(order.fields["Status"] || ""))) return no("They already ordered, so there's nothing to send.", 409);
    if (order.fields[COL.first]) return no("They already got this email.", 409);
    if (order.fields[COL.stop]) return no("They asked us to stop sending reminders.", 409);
    const link = photoLink(await savePhoto({ owner: "cover-peek", id: randomUUID() }, jpg));
    await updateOrderRecord(id, { [COL.cover]: link });
    const saved = await getOrderRecord(id);
    if (saved?.fields[COL.cover] !== link) return no(`Airtable has no "${COL.cover}" column, so nothing was sent.`, 500);
    await sendStep(saved!, "first", Date.now());
    return NextResponse.json({ ok: true, said: isLive() ? "Sent." : "Test copy: sent to us, not to the family." });
  } catch (e: any) {
    console.error("cover email failed:", e?.message || e);
    return no(e?.message || "That didn't work. Please try again.", 500);
  }
}
