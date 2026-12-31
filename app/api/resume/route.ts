import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { bookLineItem, isForSale, productByName, extrasFrom, priceExtras } from "@/lib/products";
import { orderToCheckoutMetadata, photoMetadata } from "@/lib/checkout";
import { PHOTO_BOXES } from "@/lib/photos";
import { getOrderRecord, airtableFieldsToOrder } from "@/lib/airtable";
import { verifyTag } from "@/lib/auth";
import { orderStillCovered } from "@/lib/consentStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Statuses that mean "this checkout never completed" — both are resumable.
// "Abandoned" is set by the webhook when the Stripe session expires (~24h).
const RESUMABLE_STATUSES = new Set(["Pending payment", "Abandoned", "Recovery sent"]);

// One-click "finish your order" link from the abandoned-order recovery email.
// Rebuilds a fresh Stripe Checkout session from the order we already stored in
// Airtable, reusing the same record id so the webhook flips THIS row to Paid.
export async function GET(req: NextRequest) {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.headers.get("origin") ||
    "http://localhost:3000";
  const fallback = NextResponse.redirect(`${siteUrl}/order`);

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return fallback;
    // The resume link is signed in the recovery email (signTag over the order id).
    // Reject unsigned/forged links so the endpoint can't be used to enumerate
    // records or mint checkout sessions for arbitrary orders.
    const sig = req.nextUrl.searchParams.get("s") || "";
    if (!(await verifyTag(id, "resume", sig))) return fallback;

    const record = await getOrderRecord(id);
    if (!record) return fallback;

    // Already paid (or being fulfilled) — send them to a friendly thank-you.
    const status = (record.fields["Status"] as string) || "";
    if (status && !RESUMABLE_STATUSES.has(status)) {
      return NextResponse.redirect(`${siteUrl}/order/success`);
    }

    const body = airtableFieldsToOrder(record.fields);
    const product = productByName(body.product_name);
    if (!product || !isForSale(product.id)) return fallback;

    // This opens a new payment, so its photos get the same check as the order form. It may be another browser, so the check
    // uses the browser saved with the order. If anything changed or ran out, nobody pays until they've signed again.
    const covered = await orderStillCovered(record.id, { child: body.child_name, details: body.special_details, photos: body.photos, themes: body.theme_photos, characters: body.character_photos })
      .catch((e: any) => { console.error("resume: photo agreements could not be checked:", e?.message || e); return false; });
    if (!covered) return NextResponse.redirect(`${siteUrl}/order?photos=again`);

    const isSubscription = product.cadence === "quarterly";
    const priceId = process.env[product.stripePriceEnvKey];
    if (isSubscription && !priceId) return fallback;
    const isDigital = product.id === "digital";

    const metadata: Record<string, string> = orderToCheckoutMetadata(body, product);
    for (const k of PHOTO_BOXES) Object.assign(metadata, photoMetadata(body[k], k));
    metadata.airtable_record_id = record.id;
    metadata.resumed = "true";

    const stripe = getStripe();
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      isSubscription ? { price: priceId, quantity: 1 } : bookLineItem(product),
    ];
    if (!isSubscription && !isDigital) {
      const extras = priceExtras(extrasFrom(record.fields["Add-ons"]));
      lineItems.push(...extras.lineItems);
      if (extras.label) metadata.add_ons = extras.label;
    }

    const session = await stripe.checkout.sessions.create({
      mode: isSubscription ? "subscription" : "payment",
      line_items: lineItems,
      customer_email: body.parent_email || undefined,
      success_url: `${siteUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/order/cancel`,
      allow_promotion_codes: true,
      metadata,
      ...(isDigital
        ? {}
        : { shipping_address_collection: { allowed_countries: ["US"] } }),
      ...(isSubscription
        ? { subscription_data: { metadata } }
        : { payment_intent_data: { metadata } }),
    });

    return NextResponse.redirect(session.url || `${siteUrl}/order`);
  } catch (err) {
    console.error("resume checkout error", err);
    return fallback;
  }
}
