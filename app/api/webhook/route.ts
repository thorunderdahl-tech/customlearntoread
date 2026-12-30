import { buildOrderEmail, escapeHtml, sendNewOrderEmails } from "@/lib/orderNotify";
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { SHIP_WARNING, shipsToNoPhotoState } from "@/lib/photoConsent";
import { Resend } from "resend";
import type Stripe from "stripe";
import { extrasFrom } from "@/lib/products";
import { emailDrafts, emailHtml } from "@/lib/orderEmails";
import { withPrintKey } from "@/lib/printKey";
import { photosFromMetadata } from "@/lib/checkout";
import { PHOTO_BOXES } from "@/lib/photos";
import { updateOrderRecord, getOrderRecord, createOrderRecord, orderToAirtableFields, listOrders, airtableConfigured, isTestOrder } from "@/lib/airtable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !whSecret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 400 });
  }
  const stripe = getStripe();
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, whSecret);
  } catch (err: any) {
    console.error("webhook signature failed", err.message);
    return NextResponse.json({ error: `Bad signature` }, { status: 400 });
  }
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const full = (await stripe.checkout.sessions.retrieve(session.id)) as unknown as Stripe.Checkout.Session & Record<string, any>;
      const meta = (full.metadata || {}) as Record<string, string>;
      for (const k of PHOTO_BOXES) if (meta[k]) meta[k] = photosFromMetadata(meta, k);

      // Post-purchase add-on upsell (a separate transaction). Record the extras on
      // the original order and notify the owner; do NOT run the new-order flow.
      if (meta.kind === "addon") {
        const amount = full.amount_total ? `$${(full.amount_total / 100).toFixed(2)}` : "-";
        if (meta.airtable_record_id) {
          try {
            const existing = await getOrderRecord(meta.airtable_record_id);
            const prior = (existing?.fields?.["Add-ons"] as string) || "";
            const merged = [prior, meta.add_ons].filter((s) => s && s.trim()).join(", ");
            const fields: Record<string, string> = { "Add-ons": merged };
            if (extrasFrom(meta.add_ons).readAlong) fields["Parent read-along"] = "Yes"; // the book maker reads this one
            if (meta.dedication_message) fields["Dedication"] = meta.dedication_message;
            await updateOrderRecord(meta.airtable_record_id, fields);
            // The fun pack is ready the moment it's paid for, so its link goes straight out.
            const to = String(existing?.fields?.["Parent email"] || "");
            if (existing && to && process.env.RESEND_API_KEY && extrasFrom(meta.add_ons).funPack) {
              const d = emailDrafts({ ...(await withPrintKey(existing)), "Add-ons": merged }).find((x) => x.kind === "pack")!;
              const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: process.env.FROM_EMAIL || "orders@customlearntoread.com", to, subject: d.subject, html: emailHtml(d.body), text: d.body });
              if (error) console.error("fun pack email failed", error.message);
            }
          } catch (e) {
            console.error("addon: airtable update failed", e);
          }
        }
        const resendKey = process.env.RESEND_API_KEY;
        const ownerEmails = (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
        const fromEmail = process.env.FROM_EMAIL || "orders@customlearntoread.com";
        if (resendKey && ownerEmails.length) {
          try {
            const resend = new Resend(resendKey);
            await resend.emails.send({
              from: fromEmail,
              to: ownerEmails,
              subject: `Add-on purchased (${amount}) - ${meta.add_ons || "extras"}`,
              html: `<div style="font-family:Inter,system-ui,sans-serif;color:#2f2a24"><p>An add-on was purchased for order <strong>${escapeHtml(meta.airtable_record_id || "unknown")}</strong>.</p><p>Add-ons: <strong>${escapeHtml(meta.add_ons || "")}</strong> (${amount})</p>${meta.dedication_message ? `<p>Dedication: ${escapeHtml(meta.dedication_message)}</p>` : ""}</div>`,
            });
          } catch (e) {
            console.error("addon owner email failed", e);
          }
        }
        return NextResponse.json({ received: true, addon: true });
      }

      const isSub = full.mode === "subscription";
      let stripeShipping: { name?: string | null; address?: any } | null = null;
      if (full.shipping_details) {
        stripeShipping = full.shipping_details;
      } else if (full.collected_information?.shipping_details) {
        stripeShipping = full.collected_information.shipping_details;
      } else if (full.customer_details?.address) {
        stripeShipping = { name: full.customer_details.name, address: full.customer_details.address };
      }
      // The order form no longer asks for a name or address. Stripe collects both at payment.
      if (!meta.parent_name) meta.parent_name = String(full.customer_details?.name || stripeShipping?.name || "").trim();
      if (!meta.shipping_address && stripeShipping?.address) {
        const a = stripeShipping.address;
        meta.shipping_address = [stripeShipping.name, a.line1, a.line2, `${a.city || ""}, ${a.state || ""} ${a.postal_code || ""}`, a.country].filter(Boolean).join("\n");
      }
      // Card orders give the address at payment. If photos came with it and it ships to a state we don't take photos from, a person asks first.
      const shipsTo = PHOTO_BOXES.some((k) => meta[k]) ? shipsToNoPhotoState(meta.shipping_address) : "";
      if (shipsTo) {
        // Add to the full record on the order, never replace it.
        const onFile = meta.airtable_record_id ? await getOrderRecord(meta.airtable_record_id).then((r) => String(r?.fields?.["Consent record"] || ""), () => "") : "";
        const record = onFile || meta.consent_record || "";
        meta.consent_record = record.includes("CHECK BEFORE DRAWING") ? record : [record, SHIP_WARNING(shipsTo)].filter(Boolean).join("\n");
      }
      const amount = full.amount_total ? `$${(full.amount_total / 100).toFixed(2)} ${full.currency?.toUpperCase() || ""}` : "-";

      // Idempotency guard: Stripe retries webhooks (and can deliver duplicates).
      // If the Airtable row is already Paid, this event was processed — skip
      // re-sending emails. Best effort: if Airtable is unreachable, proceed.
      if (meta.airtable_record_id) {
        try {
          const existing = await getOrderRecord(meta.airtable_record_id);
          if (existing?.fields?.Status === "Paid") {
            console.log("duplicate checkout.session.completed — already Paid, skipping", full.id);
            return NextResponse.json({ received: true, duplicate: true });
          }
        } catch (e) {
          console.error("airtable idempotency check failed (continuing)", e);
        }
      }

      // Mark the Airtable order Paid (created at checkout time with full details).
      if (meta.airtable_record_id) {
        try {
          await updateOrderRecord(meta.airtable_record_id, {
            Status: "Paid",
            Amount: amount,
            "Stripe ID": full.id,
            "Shipping address": meta.shipping_address || "",
            ...(meta.parent_name ? { "Parent name": meta.parent_name } : {}),
            ...(shipsTo ? { "Consent record": meta.consent_record } : {}),
            "Emails sent": `${new Date().toISOString().slice(0, 10)}: We got your order`,
          });
        } catch (e) {
          console.error("airtable update (paid) failed", e);
        }
      }

      // Subscriptions are closed; if one ever comes through, the same two emails go out.
      await sendNewOrderEmails(meta, { orderType: isSub ? "Subscription" : "One-time order", amount, stripeId: full.id });
    }
    if (event.type === "checkout.session.expired") {
      // Customer filled the form but never paid. The full order already lives in
      // Airtable as "Pending payment" — mark it Abandoned and tell the owner so
      // they can follow up personally (highest-converting recovery at this scale).
      const session = event.data.object as Stripe.Checkout.Session;
      const meta = (session.metadata || {}) as Record<string, string>;
      if (meta.airtable_record_id) {
        try {
          const existing = await getOrderRecord(meta.airtable_record_id);
          // Only flip rows still pending — never touch one that got Paid.
          if (!existing || existing.fields?.Status === "Pending payment") {
            await updateOrderRecord(meta.airtable_record_id, { Status: "Abandoned" });
          }
        } catch (e) {
          console.error("airtable update (abandoned) failed", e);
        }
      }
      const resendKey = process.env.RESEND_API_KEY;
      const ownerEmails = (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
      const fromEmail = process.env.FROM_EMAIL || "orders@customlearntoread.com";
      const trial = isTestOrder({ fields: { "Parent name": meta.parent_name, "Child name": meta.child_name } });
      if (!trial && resendKey && ownerEmails.length && (meta.parent_email || meta.child_name)) {
        try {
          const resend = new Resend(resendKey);
          await resend.emails.send({
            from: fromEmail,
            to: ownerEmails,
            reply_to: meta.parent_email || undefined,
            subject: `Abandoned checkout - ${meta.child_name || "unknown"} (${meta.product_name || ""})`,
            html: `<div style="font-family:Inter,system-ui,sans-serif;max-width:600px"><h2 style="font-size:20px">Checkout started but not completed</h2><p>${escapeHtml(meta.parent_name || "A parent")} (${escapeHtml(meta.parent_email || "no email")}) got to Stripe checkout for <strong>${escapeHtml(meta.product_name || "a book")}</strong> for <strong>${escapeHtml(meta.child_name || "their child")}</strong> but didn't pay. Their full personalization details are saved in Airtable (status: Abandoned).</p><p>A short personal reply-to note often wins these back — their email is set as reply-to on this message.</p></div>`,
          });
        } catch (e) {
          console.error("abandoned-checkout owner email failed", e);
        }
      }
    }
    if (event.type === "invoice.paid" || event.type === "invoice.payment_succeeded") {
      const invoice = event.data.object as Stripe.Invoice & Record<string, any>;
      const subId: string | null = (typeof invoice.subscription === "string" ? invoice.subscription : null) || invoice.parent?.subscription_details?.subscription || null;
      if (invoice.billing_reason === "subscription_cycle" && subId) {
        const sub = await stripe.subscriptions.retrieve(subId);
        const meta = (sub.metadata || {}) as Record<string, string>;
        for (const k of PHOTO_BOXES) if (meta[k]) meta[k] = photosFromMetadata(meta, k);

        // Create a fresh order row for this month's book. This puts the cycle in
        // the fulfillment queue AND lets the variety engine see the child's prior
        // books (it reads past orders by parent email). Idempotent on invoice id.
        if (airtableConfigured()) {
          try {
            const dup = (await listOrders()).some((o) => (o.fields?.["Stripe ID"] as string) === invoice.id);
            if (!dup) {
              await createOrderRecord({
                ...orderToAirtableFields({ ...meta, product_name: meta.product_name || "Monthly Book Club" }),
                Status: "Paid",
                "Story status": "Cycle - not started",
                "Stripe ID": invoice.id || "",
                Amount: invoice.amount_paid ? `$${(invoice.amount_paid / 100).toFixed(2)} ${invoice.currency?.toUpperCase() || ""}` : "",
              });
            }
          } catch (e) {
            console.error("subscription cycle: airtable order create failed", e);
          }
        }

        const resendKey = process.env.RESEND_API_KEY;
        const ownerEmails = (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
        const fromEmail = process.env.FROM_EMAIL || "orders@customlearntoread.com";
        if (resendKey && ownerEmails.length) {
          const resend = new Resend(resendKey);
          await resend.emails.send({
            from: fromEmail,
            to: ownerEmails,
            reply_to: meta.parent_email || undefined,
            subject: `Monthly book cycle - ${meta.child_name || "subscriber"} (${meta.product_name || ""})`,
            html: buildOrderEmail(meta, { orderType: "Monthly cycle renewal", amount: invoice.amount_paid ? `$${(invoice.amount_paid / 100).toFixed(2)} ${invoice.currency?.toUpperCase() || ""}` : "-", stripeId: invoice.id || sub.id }),
          });
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error("webhook handler error", err);
    return NextResponse.json({ error: err?.message || "Handler error" }, { status: 500 });
  }
}
