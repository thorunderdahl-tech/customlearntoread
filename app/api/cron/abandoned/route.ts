import { NextRequest, NextResponse } from "next/server";
import { getOrderRecord, isTestOrder, listOrders, updateOrderRecord } from "@/lib/airtable";
import { COL, daytime, nextStep } from "@/lib/peek";
import { isLive, owners, sendMail, sendStep, siteUrl } from "@/lib/peekSend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Every hour. Asks us for a cover when someone leaves at the payment page, sends the plain reminder if no cover
 * was approved in a day, and sends the coupon three days after the first email. The rules are in lib/peek.ts. */
async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${secret}` && req.nextUrl.searchParams.get("key") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const now = Date.now(), done = { asked: 0, plain: 0, coupon: 0, failed: 0 };
  if (!isLive()) return NextResponse.json({ ok: true, skipped: "Only the live site runs this." });
  const orders = (await listOrders()).filter((o) => !isTestOrder(o));
  for (const o of orders) {
    const step = nextStep(o, orders, now);
    if (!step || (step !== "ask" && !daytime(now))) continue;
    try {
      if (step === "ask") {
        await updateOrderRecord(o.id, { [COL.asked]: new Date(now).toISOString() });
        // No column to remember it in: say nothing, or we'd ask every hour.
        if (!(await getOrderRecord(o.id))?.fields[COL.asked]) throw new Error(`Airtable has no "${COL.asked}" column.`);
        const child = String(o.fields["Child name"] || "A child"), link = `${siteUrl()}/admin/covers?id=${o.id}`;
        await sendMail(owners(), {
          subject: `Draw ${child}'s cover? They left at the payment page`,
          html: `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;max-width:520px"><p>Someone filled in ${esc(child)}'s order and left before paying.</p><p><a href="${esc(link)}" style="font-weight:700">Make the cover and send it</a></p><p>If nobody does this within a day of their order, they get a plain reminder with no picture.</p></div>`,
          text: `Someone filled in ${child}'s order and left before paying.\n\nMake the cover and send it: ${link}\n\nIf nobody does this within a day of their order, they get a plain reminder with no picture.`,
        });
        done.asked++;
      } else {
        await sendStep(o, step === "plain" ? "first" : "coupon", now);
        done[step]++;
      }
    } catch (e: any) {
      done.failed++;
      console.error("reminder failed for", o.id, e?.message || e);
    }
  }
  return NextResponse.json({ ok: true, scanned: orders.length, ...done });
}

export const GET = run;
export const POST = run;
