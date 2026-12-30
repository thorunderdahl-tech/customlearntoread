import { NextRequest, NextResponse } from "next/server";
import { airtableConfigured, createOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { screenFields } from "@/lib/moderation";
import { isForSale, productById, productByName } from "@/lib/products";
import { callerIp, tooMany } from "@/lib/rateLimit";
import { isEmail, STARTED } from "@/lib/reminders";
import { findStarted, startRef } from "@/lib/startedOrder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The first screen of the order form. POST saves it when they tap Next, so we can send one reminder if they stop there.
// GET gives it back to the link in that reminder. Nothing here can hold up an order: if it fails, the form carries on.

const short = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const PRONOUNS = new Set(["he/him", "she/her", "they/them"]);

export async function POST(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (tooMany(`start:${callerIp(req.headers)}`, 20, 36e5)) return NextResponse.json({ error: "Busy" }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  const product = productById(b?.product), topics = (Array.isArray(b?.topics) ? b.topics : []).slice(0, 3).map((t: unknown) => short(t, 100));
  const child = short(b?.child_name, 40);
  if (!isEmail(b?.parent_email) || !child || !product || !isForSale(product.id)) return NextResponse.json({ error: "Missing something" }, { status: 400 });
  const typed = { child, age: short(b.child_age, 12), one: topics[0], two: topics[1], three: topics[2] };
  if (!screenFields(typed).ok) return NextResponse.json({ error: "Not saved" }, { status: 400 });
  // Draft copies of the site share the order list with the live one, so they save nothing.
  if (process.env.VERCEL_ENV === "preview" || !airtableConfigured()) return NextResponse.json({ ok: true });
  const fields = {
    Status: STARTED, Product: product.name, "Parent email": b.parent_email.trim(), "Child name": child, Age: typed.age,
    Pronouns: PRONOUNS.has(b.pronouns) ? b.pronouns : "", "Theme 1": topics[0] || "", "Theme 2": topics[1] || "", "Theme 3": topics[2] || "",
    "Came from": short(b.came_from, 60).replace(/[^a-z0-9-]/g, ""),
  };
  try {
    const row = await findStarted(b.start_ref);
    if (row) { await updateOrderRecord(row.id, fields); return NextResponse.json({ ok: true, ref: b.start_ref }); }
    const id = await createOrderRecord(fields);
    return NextResponse.json({ ok: true, ref: id ? await startRef(id) : "" });
  } catch (e: any) {
    console.error("first screen not saved:", String(e?.message || e).slice(0, 200));
    return NextResponse.json({ error: "Not saved" }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (tooMany(`start-back:${callerIp(req.headers)}`, 30, 36e5)) return NextResponse.json({}, { status: 429, headers });
  try {
    const f = (await findStarted(req.nextUrl.searchParams.get("ref")))?.fields;
    if (!f) return NextResponse.json({}, { headers });
    const get = (k: string) => String(f[k] || "");
    return NextResponse.json({
      product: productByName(get("Product"))?.id || "", parent_email: get("Parent email"), child_name: get("Child name"), child_age: get("Age"),
      pronouns: get("Pronouns"), topics: ["Theme 1", "Theme 2", "Theme 3"].map(get),
    }, { headers });
  } catch (e: any) {
    console.error("first screen not read:", String(e?.message || e).slice(0, 200));
    return NextResponse.json({}, { status: 502, headers });
  }
}
