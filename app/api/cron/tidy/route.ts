import { NextRequest, NextResponse } from "next/server";
import { del, list } from "@vercel/blob";
import { listOrders, updateOrderRecord } from "@/lib/airtable";
import { isPublicPhotoPath, photoKey, PHOTO_PREFIX, photosDue } from "@/lib/photos";
import { deletePhotos, photosReady, storedPhotos } from "@/lib/photoStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Once a day: delete customer photos that are due, and nothing else. See lib/photos.ts for the rule.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${secret}` && req.nextUrl.searchParams.get("key") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const orders = await listOrders();
  // No orders means we couldn't read them, not that nobody ordered. Delete nothing.
  if (!orders.length) return NextResponse.json({ error: "No orders could be read, so nothing was deleted." }, { status: 503 });

  const links = (v: unknown) => String(v || "").split(/\s+/).filter(Boolean);
  const facts = orders.map((o) => ({
    id: o.id,
    status: String(o.fields?.["Status"] || ""),
    deliveredOn: o.fields?.["Delivered on"] ? String(o.fields["Delivered on"]) : undefined,
    createdTime: o.createdTime,
    child: o.fields?.["Reference photos"],
    theme: o.fields?.["Theme photos"],
    photos: [...links(o.fields?.["Reference photos"]), ...links(o.fields?.["Theme photos"])],
  }));
  // One photo can be shared across the books in a set, so every book that uses it must have arrived.
  const priv = photosReady() ? await storedPhotos() : [];
  // Photos from before private storage, until they're moved (see /api/admin/photos).
  const stored: string[] = [];
  for (const prefix of [PHOTO_PREFIX, "refs/"]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      stored.push(...page.blobs.filter((b) => isPublicPhotoPath(b.pathname)).map((b) => b.url));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  const now = Date.now();
  const duePrivate = photosDue(priv, facts, now), duePublic = photosDue(stored, facts, now);
  const due = [...duePrivate, ...duePublic];

  if (!dry && due.length) {
    await deletePhotos(duePrivate);
    if (duePublic.length) await del(duePublic);
    const gone = new Set(due);
    for (const o of facts.filter((f) => f.photos.some((p) => gone.has(photoKey(p))))) {
      try {
        const left = (v: unknown) => links(v).filter((u) => !gone.has(photoKey(u))).join("\n");
        await updateOrderRecord(o.id, { "Reference photos": left(o.child), "Theme photos": left(o.theme), "Photos deleted on": new Date().toISOString().slice(0, 10) });
      } catch (e: any) {
        console.error("tidy: could not note the deletion on", o.id, e?.message || e);
      }
    }
  }
  return NextResponse.json({ ok: true, dry, stored: priv.length + stored.length, stillPublic: stored.length, deleted: dry ? 0 : due.length, due: due.length });
}
