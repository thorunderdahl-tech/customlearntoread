import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { trackingLink } from "@/lib/shipped";
import { withPrintKey } from "@/lib/printKey";
import { emailDrafts, emailHtml } from "@/lib/orderEmails";

export const runtime = "nodejs";

// Marks an order shipped and tells the customer. The email goes out once per order.
export async function POST(req: NextRequest) {
  try {
    const { id, tracking } = await req.json().catch(() => ({}));
    if (!id) return NextResponse.json({ error: "Missing order id" }, { status: 400 });
    const link = trackingLink(tracking);
    if (tracking && !link) return NextResponse.json({ error: "The tracking link should start with https://" }, { status: 400 });
    const order = await getOrderRecord(id);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const today = new Date().toISOString().slice(0, 10);
    const already = String(order.fields?.["Shipped on"] || "");
    await updateOrderRecord(id, { Status: "Shipped", "Shipped on": already || today, ...(link ? { "Tracking link": link } : {}) });

    const email = String(order.fields?.["Parent email"] || "").trim();
    if (already) return NextResponse.json({ ok: true, emailed: false, why: "The customer was already told." });
    if (!email || !process.env.RESEND_API_KEY) return NextResponse.json({ ok: true, emailed: false, why: "There is no email address on this order." });
    const owners = (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
    const mail = emailDrafts({ ...(await withPrintKey(order)), "Tracking link": link || order.fields?.["Tracking link"] || "" }).find((d) => d.kind === "shipped")!;
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.FROM_EMAIL || "orders@customlearntoread.com",
      to: email,
      reply_to: owners.length ? owners : undefined,
      subject: mail.subject,
      html: emailHtml(mail.body),
      text: mail.body,
    });
    if (error) return NextResponse.json({ ok: true, emailed: false, why: `Marked shipped, but the email didn't go: ${error.message}` });
    const log = [String(order.fields?.["Emails sent"] || ""), `${today}: It shipped`].filter(Boolean).join("\n");
    await updateOrderRecord(id, { "Emails sent": log }).catch(() => {});
    return NextResponse.json({ ok: true, emailed: true, log });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Update failed" }, { status: 500 });
  }
}
