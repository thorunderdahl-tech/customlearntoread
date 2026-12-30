import { extrasFrom, hasDigitalCopy } from "@/lib/products";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { isTestOrder, listOrders, type AirtableOrder } from "@/lib/airtable";
import { readLog } from "@/lib/photoLog";
import { photosReady } from "@/lib/photoStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Morning email for the people who run the shop: every paid book that isn't in a family's hands
// yet, oldest first. It comes every day, even when nothing needs doing, so if it stops, something
// is broken. It goes to DIGEST_EMAIL (one address or several, separated by commas), or to
// OWNER_EMAIL when that isn't set.

const DAY = 24 * 60 * 60 * 1000;
const ASK_IF_ARRIVED_AFTER = 10; // days after shipping

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function rows(orders: AirtableOrder[], note?: (o: AirtableOrder) => string): string {
  if (!orders.length) return `<p style="color:#8c8478;margin:4px 0 0">None.</p>`;
  const items = orders.map((o) => {
    const f = o.fields as Record<string, any>;
    const extra = note ? note(o) : "";
    return `<li style="margin:4px 0"><a href="${esc(process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com")}/admin?order=${o.id}" style="color:#2f2a24"><strong>${esc(String(f["Child name"] || "No name"))}</strong></a> — ${esc(String(f["Product"] || ""))}${extra ? ` <span style="color:#a15b2e">${esc(extra)}</span>` : ""}</li>`;
  });
  return `<ul style="margin:6px 0 0;padding-left:20px;color:#4a443c">${items.join("")}</ul>`;
}

function section(title: string, body: string): string {
  return `<h3 style="font-size:15px;margin:20px 0 2px;color:#2f2a24">${title}</h3>${body}`;
}

async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  const auth = req.headers.get("authorization");
  const key = req.nextUrl.searchParams.get("key");
  if (auth !== `Bearer ${secret}` && key !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const resendKey = process.env.RESEND_API_KEY;
  const to = (process.env.DIGEST_EMAIL || process.env.OWNER_EMAIL || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!resendKey || !to.length) {
    return NextResponse.json({ error: "RESEND_API_KEY and DIGEST_EMAIL or OWNER_EMAIL must be set" }, { status: 500 });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
  const now = Date.now();
  const status = (o: AirtableOrder) => String(o.fields?.["Status"] || "");
  const days = (v: unknown) => Math.max(0, Math.floor((now - new Date(String(v)).getTime()) / DAY));
  const ago = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n} days`);
  const orders = (await listOrders()).filter((o) => !isTestOrder(o)).sort((a, b) => (a.createdTime < b.createdTime ? -1 : 1));

  const check = orders.filter((o) => ["Ready for review", "Needs attention"].includes(status(o)));
  const toMake = orders.filter((o) => ["Paid", "Generating", "Designing"].includes(status(o)));
  const printing = orders.filter((o) => status(o) === "Printing");
  const shipped = orders.filter((o) => status(o) === "Shipped");
  const askArrived = shipped.filter((o) => o.fields?.["Shipped on"] && days(o.fields["Shipped on"]) >= ASK_IF_ARRIVED_AFTER);
  const onTheWay = shipped.filter((o) => !askArrived.includes(o));
  const fresh = toMake.filter((o) => now - new Date(o.createdTime).getTime() < DAY);
  // Photos: our own copies go by themselves. Copies on the Mac, in ChatGPT, in Claude and in email need a person.
  const copies = orders.filter((o) => o.fields?.["Photos deleted on"] && !o.fields?.["Other copies deleted on"]);
  const askState = orders.filter((o) => /CHECK BEFORE DRAWING/.test(String(o.fields?.["Consent record"] || "")) && ["Paid", "Generating", "Designing", "Ready for review", "Needs attention"].includes(status(o)));
  const log = photosReady() ? await readLog(new Date(now).toISOString().slice(0, 10)).catch(() => null) : null;
  const waiting = orders.filter((o) => log?.waiting.includes(o.id));
  const photoAlarm = !photosReady() ? "" : !log ? "Photo deletion did not run this morning." : log.failed.length || log.problems.length ? "Photo deletion had a problem this morning. See the other email." : "";
  const needYou = new Set([...check, ...toMake, ...askArrived, ...copies, ...askState, ...waiting].map((o) => o.id)).size + (photoAlarm ? 1 : 0);

  const subject = needYou
    ? `${photoAlarm ? "Photos and books" : "Books"}: ${needYou} need${needYou === 1 ? "s" : ""} you${fresh.length ? `, ${fresh.length} new` : ""}`
    : "Books: nothing needs you today";
  const ordered = (o: AirtableOrder) => `ordered ${ago(days(o.createdTime))}${days(o.createdTime) ? " ago" : ""}${o.fields?.["Preview first"] ? ", wants to approve the character first" : ""}${hasDigitalCopy(o.fields?.["Add-ons"]) ? ", also send the digital copy" : ""}${extrasFrom(o.fields?.["Add-ons"]).coloringBook ? ", also make the coloring book" : ""}`;
  const block = (title: string, list: AirtableOrder[], note: (o: AirtableOrder) => string) =>
    list.length ? section(`${title} (${list.length})`, rows(list, note)) : "";
  const html = `<div style="font-family:Inter,system-ui,sans-serif;color:#2f2a24;max-width:600px">
<h2 style="font-size:20px;margin:0 0 4px">${needYou ? `${needYou} thing${needYou === 1 ? "" : "s"} need${needYou === 1 ? "s" : ""} you` : "Nothing needs you today"}</h2>
<p style="margin:0 0 6px"><a href="${esc(siteUrl)}/admin" style="color:#a15b2e">Open the order list</a></p>
${photoAlarm ? `<p style="background:#fde8e6;color:#8c1d18;padding:10px 12px;border-radius:8px;font-weight:700">${photoAlarm}</p>` : ""}
${block("Ask where the child lives before drawing", askState, () => "ships to Illinois or Washington")}
${block("Delete the other copies of their photos", copies, (o) => `the site's copies went ${String(o.fields?.["Photos deleted on"])}. Delete the ones on the Mac, in ChatGPT, in Claude and in email, then tap the button on the order`)}
${block("Paid 90 days ago, not marked Delivered", waiting, (o) => `${ordered(o)}. The photos are deleted at 180 days`)}
${block("Ready for you to check", check, ordered)}
${block("Paid, not finished", toMake, ordered)}
${block("Did it arrive?", askArrived, (o) => `shipped ${ago(days(o.fields?.["Shipped on"]))} ago`)}
${block("At the printer", printing, ordered)}
${block("On the way", onTheWay, (o) => (o.fields?.["Shipped on"] ? `shipped ${String(o.fields["Shipped on"])}` : "no ship date saved"))}
<p style="color:#8c8478;font-size:12px;margin-top:24px">This email comes every morning. When a book arrives, mark it &ldquo;Delivered&rdquo; in the order list. The site deletes the family's photos two weeks later, and this email reminds you about the other copies. If you see an order here that is already finished, mark it &ldquo;Delivered&rdquo; and it will drop off.</p>
</div>`;

  const { error } = await new Resend(resendKey).emails.send({
    from: process.env.FROM_EMAIL || "orders@customlearntoread.com",
    to,
    subject,
    html,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, needYou, printing: printing.length, onTheWay: onTheWay.length });
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
