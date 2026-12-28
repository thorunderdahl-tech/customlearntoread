import { photosFromMetadata } from "@/lib/checkout";
import { NextRequest, NextResponse } from "next/server";
import { del, list } from "@vercel/blob";
import { Resend } from "resend";
import { listOrders, updateOrderRecord, type AirtableOrder } from "@/lib/airtable";
import { isPublicPhotoPath, photoKey, PHOTO_PREFIX, photoVerdicts, type StoredPhoto, type Verdict } from "@/lib/photos";
import { deletePhotos, photosReady, storedPhotos } from "@/lib/photoStore";
import { saveLog, type PhotoLog } from "@/lib/photoLog";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Once a day: delete customer photos that are due, and nothing else. The rule is in lib/photos.ts.
// Then look again to be sure they are gone, write down what happened, and email us the same day if anything went wrong.

const links = (v: unknown) => String(v || "").split(/\s+/).filter(Boolean);

/** Photos saved before private storage, until they're moved (see /api/admin/photos). */
async function publicPhotos(): Promise<StoredPhoto[]> {
  const out: StoredPhoto[] = [];
  for (const prefix of [PHOTO_PREFIX, "refs/"]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      out.push(...page.blobs.filter((b) => isPublicPhotoPath(b.pathname)).map((b) => ({ key: b.url, savedAt: new Date(b.uploadedAt).getTime() })));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  return out;
}

/** Every paid checkout since `since`: the orders and photos it names. Throws if Stripe can't be asked. */
async function paidInStripe(since: number): Promise<{ orders: Set<string>; photos: Set<string> }> {
  const orders = new Set<string>(), photos = new Set<string>();
  let n = 0;
  for await (const s of getStripe().checkout.sessions.list({ created: { gte: Math.floor(since / 1000) }, status: "complete", limit: 100 })) {
    if (++n > 3000) throw new Error("too many payments to check in one go");
    if (s.payment_status === "unpaid") continue;
    if (s.metadata?.airtable_record_id) orders.add(s.metadata.airtable_record_id);
    for (const u of [...links(photosFromMetadata(s.metadata || {})), ...links(photosFromMetadata(s.metadata || {}, "theme_photos"))]) photos.add(photoKey(u));
  }
  return { orders, photos };
}

async function tell(log: PhotoLog): Promise<void> {
  const to = (process.env.DIGEST_EMAIL || process.env.OWNER_EMAIL || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!process.env.RESEND_API_KEY || !to.length) return console.error("tidy: problems, and no email is set up to report them", log.problems);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
  const rows = [
    ...log.failed.map((f) => `A photo that is due did not delete.${f.orders.map((o) => ` <a href="${site}/admin?order=${encodeURIComponent(o)}">Open the order</a>.`).join("")}`),
    ...log.held.map((h) => `A photo with no paid order is due, but we kept it: ${esc(h.reason)}`),
    ...log.problems.map(esc),
  ];
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.FROM_EMAIL || "orders@customlearntoread.com", to, subject: `Photo deletion needs a look (${rows.length})`,
    html: `<div style="font-family:Inter,system-ui,sans-serif;color:#2f2a24;max-width:600px"><h2 style="font-size:20px">Photo deletion needs a look</h2><ul>${rows.map((r) => `<li style="margin:6px 0">${r}</li>`).join("")}</ul><p>It tries again every morning. If the same photo shows up tomorrow, delete it by hand in Vercel, under Storage, and write down when.</p></div>`,
  });
  if (error) console.error("tidy: the problem email failed", error.message);
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${secret}` && req.nextUrl.searchParams.get("key") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const now = Date.now();
  const log: PhotoLog = { at: new Date(now).toISOString(), deleted: [], failed: [], held: [], waiting: [], problems: [] };
  let stored = 0, stillPublic = 0, due: Verdict[] = [];
  try {
    const orders = await listOrders();
    // No orders means we couldn't read them, not that nobody ordered. Delete nothing.
    if (!orders.length) throw new Error("No orders could be read, so nothing was deleted.");
    const facts = orders.map((o) => ({
      id: o.id,
      status: String(o.fields?.["Status"] || ""),
      deliveredOn: o.fields?.["Delivered on"] ? String(o.fields["Delivered on"]) : undefined,
      createdTime: o.createdTime,
      photos: [...links(o.fields?.["Reference photos"]), ...links(o.fields?.["Theme photos"])],
    }));
    const priv = photosReady() ? await storedPhotos() : [];
    const pub = await publicPhotos();
    stored = priv.length + pub.length; stillPublic = pub.length;
    const verdicts = photoVerdicts([...priv, ...pub], facts, now);
    log.waiting = [...new Set(verdicts.filter((v) => v.do === "warn").flatMap((v) => v.orders))];
    due = verdicts.filter((v) => v.do === "delete");

    // A lost payment notice can make a real order look unpaid. Ask Stripe before treating it as unfinished.
    const unfinished = due.filter((v) => v.why === "unfinished");
    if (unfinished.length) {
      let paid: Awaited<ReturnType<typeof paidInStripe>> | null = null;
      try { paid = await paidInStripe(Math.min(...unfinished.map((v) => v.photo.savedAt)) - 864e5); } catch (e: any) { console.error("tidy: Stripe check failed", e?.message || e); }
      const hold = unfinished.filter((v) => !paid || paid.photos.has(photoKey(v.photo.key)) || v.orders.some((o) => paid!.orders.has(o)));
      log.held = hold.map((v) => ({ photo: photoKey(v.photo.key), orders: v.orders, reason: paid ? "Stripe shows a payment for it. Fix the order's status." : "Stripe couldn't be checked today." }));
      due = due.filter((v) => !hold.includes(v));
    }

    if (!dry && due.length) {
      const isPublic = new Set(pub.map((p) => p.key));
      // One at a time, so one that won't go doesn't keep the others.
      for (const v of due) {
        try {
          if (isPublic.has(v.photo.key)) await del(v.photo.key); else await deletePhotos([v.photo.key]);
        } catch (e: any) { console.error("tidy: a photo did not delete:", e?.message || e); }
      }
      // Don't take the delete's word for it. Look again.
      const left = new Set([...(photosReady() ? await storedPhotos() : []), ...(await publicPhotos())].map((p) => p.key));
      for (const v of due) (left.has(v.photo.key) ? log.failed : log.deleted).push({ photo: photoKey(v.photo.key), why: v.why!, orders: v.orders });
      const gone = new Set(log.deleted.map((d) => d.photo));
      for (const o of orders.filter((o: AirtableOrder) => [...links(o.fields?.["Reference photos"]), ...links(o.fields?.["Theme photos"])].some((u) => gone.has(photoKey(u))))) {
        try {
          const keep = (v: unknown) => links(v).filter((u) => !gone.has(photoKey(u))).join("\n");
          await updateOrderRecord(o.id, { "Reference photos": keep(o.fields?.["Reference photos"]), "Theme photos": keep(o.fields?.["Theme photos"]), "Photos deleted on": log.at.slice(0, 10) });
        } catch (e: any) {
          log.problems.push(`Photos were deleted, but order ${o.id} couldn't be updated to say so.`);
          console.error("tidy: could not note the deletion on", o.id, e?.message || e);
        }
      }
    }
  } catch (e: any) {
    log.problems.push(String(e?.message || e).slice(0, 200));
  }
  if (!dry) {
    try { await saveLog(log); } catch (e: any) { log.problems.push("The deletion record couldn't be saved."); console.error("tidy: log failed", e?.message || e); }
    if (log.failed.length || log.held.length || log.problems.length) await tell(log).catch((e) => console.error("tidy: the problem email failed", e?.message || e));
  }
  const bad = log.failed.length || log.problems.length;
  return NextResponse.json({ ok: !bad, dry, stored, stillPublic, due: due.length, deleted: log.deleted.length, failed: log.failed.length, held: log.held.length, waiting: log.waiting.length, problems: log.problems }, { status: bad ? 500 : 200 });
}
