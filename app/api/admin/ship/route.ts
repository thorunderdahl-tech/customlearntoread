import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { shippedEmail, trackingLink } from "@/lib/shipped";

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
    const child = String(order.fields?.["Child name"] || "");
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.FROM_EMAIL || "orders@customlearntoread.com",
      to: email,
      reply_to: owners[0] || undefined,
      subject: `${child || "Your"}${child ? "'s" : ""} book is on its way`,
      html: shippedEmail(child, link),
    });
    if (error) return NextResponse.json({ ok: true, emailed: false, why: `Marked shipped, but the email didn't go: ${error.message}` });
    return NextResponse.json({ ok: true, emailed: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Update failed" }, { status: 500 });
  }
}
