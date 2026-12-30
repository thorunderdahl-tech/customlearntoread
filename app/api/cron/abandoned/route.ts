import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { deleteStartedRecord, isTestOrder, listOrders, updateOrderRecord } from "@/lib/airtable";
import { signTag } from "@/lib/auth";
import { CLEARED, mayRemind, reminderFooter, staleStart, STARTED, startedEmail } from "@/lib/reminders";
import { startRef } from "@/lib/startedOrder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Once each morning. One reminder, at most, to a family that started an order and stopped (who gets one is in lib/reminders.ts).
// Then it clears out first screens nobody came back to.

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function recoveryEmail(opts: {
  childName: string;
  productName: string;
  resumeUrl: string;
  promoCode: string;
  discountLabel: string;
  footer: string;
}) {
  const child = escapeHtml(opts.childName) || "your reader";
  return `<div style="font-family:Inter,system-ui,sans-serif;color:#2f2a24;max-width:560px">
<h2 style="font-size:22px;margin:0 0 8px">You're one step away from ${child}'s book</h2>
<p style="color:#665d52">You started a custom <strong>${escapeHtml(opts.productName)}</strong> but didn't finish checkout. We saved every detail you entered — no need to redo the form.</p>
<p style="color:#665d52">As a little nudge, here's <strong>${escapeHtml(opts.discountLabel)} off</strong> with code <strong>${escapeHtml(opts.promoCode)}</strong> at checkout.</p>
<p style="margin:22px 0">
<a href="${escapeHtml(opts.resumeUrl)}" style="display:inline-block;background:#2f2a24;color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:999px">Finish my order &rarr;</a>
</p>
<p style="color:#665d52;font-size:13px">The code is applied on the secure Stripe checkout page. Questions? Just reply — we read every email.</p>
<p style="color:#665d52;font-size:13px;margin-top:24px">CustomLearnToRead</p>
</div>${opts.footer}`;
}

async function run(req: NextRequest) {
  // Auth: Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`. We also
  // accept ?key= for manual runs. If CRON_SECRET is unset, refuse (fail closed).
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }
  const auth = req.headers.get("authorization");
  const key = req.nextUrl.searchParams.get("key");
  if (auth !== `Bearer ${secret}` && key !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return NextResponse.json({ error: "RESEND_API_KEY not configured" }, { status: 500 });
  }
  const fromEmail = process.env.FROM_EMAIL || "orders@customlearntoread.com";
  const ownerEmail = process.env.OWNER_EMAIL;
  const promoCode = process.env.RECOVERY_PROMO_CODE || "COMEBACK10";
  const discountLabel = process.env.RECOVERY_DISCOUNT_LABEL || "10%";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
  const resend = new Resend(resendKey);

  // US law asks for a mailing address in an email like this one. Set MAILING_ADDRESS in Vercel. Until then, the reminder for people who
  // left after the first screen doesn't go out.
  const address = (process.env.MAILING_ADDRESS || "").trim();
  const now = Date.now(), dry = req.nextUrl.searchParams.get("dry") === "1";
  const done = { sent: 0, failed: 0, noAddress: 0, cleared: 0 };
  const orders = (await listOrders()).filter((o) => !isTestOrder(o));

  for (const o of orders) {
    if (!mayRemind(o, orders, now)) continue;
    const f = o.fields, started = f["Status"] === STARTED;
    if (started && !address) { done.noAddress++; continue; }
    if (dry) { done.sent++; continue; }
    try {
      const stop = `${siteUrl}/api/no-reminders?id=${encodeURIComponent(o.id)}&s=${await signTag(o.id, "no-reminders")}`;
      // Written down first, so a hiccup can only mean no email, never two.
      await updateOrderRecord(o.id, { "Recovery sent": new Date().toISOString() });
      // Signed so the resume link can't be used to enumerate order ids / spin up
      // checkout sessions for arbitrary records (see app/api/resume/route.ts).
      const mail = started
        ? startedEmail({ child: String(f["Child name"] || ""), several: /set of 3/i.test(String(f["Product"] || "")), link: `${siteUrl}/order?back=${encodeURIComponent(await startRef(o.id))}`, stop, address })
        : {
            subject: `Finish ${(f["Child name"] as string) || "your child"}'s custom book, ${discountLabel} off inside`,
            html: recoveryEmail({
              childName: (f["Child name"] as string) || "",
              productName: (f["Product"] as string) || "your custom book",
              resumeUrl: `${siteUrl}/api/resume?id=${encodeURIComponent(o.id)}&s=${await signTag(o.id, "resume")}`,
              promoCode,
              discountLabel,
              footer: reminderFooter(stop, address),
            }),
          };
      const { error } = await resend.emails.send({ from: fromEmail, to: String(f["Parent email"]).trim(), reply_to: (ownerEmail || "").split(",")[0].trim() || undefined, headers: { "List-Unsubscribe": `<${stop}>` }, ...mail });
      if (error) throw new Error(error.message);
      done.sent++;
    } catch (e: any) {
      done.failed++;
      console.error("reminder failed for", o.id, e?.message || e);
    }
  }

  for (const o of orders) {
    const what = staleStart(o, now);
    if (!what) continue;
    try {
      if (!dry) await (what === "delete" ? deleteStartedRecord(o) : updateOrderRecord(o.id, CLEARED));
      done.cleared++;
    } catch (e: any) { console.error("old first screen not cleared", o.id, e?.message || e); }
  }
  return NextResponse.json({ ok: true, dry, scanned: orders.length, ...done });
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
