// Central product catalog. Edit prices/copy here; Stripe Price IDs live in env.
/** The production time we promise for printed books. Every page and email reads this. */
export const SHIPS_WITHIN = "four weeks";
export const SHIPPING_NOTE = `Each book is made to order. Most books arrive about ${SHIPS_WITHIN} after you order. Timing can vary with printing and the mail.`;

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
      "32 pages: a 28-page story, a word list and five stars to color",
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
      "All three at the same reading level",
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
export type AddOnId = "digital_copy" | "read_along" | "extra_character" | "rush" | "coloring_book" | "go_fish" | "fun_pack";

/** $5, $14.99. Never $14.990000002. */
export const money = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

/** Three extras start at an introductory price, and go to the regular price by themselves the day after `INTRO_ENDS`.
 * We say "intro price", never "was $4.99" or "on sale", because none has ever sold at the higher price. The higher price
 * has to really happen (16 CFR 233.1 and 233.5), so move the date later only if you mean it, and don't keep moving it. */
const INTRO_ENDS = "2027-03-31", INTRO_ENDS_WORDS = "March 31, 2027";
const INTRO = { coloring_book: [1499, 1999], go_fish: [99, 499], fun_pack: [99, 499] } as const;
export function introPrice(id: keyof typeof INTRO, now = new Date()) {
  const [intro, regular] = INTRO[id];
  const on = now.toLocaleDateString("en-CA", { timeZone: "America/Chicago" }) <= INTRO_ENDS;
  return { cents: on ? intro : regular, note: on ? `Intro price through ${INTRO_ENDS_WORDS}. Then ${money(regular)}.` : "" };
}

export type AddOn = {
  id: AddOnId;
  name: string;
  blurb: string;
  priceCents: number;
  priceLabel: string;
  /** "Intro price through ...", while it lasts. */
  readonly note?: string;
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
    id: "read_along",
    name: "Grown-up read-aloud line",
    blurb: "A second, smaller line on each page for you to read aloud. It never changes the words your child reads.",
    priceCents: 1200,
    priceLabel: "+$12",
  },
  {
    id: "coloring_book",
    name: "Matching coloring book",
    blurb: "24 big pages to color, trace and solve, all about your child and what they love. Mazes, matching, sight words and more, at their reading level. Printed and mailed to you.",
    get priceCents() { return introPrice("coloring_book").cents; },
    get priceLabel() { return `+${money(introPrice("coloring_book").cents)}`; },
    get note() { return introPrice("coloring_book").note; },
    physicalOnly: true,
  },
  {
    id: "go_fish",
    name: "Go Fish cards",
    blurb: "A deck to print at home, made from the words in their book. We email it when the book ships.",
    get priceCents() { return introPrice("go_fish").cents; },
    get priceLabel() { return `+${money(introPrice("go_fish").cents)}`; },
    get note() { return introPrice("go_fish").note; },
    physicalOnly: true,
  },
  {
    id: "fun_pack",
    name: "Printable fun pack",
    blurb: "A reading certificate, four bookmarks and a reading path to color, with their name and favorite things. Plus a card to give now. Print it today.",
    get priceCents() { return introPrice("fun_pack").cents; },
    get priceLabel() { return `+${money(introPrice("fun_pack").cents)}`; },
    get note() { return introPrice("fun_pack").note; },
    physicalOnly: true,
  },
  {
    id: "rush",
    name: "Rush production",
    blurb: "Jump to the front of the line. Your book is designed first.",
    priceCents: 1500,
    priceLabel: "+$15",
  },
];

/** Extras offered on the order form, before payment. The names mark them on an order. */
export const READ_ALONG = ADDONS.find((a) => a.id === "read_along")!;
export const EXTRA_CHARACTER = ADDONS.find((a) => a.id === "extra_character")!;
export const MAX_EXTRA_PEOPLE = 2; // your child, plus a second and a third character
export const DIGITAL_COPY = ADDONS.find((a) => a.id === "digital_copy")!;

export const COLORING_BOOK = ADDONS.find((a) => a.id === "coloring_book")!;
export const GO_FISH = ADDONS.find((a) => a.id === "go_fish")!;
export const FUN_PACK = ADDONS.find((a) => a.id === "fun_pack")!;

export type Extras = { digitalCopy?: boolean; readAlong?: boolean; people?: number; coloringBook?: boolean; goFish?: boolean; funPack?: boolean };
/** Turns the ticked extras into what the family pays, what Stripe charges and what the order says. One place, so they agree. */
export function priceExtras(x: Extras) {
  const people = Math.max(0, Math.min(MAX_EXTRA_PEOPLE, Math.floor(Number(x.people) || 0)));
  const rows = [
    ...(x.digitalCopy ? [{ name: DIGITAL_COPY.name, cents: DIGITAL_COPY.priceCents, quantity: 1 }] : []),
    ...(x.readAlong ? [{ name: READ_ALONG.name, cents: READ_ALONG.priceCents, quantity: 1 }] : []),
    ...[x.coloringBook && COLORING_BOOK, x.goFish && GO_FISH, x.funPack && FUN_PACK].flatMap((a) => (a ? [{ name: a.name, cents: a.priceCents, quantity: 1 }] : [])),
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
  return { digitalCopy: t.includes(DIGITAL_COPY.name), readAlong: t.includes(READ_ALONG.name), coloringBook: t.includes(COLORING_BOOK.name), goFish: t.includes(GO_FISH.name), funPack: t.includes(FUN_PACK.name), people: m ? Number(m[1] || 1) : 0 };
}
export const hasDigitalCopy = (addOns: unknown): boolean => String(addOns || "").includes(DIGITAL_COPY.name);

export const addOnById = (id: string): AddOn | undefined =>
  ADDONS.find((a) => a.id === id);

/** Add-ons available for a given product (lowest price first, filters out physical-only on digital,
 * and hides all add-ons for the subscription). */
export function addOnsFor(product: Product): AddOn[] {
  if (product.cadence !== "one_time") return [];
  const isDigital = product.id === "digital";
  return ADDONS.filter((a) => !(a.physicalOnly && isDigital)).sort((a, b) => a.priceCents - b.priceCents);
}

/** What a customer can buy today. */
export const FOR_SALE: Product[] = PRODUCTS.filter((p) => (CLUB_OPEN || p.cadence === "one_time") && p.id !== "digital");

export const isForSale = (id: unknown): boolean => FOR_SALE.some((p) => p.id === id);

/** What Stripe charges for a one-time book. It comes from the price shown on the site, so the
 * two can't drift apart. The club still needs its own recurring price in Stripe. */
export function bookLineItem(p: Product) {
  return { quantity: 1, price_data: { currency: "usd", unit_amount: p.priceCents, product_data: { name: p.name } } };
}
