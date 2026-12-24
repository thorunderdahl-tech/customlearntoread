import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { emailHtml, unfinished } from "@/lib/orderEmails";

export const runtime = "nodejs";

// Sends one email to the family on an order, exactly as the person at the order page left it.
// The address always comes from the order, never from the page. (Sign-in is enforced by middleware.)
export async function POST(req: NextRequest) {
  try {
    const { id, subject, body, label } = await req.json().catch(() => ({}));
    const s = String(subject || "").trim().slice(0, 200);
    const b = String(body || "").trim().slice(0, 8000);
    if (!id || !s || !b) return NextResponse.json({ error: "Add a subject and a message first." }, { status: 400 });
    const gap = unfinished(`${s}\n${b}`);
    if (gap) return NextResponse.json({ error: `Fill in ${gap} first.` }, { status: 400 });
    const order = await getOrderRecord(id);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const to = String(order.fields?.["Parent email"] || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return NextResponse.json({ error: "There is no email address on this order." }, { status: 400 });
    if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "Email isn't set up on the site." }, { status: 503 });
    const owners = (process.env.OWNER_EMAIL || "").split(",").map((x) => x.trim()).filter(Boolean);
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.FROM_EMAIL || "orders@customlearntoread.com",
      to,
      reply_to: owners.length ? owners : undefined,
      subject: s,
      html: emailHtml(b),
      text: b,
    });
    if (error) return NextResponse.json({ error: `It didn't send: ${error.message}` }, { status: 502 });
    const line = `${new Date().toISOString().slice(0, 10)}: ${String(label || s).slice(0, 80)}`;
    const log = [String(order.fields?.["Emails sent"] || ""), line].filter(Boolean).join("\n");
    await updateOrderRecord(id, { "Emails sent": log }).catch(() => {});
    return NextResponse.json({ ok: true, to, log });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "It didn't send." }, { status: 500 });
  }
}
