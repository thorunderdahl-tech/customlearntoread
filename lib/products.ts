// Central product catalog. Edit prices/copy here; Stripe Price IDs live in env.
/** The production time we promise for printed books. Every page and email reads this. */
export const SHIPS_WITHIN = "three weeks";
export const SHIPPING_NOTE = `Each book is made to order. Please allow up to ${SHIPS_WITHIN} for production before your order ships. Timing may vary with printing schedules, and delivery time is additional.`;

export type ProductId =
  | "digital"
  | "paperback_single"
  | "hardcover_single"
  | "paperback_set"
  | "hardcover_set"
  | "subscription_quarterly";

export type Product = {
  id: ProductId;
  name: string;
  blurb: string;
  priceCents: number;
  priceLabel: string;
  perBookLabel?: string;
  cadence: "one_time" | "quarterly";
  /** One-time surcharge added to the FIRST invoice only (in cents). Used so the
   * first quarterly shipment is full price and the discount applies from Q2 on —
   * one-and-done subscribers never get the subscribe-and-save discount. */
  firstInvoiceSurchargeCents?: number;
  stripePriceEnvKey: string;
  popular?: boolean;
  bestValue?: boolean;
  bookCount?: number;
  includes?: string[];
  gift?: string;
};

/** The Reading Club has no Stripe price set up, so nobody could finish checking out. It stays
 * hidden until it does. Set STRIPE_PRICE_SUBSCRIPTION_QUARTERLY first, then turn this on. */
export const CLUB_OPEN = false;

export const PRODUCTS: Product[] = [
  // Not sold on its own since Dec 24 2026 (kept so older orders still resolve). Families can add a
  // digital copy to a printed book: see ADDONS.
  {
    id: "digital",
    name: "Digital Book",
    blurb: "Flip-the-page digital book plus a printable PDF. Fastest delivery.",
    priceCents: 1900,
    priceLabel: "$19",
    cadence: "one_time",
    stripePriceEnvKey: "STRIPE_PRICE_DIGITAL",
    bookCount: 1,
    includes: [
      "32 pages: a 26-page story, then practice pages",
      "Fully personalized story & art",
      "Written at your child's reading level",
      "Private link — pages turn like a real book",
      "Printable PDF, emailed within 5 business days",
    ],
  },
  {
    id: "paperback_single",
    name: "Single Paperback",
    blurb: "One custom printed book made just for your early reader.",
    priceCents: 4900,
    priceLabel: "$49",
    cadence: "one_time",
    stripePriceEnvKey: "STRIPE_PRICE_PAPERBACK_SINGLE",
    bookCount: 1,
    includes: [
      "One fully personalized paperback",
      "32 pages, full color, on thick matte paper",
      "Free US shipping",
    ],
  },
  {
    id: "hardcover_single",
    name: "Single Hardcover",
    blurb: "One personalized hardcover — a keepsake to hold on to.",
    priceCents: 6900,
    priceLabel: "$69",
    cadence: "one_time",
    stripePriceEnvKey: "STRIPE_PRICE_HARDCOVER_SINGLE",
    bookCount: 1,
    gift: "A keepsake single — gift-ready, with a free gift message inside",
    includes: [
      "One fully personalized hardcover",
      "32 pages, full color, in a hard cover",
      "Gift-ready — free gift message inside",
      "Free US shipping",
    ],
  },
  {
    id: "paperback_set",
    name: "Paperback Set of 3",
    blurb: "Three personalized stories starring your child, with familiar characters and themes.",
    priceCents: 11900,
    priceLabel: "$119",
    perBookLabel: "$39.67 per book",
    cadence: "one_time",
    stripePriceEnvKey: "STRIPE_PRICE_PAPERBACK_SET",
    bestValue: true,
    bookCount: 3,
    includes: [
      "3 fully personalized paperbacks",
      "The same hero and familiar themes across all three",
      "32 pages, full color, on thick matte paper",
      "Free US shipping",
    ],
  },
  {
    id: "hardcover_set",
    name: "Hardcover Set of 3",
    blurb: "A polished keepsake gift version for families and grandparents.",
    priceCents: 15900,
    priceLabel: "$159",
    perBookLabel: "$53 per book",
    cadence: "one_time",
    stripePriceEnvKey: "STRIPE_PRICE_HARDCOVER_SET",
    bookCount: 3,
    gift: "The keepsake gift — perfect for grandparents & birthdays",
    includes: [
      "3 fully personalized hardcovers",
      "32 pages, full color, in a hard cover",
      "Gift-ready — free gift message inside",
      "Free US shipping",
    ],
  },
  {
    id: "subscription_quarterly",
    name: "Quarterly Reading Club",
    blurb:
      "Three new personalized paperbacks every season, always matched to where your reader actually is. Cancel any time.",
    // Recurring price is $69/quarter; the first shipment is billed at $89 (same
    // as the one-time set) via firstInvoiceSurchargeCents, so subscribers only
    // get the ~22% saving once they continue past the first season.
    priceCents: 6900,
    priceLabel: "$69/season",
    perBookLabel: "$23 per book after your first set",
    cadence: "quarterly",
    stripePriceEnvKey: "STRIPE_PRICE_SUBSCRIPTION_QUARTERLY",
    firstInvoiceSurchargeCents: 2000,
    bookCount: 3,
    gift: "Give a year of reading — a season-by-season gift for grandparents",
    includes: [
      "3 personalized paperbacks each season (4 sets a year)",
      "We check your child's reading level before every set — the books grow with them",
      "Fresh topics each season — new favorite things, new adventures",
      "First season $89, then $69 every season · cancel any time",
      "Free US shipping",
    ],
  },
];

