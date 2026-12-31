// The photo agreement: the words a parent signs before any photo leaves their phone, and the rules around it.
// No server code here, so the order form and the server use the same words. lib/consentStore.ts keeps the signed copies.
//
// Changing a single word below? Change CONSENT_VERSION too. Every signed copy keeps the words it was signed with.

export const CONSENT_VERSION = "2026-12-29";

export const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"],
  ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"],
  ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"],
  ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"],
  ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"],
  ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"],
  ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"], ["XX", "Outside the US"],
];

/** Thor, Dec 27 2026: no photos of children who live in these states, or sent from them. Those families describe their child instead. */
export const NO_PHOTO_STATES = ["IL", "WA"];
export const takesPhotos = (state: string) => STATES.some(([s]) => s === state) && !NO_PHOTO_STATES.includes(state);

/** `who` and `use` sit beside the two checkboxes, `where` and `promise` right under them. The whole agreement is one tap away
 * and is saved with every signature. `promise` has to stay true: photos do go to the AI services that help draw the book. */
export const AGREEMENT = {
  who: "I'm 18 or older, and I'm this child's parent or legal guardian. If anyone else is in the photos, they (or their parent) said yes too.",
  where: "No one in the photos lives in Illinois or Washington, and I'm not sending them from either state.",
  use: "Custom Learn to Read may collect, use and store these photos, and any face data made from them, to describe and draw my child for this book. That includes sharing them with the AI services that help draw it, for that purpose only.",
  promise: "We never sell your photos, post them or use them to train AI. Only the services that help make your book see them, and we delete our copies within 30 days after it arrives.",
  keep: "Photos are kept until two weeks after the book arrives, and our copies are deleted within 30 days after it arrives. If the order isn't finished, they're deleted about 30 days after they were sent. AI services may keep a copy for up to 30 more days, or longer if the law or a safety review requires it.",
  sign: "Typing my name is my signature on this whole agreement.",
} as const;

/** Signed on its own before photos of a pet, a toy or a place. Nobody's face, so it's short. */
export const THINGS_AGREEMENT = {
  things: "There are no people in these photos, and I took them or have permission to use them.",
  use: "Custom Learn to Read may store them and share them with the AI services that help draw this book, for that purpose only. I'm not sending them from Illinois or Washington.",
  keep: AGREEMENT.keep,
  sign: "Typing my name is my signature.",
} as const;

/** Signed before photos of someone else in the story: a grandparent, a brother, a friend. One for each person. */
export const PERSON_AGREEMENT = {
  who: "I'm 18 or older. The person in these photos is me, or a child whose parent or legal guardian I am, or an adult who gave me permission to agree to this for them. Nobody else is in the photos.",
  where: "They don't live in Illinois or Washington, and I'm not sending these photos from either state.",
  use: "Custom Learn to Read may collect, use and store these photos, and any face data made from them, to describe and draw this person for this book. That includes sharing them with the AI services that help draw it, for that purpose only.",
  promise: AGREEMENT.promise,
  keep: AGREEMENT.keep,
  sign: AGREEMENT.sign,
} as const;

export type ConsentInput = { about?: unknown; person?: unknown; kind?: unknown; things?: unknown; version?: unknown; state?: unknown; who?: unknown; use?: unknown; name?: unknown };

