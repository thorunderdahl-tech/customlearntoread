import { checkAlbums, linkConsent, saveOrderNote, type Album } from "@/lib/consentStore";
import { consentSummary, isPerson, SHIP_WARNING, shipsToNoPhotoState, type ConsentKind } from "@/lib/photoConsent";
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { bookLineItem, isForSale, productById, MAX_EXTRA_PEOPLE, priceExtras } from "@/lib/products";
import { enteredCode, isFreeCode } from "@/lib/freeCode";
import { photoMetadata } from "@/lib/checkout";
import { MAX_CHILD_PHOTOS, MAX_PERSON_PHOTOS, MAX_THEME_PHOTOS, parsePhotoRef, photoLink } from "@/lib/photos";
import { findStarted } from "@/lib/startedOrder";
import { ownerFrom } from "@/lib/photoStore";
import {
  createOrderRecord,
  updateOrderRecord,
  orderToAirtableFields,
  airtableConfigured,
} from "@/lib/airtable";
import { screenFields } from "@/lib/moderation";
import { sendNewOrderEmails } from "@/lib/orderNotify";

export const runtime = "nodejs";

function truncate(v: unknown, max = 480): string {
  const s = typeof v === "string" ? v : v == null ? "" : String(v);
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/** Saves the order. If they came through the first screen, that row becomes the order, so one family is one row. */
async function saveOrder(startRef: unknown, fields: Record<string, unknown>): Promise<string | null> {
  const started = await findStarted(startRef).catch(() => null);
  if (!started) return createOrderRecord(fields);
  await updateOrderRecord(started.id, fields);
  return started.id;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const product = productById(body.product);
    if (!product) {
      return NextResponse.json({ error: "Unknown product" }, { status: 400 });
    }

    if (!isForSale(product.id)) {
      return NextResponse.json({ error: `The ${product.name} isn't available right now. Please pick one of the books listed.` }, { status: 400 });
    }

    const priceId = process.env[product.stripePriceEnvKey];
    if (product.cadence !== "one_time" && !priceId) {
      return NextResponse.json({ error: `Missing Stripe Price ID for ${product.id}. Set ${product.stripePriceEnvKey} in your environment.` }, { status: 500 });
    }

    if (!body.parent_email || !body.child_name) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }
    if (
      typeof body.parent_email !== "string" ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.parent_email.trim())
    ) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 },
      );
    }
    body.parent_email = body.parent_email.trim();

    // Terms and privacy must be accepted server-side, not just in the browser: a crafted request
    // could skip the checkbox. Photos need their own signed agreement on top of this, checked below.
    if (body.consent !== true) {
      return NextResponse.json(
        { error: "Please check the box that says you agree to our Terms and Privacy Policy." },
        { status: 400 },
      );
    }

    // Only photos this same browser sent us, at most 5 of the child and 3 of things they love. The link is rebuilt here, never copied from
    // the request. If one doesn't belong, say so: dropping it quietly would lose a photo they think we have.
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.headers.get("origin") ||
      "http://localhost:3000";
    const owner = ownerFrom(req);
    const sent = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []).map((u) => parsePhotoRef(u));
    const refs = { photos: sent(body.photos, MAX_CHILD_PHOTOS), themes: sent(body.theme_photos, MAX_THEME_PHOTOS) };
    // A second and third character: at least a name each, at most two. Each has its own photos and its own signed agreement.
    const people = (Array.isArray(body.extra_people) ? body.extra_people : [])
      .map((p: any) => ({ name: String(p?.name || "").trim().slice(0, 60), look: String(p?.look || "").trim().slice(0, 160), kind: (p?.slot === 2 ? "person2" : "person1") as ConsentKind, person: String(p?.id || ""), agreement: p?.agreement as unknown, refs: sent(p?.photos, MAX_PERSON_PHOTOS) }))
      .filter((p: { name: string }) => p.name).slice(0, MAX_EXTRA_PEOPLE) as { name: string; look: string; kind: ConsentKind; person: string; agreement: unknown; refs: ReturnType<typeof sent> }[];
    if ([...refs.photos, ...refs.themes, ...people.flatMap((p) => p.refs)].some((r) => !r || r.owner !== owner)) {
      return NextResponse.json({ error: "We lost track of a photo. Please go back, remove your photos and add them again." }, { status: 400 });
    }
    // Every photo has to trace to an agreement this browser signed, for the person named on this order, in today's words.
    // Photos of the child, of things, and of each extra character are signed for separately. See lib/consentStore.ts.
    const albums: Album[] = [
      { kind: "child", person: String(body.child_id || ""), name: String(body.child_name), agreement: body.child_agreement, photos: refs.photos },
      { kind: "things", agreement: body.things_agreement, photos: refs.themes },
      ...people.map((p) => ({ kind: p.kind, person: p.person, name: p.name, agreement: p.agreement, photos: p.refs })),
    ];
    let checked;
    try { checked = await checkAlbums(owner, albums); } catch (e: any) {
      console.error("photo agreements could not be checked:", e?.message || e);
      return NextResponse.json({ error: "We couldn't check your photo agreement just now. Please try again in a minute." }, { status: 503 });
    }
    if (checked.trouble) {
      const { kind, name } = checked.album, why = { missing: "", expired: "It's been 30 days since you signed. ", "old wording": "Our photo agreement was updated. ", "someone else": "", "wrong photo": "" }[checked.trouble];
      // `sign` tells the form whose photos to take off, so they can sign and add them again.
      return NextResponse.json({ sign: kind, error: `${why}Before you pay, please sign ${why ? "again " : ""}for the photos of ${kind === "things" ? "things they love" : name}, and add them again. Or leave them off${kind === "things" ? "" : " and tell us how they look"}.` }, { status: 409 });
    }
    const signed = checked.signed;
    if (signed.length) {
      const shipsTo = shipsToNoPhotoState(body.shipping_address);
      body.consent_record = [...signed.map(consentSummary), shipsTo && SHIP_WARNING(shipsTo)].filter(Boolean).join("\n");
    } else delete body.consent_record;
    const link = (orderId: string | null) => orderId && signed.length
      ? Promise.all([saveOrderNote(orderId, owner!, String(body.child_name), storyLines, albums).catch((e) => console.error("what was checked could not be saved with the order, so its finish-later link will ask for a new agreement:", e?.message || e)), ...signed.map((c) => linkConsent(c, { orderId, email: body.parent_email, child: String(body.child_name).slice(0, 80), photos: (c.kind === "things" ? refs.themes : isPerson(c.kind) ? people.find((p) => p.kind === c.kind)?.refs || [] : refs.photos).length })
          .catch((e) => console.error("photo agreement could not be tied to the order (it is still saved):", e?.message || e)))])
      : undefined;
    const links = (list: ReturnType<typeof sent>) => list.map((r) => photoLink(r!, siteUrl));
    const photos = links(refs.photos);
    const themePhotos = links(refs.themes);
    // One list, in order. The details say which numbers are whose.
    const characterPhotos = people.flatMap((p) => links(p.refs));
    const whose = (i: number) => {
      const from = people.slice(0, i).reduce((n, p) => n + p.refs.length, 0) + 1, n = people[i].refs.length;
      return n ? `. Character photo${n > 1 ? `s ${from} and ${from + 1}` : ` ${from}`}` : "";
    };
    const storyLines = people.map((p, i) => `Also in the story: ${p.name}${p.look ? ` (${p.look})` : ""}${whose(i)}`.replace(/\s+/g, " "));

    // Content moderation: nothing offensive can reach a printed, permanent book.
    // Screen every free-text field the customer can type (and the gift message).
    const screen = screenFields({
      parent_name: body.parent_name,
      child_name: body.child_name,
      look_notes: body.look_notes,
      photo_note: body.photo_note,
      clothing: body.clothing,
      hair: body.hair,
      eyes: body.eyes,
      skin_tone: body.skin_tone,
      glasses: body.glasses,
      special_details: body.special_details,
      lesson: body.lesson,
      other_notes: body.other_notes,
      gift_message: body.gift_message,
      extra_people: people.map((p) => `${p.name} ${p.look}`).join(" "),
      theme_1: body.theme_1,
      theme_2: body.theme_2,
      theme_3: body.theme_3,
    });
    if (!screen.ok) {
      return NextResponse.json(
        { error: "Sorry — one of your entries contains language we can't print in a children's book. Please edit it and try again." },
        { status: 400 },
      );
    }

    const stripe = getStripe();

    const isSubscription = product.cadence !== "one_time";
    const isDigital = product.id === "digital";

    // Subscription line items: the recurring price plus, for plans that set it,
    // a one-time surcharge added to the FIRST invoice only. This makes the first
    // shipment full price ($89) and the discounted rate ($69) apply from the
    // second season on — a one-and-done subscriber never gets the discount.
    const lineItems: any[] = [isSubscription ? { price: priceId, quantity: 1 } : bookLineItem(product)];
    if (isSubscription && product.firstInvoiceSurchargeCents) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: { name: "First season — full-price setup" },
          unit_amount: product.firstInvoiceSurchargeCents,
        },
        quantity: 1,
      });
    }

    // Extras are decided here from what was ticked, never from text or prices the browser sends.
    const oneTime = !isSubscription && !isDigital;
    const digitalCopy = body.digital_copy === true && oneTime;
    const extras = priceExtras(oneTime ? { digitalCopy, readAlong: !!body.parent_read_along, people: people.length, coloringBook: body.coloring_book === true, goFish: body.go_fish === true, funPack: body.fun_pack === true } : {});
    body.add_ons = extras.label;
    lineItems.push(...extras.lineItems);
    // Who they are goes first in the details, so it is never the part that gets cut off.
    body.special_details = [...storyLines, body.special_details].filter(Boolean).join("\n");


    // ---- Friends & family / tester bypass ----------------------------------
    // A matching code (env FRIENDS_CODE; no code works until it is set) skips Stripe
    // entirely: the order files straight to Airtable as Paid, flows through the
    // normal admin + pipeline path, and the buyer lands on the regular success
    // page. Checked server-side only; the order is labeled in the Add-ons
    // column so it can never be mistaken for revenue. The same two emails go out
    // as for a paid order, so a trial order shows exactly what a family gets.
    if (enteredCode(body.friends_code)) {
      if (!isFreeCode(body.friends_code)) {
        return NextResponse.json(
          { error: "That friends & family code isn't valid — double-check it, or clear the field to pay by card." },
          { status: 400 },
        );
      }
      // Single one-time books only — never the subscription/club (a free code
      // must not mint a recurring plan or a multi-book set).
      if (isSubscription) {
        return NextResponse.json(
          { error: "The friends & family code works on single-book orders only — pick a one-time book format, or clear the code to subscribe." },
          { status: 400 },
        );
      }
      if (!String(body.shipping_address || "").trim()) {
        return NextResponse.json({ error: "Please add the mailing address." }, { status: 400 });
      }
      if (!airtableConfigured()) {
        return NextResponse.json({ error: "Friends & family orders aren't available right now — please try again later." }, { status: 503 });
      }
      const recordId = await saveOrder(body.start_ref, {
        ...orderToAirtableFields({
          ...body,
          product_name: product.name,
          photos,
          theme_photos: themePhotos,
          character_photos: characterPhotos,
          add_ons: [body.add_ons, "FRIENDS & FAMILY — no payment (code)"].filter(Boolean).join(" | "),
        }),
        Status: "Paid",
        Amount: "$0.00 (free code)",
        "Emails sent": `${new Date().toISOString().slice(0, 10)}: We got your order`,
      });
      await link(recordId);
      const text = (v: unknown) => (Array.isArray(v) ? v.join(" ") : v === true ? "Yes" : v == null || v === false ? "" : String(v));
      await sendNewOrderEmails(
        { ...Object.fromEntries(Object.entries(body).map(([k, v]) => [k, text(v)])), product_name: product.name, airtable_record_id: recordId || "", photos: photos.join(" "), theme_photos: themePhotos.join(" "), character_photos: characterPhotos.join(" ") },
        { orderType: "Free code", amount: "$0.00", stripeId: "" },
      );
      return NextResponse.json({
        url: `${siteUrl}/order/success?ff=1${body.parent_read_along ? "&rla=1" : ""}&pid=${encodeURIComponent(product.id)}${recordId ? `&oid=${recordId}` : ""}`,
      });
    }

    const metadata: Record<string, string> = {
      product_id: product.id,
      product_name: product.name,
      parent_name: truncate(body.parent_name),
      parent_email: truncate(body.parent_email),
      child_name: truncate(body.child_name),
      child_age: truncate(body.child_age),
      reading_level: truncate(body.reading_level),
      pronouns: truncate(body.pronouns),
      hair: truncate(body.hair),
      eyes: truncate(body.eyes),
      skin_tone: truncate(body.skin_tone),
      glasses: truncate(body.glasses),
      clothing: truncate(body.clothing),
      look_notes: truncate(body.look_notes),
      theme_1: truncate(body.theme_1),
      theme_2: truncate(body.theme_2),
      theme_3: truncate(body.theme_3),
      special_details: truncate(body.special_details),
      lesson: truncate(body.lesson),
      came_from: truncate(body.came_from).replace(/[^a-z0-9-]/g, "").slice(0, 60),
      gift_message: truncate(body.gift_message),
      shipping_address: truncate(body.shipping_address),
      other_notes: truncate(body.other_notes),
    };
    if (body.consent_record) metadata.consent_record = truncate(body.consent_record);
    Object.assign(metadata, photoMetadata(photos), photoMetadata(themePhotos, "theme_photos"), photoMetadata(characterPhotos, "character_photos"));
    if (body.photo_note) {
      metadata.photo_note = truncate(body.photo_note);
    }
    if (extras.label) metadata.add_ons = extras.label;
    if (body.preview_first) {
      metadata.preview_first = "Yes";
    }
    // Carried as its own field too: the book maker reads it. The charge is in the extras above.
    if (body.parent_read_along) {
      metadata.parent_read_along = "Yes";
    }

    // Save the FULL, untruncated order to Airtable before payment so nothing
    // is ever lost (Stripe metadata caps each value at 500 chars). We stash the
    // returned record id in metadata so the webhook can flip its status to Paid.
    if (airtableConfigured()) {
      try {
        const recordId = await saveOrder(body.start_ref, {
          ...orderToAirtableFields({
            ...body,
            product_name: product.name,
            photos,
            theme_photos: themePhotos,
            character_photos: characterPhotos,
          }),
          Status: "Pending payment",
        });
        if (recordId) metadata.airtable_record_id = recordId;
        await link(recordId);
      } catch (e) {
        // Don't block checkout if Airtable is down — the order email is the backup.
        console.error("airtable create failed (continuing to checkout)", e);
      }
    }

    const session = await stripe.checkout.sessions.create({
      mode: isSubscription ? "subscription" : "payment",
      line_items: lineItems,
      customer_email: body.parent_email,
      success_url: `${siteUrl}/order/success?session_id={CHECKOUT_SESSION_ID}${body.parent_read_along ? "&rla=1" : ""}${digitalCopy ? "&dc=1" : ""}&pid=${encodeURIComponent(product.id)}${metadata.airtable_record_id ? `&oid=${metadata.airtable_record_id}` : ""}`,
      cancel_url: `${siteUrl}/order/cancel`,
      allow_promotion_codes: true,
      metadata,
      ...(isDigital
        ? {}
        : {
            shipping_address_collection: {
              allowed_countries: ["US"],
            },
          }),
      ...(isSubscription
        ? { subscription_data: { metadata } }
        : { payment_intent_data: { metadata } }),
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    // Log only the message — the full error can echo request params (PII).
    console.error("checkout error:", err?.message || err);
    return NextResponse.json(
      { error: err?.message || "Checkout failed" },
      { status: 500 },
    );
  }
}