export const productById = (id: string): Product | undefined =>
  PRODUCTS.find((p) => p.id === id);

export const productByName = (name: string): Product | undefined =>
  PRODUCTS.find((p) => p.name === name);

// ── Checkout add-ons (order bumps) ───────────────────────────────────────────
// Optional extras offered on the final order step. Priced inline at checkout via
// Stripe `price_data`, so no extra Stripe Price IDs are needed. All add-ons are
// one-time charges and only appear for one-time orders (not the monthly club).
export type AddOnId = "digital_copy" | "read_along" | "extra_character" | "practice_cards" | "rush";

export type AddOn = {
  id: AddOnId;
  name: string;
  blurb: string;
  priceCents: number;
  priceLabel: string;
  /** Hide for the digital PDF (nothing to wrap / ship). */
  physicalOnly?: boolean;
  /** Show a free-text field when selected (e.g. the dedication message). */
  requiresText?: boolean;
  textPlaceholder?: string;
  /** Teaser only — shown but not selectable/purchasable yet. */
  comingSoon?: boolean;
};

export const ADDONS: AddOn[] = [
  {
    id: "digital_copy",
    name: "Digital copy",
    blurb: "A flip-the-page copy of every book in your order, plus a printable PDF. We email it when your book is finished.",
    priceCents: 800,
    priceLabel: "+$8",
    physicalOnly: true, // only meaningful when they've already bought a printed book
  },
  {
    id: "extra_character",
    name: "Another person in the story",
    blurb: "A grandparent, brother, sister or friend, drawn to look like them. They're in every book you order. After you pay, reply to your order email with their name and how they look.",
    priceCents: 1500,
    priceLabel: "+$15",
  },
  {
    id: "practice_cards",
    name: "Reading practice pack",
    blurb: "Cut-out flashcards and a matching game built from your book's own words — extra decoding practice at home.",
    priceCents: 0,
    priceLabel: "Coming soon",
    comingSoon: true,
  },
  {
    id: "rush",
    name: "Rush production",
    blurb: "Jump to the front of the queue — your book is designed first.",
    priceCents: 1500,
    priceLabel: "+$15",
  },
];

/** Extras offered on the order form, before payment. The names mark them on an order. */
export const READ_ALONG = { id: "read_along" as const, name: "Grown-up read-aloud line", priceCents: 1200 };
export const EXTRA_CHARACTER = ADDONS.find((a) => a.id === "extra_character")!;
export const MAX_EXTRA_PEOPLE = 2; // your child, plus a second and a third character
export const DIGITAL_COPY = ADDONS.find((a) => a.id === "digital_copy")!;

export type Extras = { digitalCopy?: boolean; readAlong?: boolean; people?: number };
/** Turns the ticked extras into what the family pays, what Stripe charges and what the order says. One place, so they agree. */
export function priceExtras(x: Extras) {
  const people = Math.max(0, Math.min(MAX_EXTRA_PEOPLE, Math.floor(Number(x.people) || 0)));
  const rows = [
    ...(x.digitalCopy ? [{ name: DIGITAL_COPY.name, cents: DIGITAL_COPY.priceCents, quantity: 1 }] : []),
    ...(x.readAlong ? [{ name: READ_ALONG.name, cents: READ_ALONG.priceCents, quantity: 1 }] : []),
    ...(people ? [{ name: EXTRA_CHARACTER.name, cents: EXTRA_CHARACTER.priceCents, quantity: people }] : []),
  ];
  return {
    rows,
    cents: rows.reduce((t, r) => t + r.cents * r.quantity, 0),
    label: rows.map((r) => (r.quantity > 1 ? `${r.name} x${r.quantity}` : r.name)).join(", "),
    lineItems: rows.map((r) => ({ quantity: r.quantity, price_data: { currency: "usd", unit_amount: r.cents, product_data: { name: r.name } } })),
  };
}
/** Reads the extras back from the "Add-ons" words saved on an order. */
export function extrasFrom(addOns: unknown): Extras {
  const t = String(addOns || "");
  const m = t.match(new RegExp(`${EXTRA_CHARACTER.name}(?: x(\\d))?`));
  return { digitalCopy: t.includes(DIGITAL_COPY.name), readAlong: t.includes(READ_ALONG.name), people: m ? Number(m[1] || 1) : 0 };
}
export const hasDigitalCopy = (addOns: unknown): boolean => String(addOns || "").includes(DIGITAL_COPY.name);

export const addOnById = (id: string): AddOn | undefined =>
  ADDONS.find((a) => a.id === id);

/** Add-ons available for a given product (filters out physical-only on digital,
 * and hides all add-ons for the subscription). */
export function addOnsFor(product: Product): AddOn[] {
  if (product.cadence !== "one_time") return [];
  const isDigital = product.id === "digital";
  return ADDONS.filter((a) => !(a.physicalOnly && isDigital));
}

/** What a customer can buy today. */
export const FOR_SALE: Product[] = PRODUCTS.filter((p) => (CLUB_OPEN || p.cadence === "one_time") && p.id !== "digital");

export const isForSale = (id: unknown): boolean => FOR_SALE.some((p) => p.id === id);

/** What Stripe charges for a one-time book. It comes from the price shown on the site, so the
 * two can't drift apart. The club still needs its own recurring price in Stripe. */
export function bookLineItem(p: Product) {
  return { quantity: 1, price_data: { currency: "usd", unit_amount: p.priceCents, product_data: { name: p.name } } };
}