export const cleanSignature = (v: unknown) => (typeof v === "string" ? v.replace(/[<>{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "");

/** The name of whoever is in the photos, as it goes in the signed record. */
export const cleanAbout = (v: unknown) => cleanSignature(v).replace(/[()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

/** What is still missing, in words a parent can act on. Null means it is properly signed. */
export function consentProblem(c: ConsentInput): string | null {
  const state = typeof c.state === "string" ? c.state : "";
  if (!STATES.some(([s]) => s === state)) return "Please pick the state the child lives in.";
  if (!takesPhotos(state)) return "We don't take photos of children who live in Illinois or Washington. Tell us how they look instead.";
  if (c.who !== true || c.use !== true) return "Please check both boxes before you add a photo.";
  if (!/\p{L}{2,}.*\s+\p{L}+/u.test(cleanSignature(c.name))) return "Please type your first and last name to sign.";
  if (c.version !== CONSENT_VERSION) return "Our photo agreement was just updated. Please reload the page and sign it again.";
  return null;
}

/** The same check for photos of someone else in the story. */
export function personProblem(c: ConsentInput): string | null {
  if (!cleanAbout(c.about)) return "Please type who they are first.";
  const state = typeof c.state === "string" ? c.state : "";
  if (!STATES.some(([s]) => s === state)) return "Please pick the state they live in.";
  if (!takesPhotos(state)) return "We don't take photos of anyone who lives in Illinois or Washington. Tell us how they look instead.";
  return consentProblem(c);
}

/** The same check for photos of things they love. */
export function thingsProblem(c: ConsentInput): string | null {
  if (c.things !== true) return "Please check the box before you add a photo.";
  if (!/\p{L}{2,}.*\s+\p{L}+/u.test(cleanSignature(c.name))) return "Please type your first and last name to sign.";
  if (c.version !== CONSENT_VERSION) return "Our photo agreement was just updated. Please reload the page and sign it again.";
  return null;
}

/** "child" covers photos of the child. "things" covers pets, toys and places, with nobody in them. "person1" and "person2" each cover one
 * extra character. One never stands in for another. */
export type ConsentKind = "child" | "things" | "person1" | "person2";
export const consentKind = (v: unknown): ConsentKind => (v === "things" || v === "person1" || v === "person2" ? v : "child");
export const isPerson = (k?: ConsentKind): k is "person1" | "person2" => k === "person1" || k === "person2";
export const problemFor = (kind: ConsentKind, c: ConsentInput) => (kind === "things" ? thingsProblem(c) : isPerson(kind) ? personProblem(c) : consentProblem(c) || (cleanAbout(c.about) ? null : "Please add your child's first name first."));

/** What gives the signer the right to say yes. These are the rules in the agreements above, in a form the server can check. */
export const AUTHORITY: Record<ConsentKind, string> = {
  child: "parent or legal guardian of this child",
  person1: "this person, or this child's parent or legal guardian, or an adult who gave permission",
  person2: "this person, or this child's parent or legal guardian, or an adult who gave permission",
  things: "no people in the photos",
};
/** `person` is the random id of whoever is in the photos, and `about` their name. Agreements signed before Dec 31 2026 have no `person` or
 * `authority`, so they don't cover a new payment. */
export type SignedConsent = { kind?: ConsentKind; id: string; owner: string; at: string; version: string; name: string; childState: string; person?: string; about?: string; authority?: string; text: typeof AGREEMENT | typeof THINGS_AGREEMENT | typeof PERSON_AGREEMENT };

// ---- one agreement, one person ----
// A new id is made each time someone is added, and again if their name changes. It is never the slot number, so an agreement
// can't pass to whoever takes the slot next.

export const AGREED_DAYS = 30;
export const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
/** crypto.randomUUID is missing on older iPhones. */
export function newId(): string {
  const h = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b, i) => (i === 6 ? (b & 15) | 64 : i === 8 ? (b & 63) | 128 : b).toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
/** Capitals and extra spaces don't make it someone else. */
export const sameName = (a: unknown, b: unknown) => cleanAbout(a).normalize("NFKC").toLowerCase() === cleanAbout(b).normalize("NFKC").toLowerCase();

export type ConsentTrouble = "missing" | "someone else" | "old wording" | "expired";
/** Why this agreement doesn't cover these photos today. Null means it does. `name` is left out at upload: the photo is tied to the
 * agreement, and the agreement already names the person. */
export function consentTrouble(c: SignedConsent | null, want: { owner: string; kind: ConsentKind; person?: string; name?: string }, now = Date.now()): ConsentTrouble | null {
  if (!c || !c.authority) return "missing";
  const people = want.kind !== "things";
  if (c.owner !== want.owner || c.kind !== want.kind || c.authority !== AUTHORITY[want.kind]) return "someone else";
  if (people && (!isId(c.person) || !cleanAbout(c.about) || c.person !== want.person || (want.name !== undefined && !sameName(c.about, want.name)))) return "someone else";
  if (c.version !== CONSENT_VERSION || (people && !takesPhotos(c.childState))) return "old wording";
  const age = now - Date.parse(c.at);
  return age >= 0 && age < AGREED_DAYS * 864e5 ? null : "expired";
}

/** What goes on the order, for a person to read. The full signed copy is the file it names. */
export const consentSummary = (c: SignedConsent) => c.kind === "things"
  ? `Photo agreement (no people) signed by ${c.name} on ${c.at.slice(0, 16).replace("T", " ")} UTC, for photos of things they love. Wording ${c.version}. Signed copy: ${c.owner}/${c.id}`
  : isPerson(c.kind)
  ? `Photo agreement (${c.about}) signed by ${c.name} on ${c.at.slice(0, 16).replace("T", " ")} UTC. This person lives in ${c.childState === "XX" ? "another country" : c.childState}. Wording ${c.version}. Signed copy: ${c.owner}/${c.id}`
  : `Photo agreement${c.about ? ` (${c.about})` : ""} signed by ${c.name} on ${c.at.slice(0, 16).replace("T", " ")} UTC. Child lives in ${c.childState === "XX" ? "another country" : c.childState}. Wording ${c.version}. Signed copy: ${c.owner}/${c.id}`;

/** "Jane Doe on 2026-12-27", read back from the summary. Empty when nothing was signed. */
export const signedBy = (summary: unknown) => /^Photo agreement(?: \([^)]*\))? signed by (.+? on \d{4}-\d{2}-\d{2})/.exec(String(summary || ""))?.[1] || "";

/** A mailing address in a no-photo state isn't proof that the child lives there, but a person should ask. */
export function shipsToNoPhotoState(address: unknown): string {
  const m = /(?:,|\s)\s*(IL|WA|Illinois|Washington)\.?\s+\d{5}(?:-\d{4})?\b/i.exec(String(address || ""));
  return m ? (/^i/i.test(m[1]) ? "Illinois" : "Washington") : "";
}
export const SHIP_WARNING = (state: string) => `CHECK BEFORE DRAWING: this ships to ${state}. Ask where the child lives. If it's ${state}, delete the photos and use a description.`;
