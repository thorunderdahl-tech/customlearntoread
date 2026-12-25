import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { del, list } from "@vercel/blob";
import { listOrders, updateOrderRecord, type AirtableOrder } from "@/lib/airtable";
import { isPublicPhoto, isPublicPhotoPath, photoLink, PHOTO_PREFIX, type PhotoRef } from "@/lib/photos";
import { cleanPhoto, photosReady, readPhoto, savePhoto } from "@/lib/photoStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Moves photos saved before private storage out of public view. (Auth enforced by middleware.)
//   GET                       -> how many are still public. Counts only.
//   POST {step:"move"}        -> copy each one to private storage, check the copy, then point its orders at the copy
//   POST {step:"delete"}      -> delete the old public files in Vercel that have a checked private copy
// Each step can be run again safely. Photos at Cloudinary are copied too, but we hold no key to delete them there.

const FIELDS = ["Reference photos", "Theme photos"];
const links = (v: unknown) => String(v || "").split(/\s+/).filter(Boolean);

/** The same old link always gets the same private name, so a second run never makes a second copy. */
function movedRef(url: string): PhotoRef {
  const h = createHash("sha256").update(url).digest("hex");
  return { owner: "moved", id: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}` };
}

async function publicFiles(): Promise<string[]> {
  const out: string[] = [];
  for (const prefix of [PHOTO_PREFIX, "refs/"]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      out.push(...page.blobs.filter((b) => isPublicPhotoPath(b.pathname)).map((b) => b.url));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  return out;
}

const inOrders = (orders: AirtableOrder[]) => [...new Set(orders.flatMap((o) => FIELDS.flatMap((f) => links(o.fields?.[f]))).filter(isPublicPhoto))];

async function counts() {
  const [orders, files] = await Promise.all([listOrders(), publicFiles()]);
  const linked = inOrders(orders);
  return { ready: photosReady(), linked: linked.length, atCloudinary: linked.filter((u) => u.includes("//res.cloudinary.com/")).length, publicFiles: files.length };
}

async function move() {
  const [orders, files] = await Promise.all([listOrders(), publicFiles()]);
  // No orders means we couldn't read them. Moving files without fixing their links would lose track of them.
  if (!orders.length) throw new Error("No orders could be read, so nothing was moved.");
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
  const stopAt = Date.now() + 45_000;
  const done = new Map<string, string>();
  let failed = 0, left = 0;
  for (const url of new Set([...inOrders(orders), ...files])) {
    if (Date.now() > stopAt) { left++; continue; }
    const ref = movedRef(url);
    try {
      if (!(await readPhoto(ref))) {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`original answered ${res.status}`);
        const jpg = await cleanPhoto(Buffer.from(await res.arrayBuffer()), 4000);
        await savePhoto(ref, jpg, true);
        if (!(await readPhoto(ref))?.equals(jpg)) throw new Error("the copy didn't match");
      }
      done.set(url, photoLink(ref, site));
    } catch (e: any) {
      failed++;
      console.error("photo move failed:", e?.message || e); // never the link: it still opens the photo
    }
  }
  let ordersUpdated = 0;
  for (const o of orders) {
    const fields: Record<string, string> = {};
    for (const f of FIELDS) {
      const now = links(o.fields?.[f]);
      if (now.some((u) => done.has(u))) fields[f] = now.map((u) => done.get(u) || u).join("\n");
    }
    if (Object.keys(fields).length) { await updateOrderRecord(o.id, fields); ordersUpdated++; }
  }
  return { moved: done.size, failed, left, ordersUpdated };
}

async function deletePublic() {
  const [orders, files] = await Promise.all([listOrders(), publicFiles()]);
  if (!orders.length) throw new Error("No orders could be read, so nothing was deleted.");
  const used = new Set(inOrders(orders));
  const gone: string[] = [];
  for (const url of files) if (!used.has(url) && (await readPhoto(movedRef(url)))) gone.push(url);
  if (gone.length) await del(gone);
  return { deleted: gone.length, kept: files.length - gone.length };
}

export async function GET() {
  try {
    return NextResponse.json(await counts());
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Couldn't count the photos" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { step } = await req.json().catch(() => ({}));
  if (step !== "move" && step !== "delete") return NextResponse.json({ error: "Unknown step" }, { status: 400 });
  if (!photosReady()) return NextResponse.json({ error: "Private photo storage isn't connected yet." }, { status: 503 });
  try {
    const result = step === "move" ? await move() : await deletePublic();
    return NextResponse.json({ ok: true, ...result, now: await counts() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "That didn't work" }, { status: 500 });
  }
}
