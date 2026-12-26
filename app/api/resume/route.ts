import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { bookLineItem, isForSale, productByName, extrasFrom, priceExtras } from "@/lib/products";
import { orderToCheckoutMetadata, truncate } from "@/lib/checkout";
import { getOrderRecord, airtableFieldsToOrder } from "@/lib/airtable";
import { verifyTag } from "@/lib/auth";
import { COUPON_CENTS, couponSet, dollars } from "@/lib/peek";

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
    // The last reminder's button carries a coupon for a set of 3. It is signed with its end date, so it
    // works only for this order, only on the set, and only until that day. After that, it's a plain "finish my order".
    const until = req.nextUrl.searchParams.get("until") || "";
    const coupon = /^\d{13}$/.test(until) && Date.now() < Number(until) && (await verifyTag(`${id}.${until}`, "set-offer", req.nextUrl.searchParams.get("offer")));
    const product = coupon ? couponSet(body.product_name).set : productByName(body.product_name);
    if (!product || !isForSale(product.id)) return fallback;

    const isSubscription = product.cadence === "quarterly";
    const priceId = process.env[product.stripePriceEnvKey];
    if (isSubscription && !priceId) return fallback;
    const isDigital = product.id === "digital";

    const metadata: Record<string, string> = orderToCheckoutMetadata(body, product);
    if (Array.isArray(body.photos) && body.photos.length > 0) {
      metadata.photos = truncate(body.photos.join(" "));
    }
    if (Array.isArray(body.theme_photos) && body.theme_photos.length > 0) {
      metadata.theme_photos = truncate(body.theme_photos.join(" "));
    }
    metadata.airtable_record_id = record.id;
    metadata.resumed = "true";
    if (coupon) metadata.set_coupon = "yes";

    const stripe = getStripe();
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      coupon
        ? { quantity: 1, price_data: { currency: "usd", unit_amount: product.priceCents - COUPON_CENTS, product_data: { name: product.name, description: `Your ${dollars(COUPON_CENTS)} coupon is already taken off` } } }
        : isSubscription ? { price: priceId, quantity: 1 } : bookLineItem(product),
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
      ...(coupon ? { expires_at: Math.floor(Math.min(Date.now() + 23 * 36e5, Math.max(Number(until), Date.now() + 31 * 6e4)) / 1000) } : { allow_promotion_codes: true }), // one coupon at a time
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
