"use client";

import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { COLORING_BOOK, DIGITAL_COPY, EXTRA_CHARACTER, FOR_SALE, FUN_PACK, GO_FISH, money, MAX_EXTRA_PEOPLE, READ_ALONG, SHIPS_WITHIN, priceExtras, productById, type ProductId } from "@/lib/products";
import { track } from "@vercel/analytics";
import NameCover from "../NameCover";
import { cleanName, coverFor } from "@/lib/covers";
import { cameFrom } from "@/lib/cameFrom";
import { LESSONS, lessonText } from "@/lib/lessons";
import type { Look } from "@/lib/photoLook";
import { MAX_CHILD_PHOTOS, MAX_PERSON_PHOTOS, MAX_THEME_PHOTOS, parsePhotoRef } from "@/lib/photos";
import { CONSENT_VERSION, isId, newId, problemFor, takesPhotos, type ConsentKind } from "@/lib/photoConsent";
import { detach, nobodyYet, restore, settle, type InPhotos } from "@/lib/photoPeople";
import { IDEAS, splitLoves, topicNudge } from "@/lib/orderIdeas";
import PhotoAgreement, { PhotoStart, signPersonProblem, signProblem, signThingsProblem, ThingsAgreement } from "./PhotoAgreement";

type LookKey = "hair" | "eyes" | "skin_tone" | "glasses" | "clothing" | "photo_note";
const LOOK_KEYS: LookKey[] = ["hair", "eyes", "skin_tone", "glasses", "clothing", "photo_note"];

/** Someone else in the story. `slot` keeps their photos and signed agreement theirs, even if the other one is removed. */
type Person = InPhotos & { slot: 1 | 2; name: string; look: string };
/** Whose photos: the child's, things they love, or an extra character's. Each has its own signed agreement. */
type Album = "photos" | "theme_photos" | "person1" | "person2";
const KIND: Record<Album, ConsentKind> = { photos: "child", theme_photos: "things", person1: "person1", person2: "person2" };
const slotOf = (a: Album) => (a === "person1" ? 1 : a === "person2" ? 2 : 0);

/** The child's photos, who signed for them and for whom, come from InPhotos. `agreed` holds the wording version our server saved, and
 * `signed` which signed copy. */
type FormState = InPhotos & {
  product: ProductId;
  /** The book they came in for. Someone who came for three doesn't get asked if they'd rather have one. */
  start: ProductId;
  /** Their saved first screen, so it becomes this order instead of a second row. */
  start_ref: string;
  parent_name: string;
  parent_email: string;
  child_name: string;
  child_age: string;
  reading_level: string;
  parent_read_along: boolean;
  pronouns: string;
  hair: string;
  eyes: string;
  skin_tone: string;
  glasses: string;
  clothing: string;
  look_notes: string;
  photo_note: string;
  preview_first: boolean;
  digital_copy: boolean;
  /** A second and third character, each paid for. */
  extra_people: Person[];
  /** Words we filled in from the photo. A box is only refilled while it still holds these. */
  from_photo: Partial<Record<LookKey, string>>;
  theme_photos: string[];
  /** One thing per book: the first is used for a single book, all three for a set. */
  topics: string[];
  special_details: string;
  lesson: string;
  lesson_note: string;
  shipping_street: string;
  shipping_street2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_zip: string;
  other_notes: string;
  gift_message: string;
  coloring_book: boolean;
  go_fish: boolean;
  fun_pack: boolean;
  friends_code: string;
  consent: boolean;
  /** How they want us to draw their child. Empty until they pick. */
  draw: "" | "photos" | "words";
  /** The short agreement for photos of things: nobody in them, and theirs to use. */
  things_ok: boolean;
  things_name: string;
  things_agreed: string;
  things_signed: string;
  things_came_off: number;
  favorite_color: string;
};

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC",
];

// Level options carry a sample sentence so both the dropdown AND the helper are
// concrete, not abstract. The "Level N — " prefix is load-bearing: resolveLevel()
// matches on it and the order summary splits on " — ", so keep it.
// Canonical level names (Tiny/Beginner/Growing/Confident) match lib/leveling.ts
// and the /reading-approach page. Keep the friendly descriptor after them so all
// three customer surfaces share one vocabulary. The order summary splits on " — "
// (so part[0] stays "Level N"); don't remove that separator.
// Level 3 still says Maya because it is the exact choice saved with every order. Parents see the "line" in LEVEL_PICKS instead.
const LEVEL_STRINGS = [
  "",
  "Level 1 — Tiny Reader · brand-new reader · “Pip is big.”",
  "Level 2 — Beginner Reader · very early reader · “Up with the sand!”",
  "Level 3 — Growing Reader · “Maya gave the puck a soft tap.”",
  "Level 4 — Confident Reader · “June used it to make a batch of tiny pancakes.”",
];
const NOT_SURE_LEVEL = "Not sure — we'll match their age";
const LEVEL_PICKS = [
  { value: LEVEL_STRINGS[1], label: "Level 1: just starting to read", line: "Pip is big." },
  { value: LEVEL_STRINGS[2], label: "Level 2: reads a few easy words", line: "Up with the sand!" },
  { value: LEVEL_STRINGS[3], label: "Level 3: reads short sentences", line: "Charlotte gave the puck a soft tap." },
  { value: LEVEL_STRINGS[4], label: "Level 4: reads easy books alone", line: "June used it to make a batch of tiny pancakes." },
  { value: NOT_SURE_LEVEL, label: "I'm not sure. Match their age", line: "" },
];

const initial: FormState = {
  product: "paperback_single",
  start: "paperback_single",
  start_ref: "",
  parent_name: "",
  parent_email: "",
  child_name: "",
  child_age: "",
  reading_level: "",
  parent_read_along: false,
  pronouns: "",
  hair: "",
  eyes: "",
  skin_tone: "",
  glasses: "",
  clothing: "",
  look_notes: "",
  photo_note: "",
  preview_first: false,
  digital_copy: false,
  extra_people: [],
  from_photo: {},
  theme_photos: [],
  topics: ["", "", ""],
  special_details: "",
  lesson: "",
  lesson_note: "",
  shipping_street: "",
  shipping_street2: "",
  shipping_city: "",
  shipping_state: "",
  shipping_zip: "",
  other_notes: "",
  gift_message: "",
  coloring_book: false,
  go_fish: false,
  fun_pack: false,
  friends_code: "",
  consent: false,
  draw: "",
  things_ok: false,
  things_name: "",
  things_agreed: "",
  things_signed: "",
  things_came_off: 0,
  favorite_color: "",
  // The child's id is made in the browser, when the form opens.
  photo_id: "", photo_for: "", photo_state: "", photo_who: false, photo_use: false, photo_name: "", agreed: "", signed: "", photos: [], came_off: 0,
};

// Draft persistence: a customer who reaches Stripe checkout and cancels (or
// closes the tab) keeps everything they typed. Cleared on the success page
// (which uses the same literal key in ClearDraft.tsx).
const DRAFT_KEY = "clr_order_draft_v2";
const MAX_PHOTO_BYTES = 30 * 1024 * 1024; // shrunk on the phone before it is sent

const HAIR = [["Blond", "Light brown", "Dark brown", "Black", "Red"], ["Short", "Long"], ["Straight", "Curly", "Coily", "Braids"]];
const LOOKS: { key: "hair" | "eyes" | "skin_tone"; ask: string; picks: string[]; swatches?: string[] }[] = [
  { key: "hair", ask: "Hair color", picks: HAIR[0], swatches: ["#e8c86a", "#a9774a", "#5a3a24", "#1f1a18", "#b9552c"] },
  { key: "hair", ask: "Hair style", picks: [...HAIR[1], ...HAIR[2]] },
  { key: "skin_tone", ask: "Skin tone", picks: ["Very light", "Light", "Tan", "Light brown", "Brown", "Dark brown"], swatches: ["#f9dfcf", "#efc6a6", "#d9a273", "#b97a4b", "#8a5533", "#573420"] },
  { key: "eyes", ask: "Eyes", picks: ["Blue", "Green", "Gray", "Hazel", "Brown"], swatches: ["#5b8fc4", "#6b9a5b", "#9aa3a8", "#a07d3a", "#5b3a22"] },
];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const BOOK_NAMES = { paperback_single: "One paperback", paperback_set: "Three paperbacks", hardcover_single: "One hardcover", hardcover_set: "Three hardcovers" } as const;
/** Extras are offered on the thank-you page, after they pay. Set this to true to show them as a fourth step, before payment. */
const EXTRAS_STEP = false;
/** Shrinks a photo in the browser so it uploads quickly on a phone. Falls back to the original. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new window.Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = url;
    });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.88))) || file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const blankPerson = (slot: 1 | 2): Person => ({ slot, name: "", look: "", ...nobodyYet() });
/** Checks every name against the agreement it was signed with. Photos that no longer fit come off, and so do the words we read from them. */
function settleAll(s: FormState): FormState {
  const child = settle(s, s.child_name), extra_people = child.extra_people.map((p) => settle(p, p.name));
  const next = child === s ? s : withoutWords(child);
  return next === s && extra_people.every((p, i) => p === s.extra_people[i]) ? s : { ...next, extra_people };
}
/** Takes back the look words we filled in from a photo, unless the parent edited them. */
function withoutWords(s: FormState): FormState {
  const next = { ...s, from_photo: {} };
  for (const k of LOOK_KEYS) if (s.from_photo[k] && s[k] === s.from_photo[k]) next[k] = "";
  return next;
}

export default function OrderForm() {
  const params = useSearchParams();
  const [state, setState] = useState<FormState>(initial);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"" | Album>(""); // which photo agreement is open
  const [showReadAlongInfo, setShowReadAlongInfo] = useState(false);
  const [showColoring, setShowColoring] = useState(false);
  const [editLook, setEditLook] = useState(false);
  const [topicBox, setTopicBox] = useState(0); // which book the idea buttons fill in
  const [uploading, setUploading] = useState(false);
  const [signing, setSigning] = useState(false);
  // Reading the photo: idle, waiting, done, or failed (they can still type).
  const [reading, setReading] = useState<"idle" | "waiting" | "done" | "failed">("idle");
  const [codeOk, setCodeOk] = useState(false);
  const [errorAt, setErrorAt] = useState("");
  const [holding, setHolding] = useState(false);
  const [signAgain, setSignAgain] = useState(false); // came from a "finish your order" link whose photos need a new agreement
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeNote, setCodeNote] = useState("");
  const [faces, setPeople] = useState<Look[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const readingUrl = useRef("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const themeFileInputRef = useRef<HTMLInputElement>(null);
  const savedStart = useRef("");

  const draftLoadedRef = useRef(false);

  // On mount: restore any saved draft, then let an explicit ?plan= override
  // the product choice. Runs once.
  useEffect(() => {
    let savedCode = "";
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft && typeof draft === "object") {
          savedCode = String(draft.friends_code || "");
          setState((s) => ({
            ...s,
            ...draft,
            // A draft from before books had one topic each kept them all in one box.
            topics: [0, 1, 2].map((i) => String((Array.isArray(draft.topics) ? draft.topics : splitLoves(String(draft.loves || "")))[i] || "")),
            // Photos come back only with a signature for that person, in today's words. Otherwise they come off, and we say so.
            ...restore(draft, String(draft.child_name || ""), parsePhotoRef),
            ...(draft.things_agreed === CONSENT_VERSION && isId(draft.things_signed)
              ? { theme_photos: (Array.isArray(draft.theme_photos) ? draft.theme_photos : []).filter(parsePhotoRef) }
              : { things_ok: false, things_name: "", things_agreed: "", things_signed: "", theme_photos: [], things_came_off: (Number(draft.things_came_off) || 0) + (Array.isArray(draft.theme_photos) ? draft.theme_photos.filter(parsePhotoRef).length : 0) }),
            extra_people: (Array.isArray(draft.extra_people) ? draft.extra_people : []).slice(0, MAX_EXTRA_PEOPLE).map((p: Partial<Person>, i: number): Person => ({
              slot: p.slot === 1 || p.slot === 2 ? p.slot : i === 0 ? 1 : 2, name: String(p.name || ""), look: String(p.look || ""), ...restore(p, String(p.name || ""), parsePhotoRef),
            })),
            from_photo: draft.from_photo && typeof draft.from_photo === "object" ? draft.from_photo : {},
            product: FOR_SALE.some((p) => p.id === draft.product) ? draft.product : s.product,
            start: FOR_SALE.some((p) => p.id === draft.start) ? draft.start : s.start,
          }));
        }
      }
    } catch {
      // Corrupt or unavailable storage — start fresh.
    }
    // Picks made on the home page a moment ago: a name, something they love, or a book.
    let picked: { child?: string; love?: string; plan?: string; level?: number } = {};
    try {
      picked = JSON.parse(sessionStorage.getItem("clr_start") || "{}") || {};
      sessionStorage.removeItem("clr_start");
    } catch {
      // Nothing usable was saved.
    }
    if (picked.child || picked.love) {
      setState((s) => ({
        ...s,
        child_name: picked.child || s.child_name,
        topics: picked.love && !s.topics.some((t) => t.toLowerCase().includes(picked.love!.toLowerCase())) ? [picked.love, s.topics[1], s.topics[2]] : s.topics,
      }));
    }
    const level = LEVEL_STRINGS[Number(picked.level) || 0];
    if (level) setState((s) => ({ ...s, reading_level: level }));
    const plan = picked.plan || params.get("plan");
    if (plan && FOR_SALE.some((p) => p.id === plan)) {
      setState((s) => ({ ...s, product: plan as ProductId, start: plan as ProductId }));
    }
    // The button in our reminder email: put back what they told us on the first screen.
    const back = params.get("back");
    if (back) {
      window.history.replaceState(null, "", "/order");
      void fetch(`/api/start?ref=${encodeURIComponent(back)}`).then((r) => r.json()).then((d) => {
        if (!d?.parent_email) return;
        const book = FOR_SALE.some((p) => p.id === d.product) ? (d.product as ProductId) : null;
        setState((s) => ({
          ...s, start_ref: back, ...(book ? { product: book, start: book } : {}), parent_email: s.parent_email || d.parent_email, child_name: s.child_name || d.child_name, child_age: s.child_age || d.child_age,
          pronouns: s.pronouns || d.pronouns, topics: s.topics.some((t) => t.trim()) ? s.topics : [0, 1, 2].map((i) => String(d.topics?.[i] || "")),
        }));
      }).catch(() => {}); // They can type it again.
    }
    // SEO landing pages (/personalized-book-for/[name]) link here with ?child=.
    // Prefill the child's name unless the visitor already typed one (draft wins).
    const child = params.get("child");
    if (child && child.trim()) {
      setState((s) => (s.child_name.trim() ? s : { ...s, child_name: child.trim() }));
    }
    // Topic pages (/for/hockey) link here with ?loves=.
    const lovesParam = (params.get("loves") || "").trim().slice(0, 60);
    if (lovesParam) setState((s) => (s.topics[0].trim() ? s : { ...s, topics: [lovesParam, s.topics[1], s.topics[2]] }));
    // A link can carry the free code: /order?code=...
    const linkCode = (params.get("code") || "").trim().slice(0, 40) || savedCode;
    if (linkCode) void tryCode(linkCode);
    // A name picked on another page can replace the one on the draft. Photos of the first child don't carry over to the second.
    setState((s) => settleAll(s.photo_id ? s : { ...s, photo_id: newId() }));
    if (params.get("photos") === "again") setSignAgain(true);
    draftLoadedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save the draft on every change (after the initial restore).
  useEffect(() => {
    if (!draftLoadedRef.current) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(state));
    } catch {
      // Storage full/unavailable — non-fatal.
    }
  }, [state]);

  const product = FOR_SALE.find((p) => p.id === state.product)!;
  const isSubscription = product.cadence !== "one_time";
  const isDigital = product.id === "digital";
  const bookCount = product.bookCount === 3 ? 3 : 1;
  const topics = state.topics.slice(0, bookCount).map((t) => t.trim());
  const loves = topics.filter(Boolean).join(", ");
  const sample = coverFor(loves);
  const withCopy = state.digital_copy && !isSubscription && !isDigital;
  const people = state.extra_people.filter((p) => p.name.trim());
  const extras = priceExtras(isSubscription || isDigital ? {} : { digitalCopy: withCopy, readAlong: state.parent_read_along, people: people.length, coloringBook: state.coloring_book, goFish: state.go_fish, funPack: state.fun_pack });
  const total = money(product.priceCents + extras.cents);
  const picked3 = extras.rows.some((r) => r.name !== EXTRA_CHARACTER.name); // chose something on the extras step
  const TOTAL_STEPS = EXTRAS_STEP && !isSubscription && !isDigital ? 4 : 3;
  const tag = (cents: number) => (hasCode ? "Free" : money(cents));
  const setPerson = (slot: number, change: Partial<Person>) => {
    if (error) { setError(null); setErrorAt(""); }
    setState((s) => ({ ...s, extra_people: s.extra_people.map((p) => (p.slot === slot ? { ...p, ...change } : p)) }));
  };
  function resetReading() { readingUrl.current = ""; setReading("idle"); setPeople([]); setPicked(null); }
  /** Runs when they leave a name box, and before they move on. A different name is a different person, so their photos need a new agreement. */
  function settleNames(): FormState {
    const now = settleAll(state);
    if (now !== state) { if (now.photo_id !== state.photo_id) resetReading(); setState(settleAll); }
    return now;
  }
  /** Our server says these photos aren't covered. They come off the form, so they can be signed for and added again. */
  function takeOff(a: Album) {
    if (a === "photos") resetReading();
    setState((s) => a === "theme_photos" ? { ...s, things_ok: false, things_name: "", things_agreed: "", things_signed: "", theme_photos: [], things_came_off: s.things_came_off + s.theme_photos.length }
      : a === "photos" ? withoutWords({ ...s, ...detach(s) })
      : { ...s, extra_people: s.extra_people.map((p) => (p.slot === slotOf(a) ? { ...p, ...detach(p) } : p)) });
  }
  const cameOff = (n: number, who: string) => n > 0 && (
    <p className="look-note waiting" role="status">{n === 1 ? "A photo" : `${n} photos`} came off this order. Each photo agreement {who && "covers one person and "}lasts 30 days. {who ? `To use photos of ${who}, please sign again and add them again.` : "Please sign again and add them again."} We delete {n === 1 ? "the one" : "the ones"} that came off about 30 days after you sent {n === 1 ? "it" : "them"}.</p>
  );
  function removePerson(p: Person) {
    p.photos.forEach(takeBack);
    setError(null); setErrorAt("");
    setState((s) => ({ ...s, extra_people: s.extra_people.filter((x) => x.slot !== p.slot) }));
  }
  const album = (a: Album) => (a === "photos" || a === "theme_photos" ? state[a] : state.extra_people.find((p) => p.slot === slotOf(a))?.photos || []);
  const mostFor = (a: Album) => (a === "photos" ? MAX_CHILD_PHOTOS : a === "theme_photos" ? MAX_THEME_PHOTOS : MAX_PERSON_PHOTOS);
  /** Where a message about these photos shows. */
  const spot = (a: Album) => (a === "photos" ? "photo" : a === "theme_photos" ? "things" : a);
  const setTopic = (i: number, words: string) => update("topics", state.topics.map((t, n) => (n === i ? words : t)));
  /** An idea button fills the book they're on, or takes itself back out. In a set, it then moves to the next empty book. */
  function tapIdea(idea: string) {
    const has = topics.findIndex((t) => t.toLowerCase() === idea.toLowerCase());
    if (has >= 0) { setTopic(has, ""); return setTopicBox(has); }
    const at = Math.min(topicBox, bookCount - 1);
    setTopic(at, idea);
    const next = topics.findIndex((t, n) => !t && n !== at);
    if (next >= 0) setTopicBox(next);
  }
  const hardcovers = product.id.startsWith("hardcover");
  function pickBook(id: ProductId) {
    update("product", id);
    setTopicBox(id.endsWith("_set") ? Math.max(0, state.topics.findIndex((t) => !t.trim())) : 0);
  }

  /** Adds a blank character and goes to it, since we need their name. */
  function addPerson() {
    setState((s) => ({ ...s, extra_people: [...s.extra_people, blankPerson(s.extra_people.some((p) => p.slot === 1) ? 2 : 1)] }));
    setError(null); setErrorAt("");
    setStep(2);
    setTimeout(() => {
      const box = Array.from(document.querySelectorAll<HTMLInputElement>(".extra-person")).pop();
      box?.scrollIntoView({ block: "center", behavior: "smooth" });
      box?.querySelector("input")?.focus({ preventScroll: true });
    }, 80);
  }

  /** Asks the site whether a free code is good, so the family knows before filling anything in. */
  async function tryCode(code: string) {
    if (!code.trim()) return setCodeNote("Type your code first.");
    setCodeNote("Checking...");
    try {
      const res = await fetch("/api/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) { setCodeOk(false); return setCodeNote(d.error || "That code didn't work. Check it and try again."); }
      setCodeOk(true); setCodeNote(""); setError(null); setErrorAt("");
      setState((s) => ({ ...s, friends_code: code.trim(), product: s.product.includes("set") && !s.friends_code ? "paperback_single" : s.product }));
    } catch { setCodeNote("We couldn't check that code. Please try again."); }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    if (error) { setError(null); setErrorAt(""); } // they're fixing it
    setState((s) => ({ ...s, [key]: value }));
  }

  async function uploadPhoto(file: File, target: Album, person: string, agreement: string) {
    const small = await shrink(file);
    if (small.size > 4 * 1024 * 1024) throw new Error("That photo is too large. Please try a smaller one, or a JPG.");
    const fd = new FormData();
    fd.append("file", small, "photo.jpg");
    const res = await fetch(`/api/photo?${new URLSearchParams({ of: KIND[target], agreement, ...(person ? { person } : {}) })}`, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (data.sign) takeOff(target);
    if (!res.ok || !data.url) throw new Error(data.error || "The photo didn't upload. Please try again.");
    return data.url as string;
  }

  /** Fills the look boxes from the photo, but never over something the parent typed. */
  function fillFrom(look: Look, several: boolean) {
    setState((s) => {
      const next = { ...s, from_photo: { ...s.from_photo } };
      const words: Record<LookKey, string> = { ...look, photo_note: several ? look.where : "" };
      for (const k of LOOK_KEYS) {
        if (s[k].trim() && s[k] !== s.from_photo[k]) continue;
        next[k] = words[k];
        next.from_photo[k] = words[k];
      }
      return next;
    });
  }

  async function readPhoto(url: string) {
    readingUrl.current = url;
    setReading("waiting");
    setPeople([]);
    setPicked(null);
    try {
      const res = await fetch("/api/photo/look", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => ({}));
      if (readingUrl.current !== url) return; // the photo was removed or replaced meanwhile
      const found: Look[] = Array.isArray(data.people) ? data.people : [];
      if (!res.ok || !found.length) return setReading("failed");
      setPeople(found);
      if (found.length === 1) fillFrom(found[0], false);
      setReading("done");
    } catch {
      if (readingUrl.current === url) setReading("failed");
    }
  }

  const personMay = (p?: InPhotos) => !!p && p.agreed === CONSENT_VERSION && !!p.signed && takesPhotos(p.photo_state);
  const personIn = (a: Album) => (a === "photos" ? state : state.extra_people.find((p) => p.slot === slotOf(a)));
  const may = (a: Album) => (a === "photos" ? mayUpload : a === "theme_photos" ? mayUploadThings : personMay(state.extra_people.find((p) => p.slot === slotOf(a))));
  const mayUploadThings = state.things_agreed === CONSENT_VERSION && !!state.things_signed;
  const mayUpload = personMay(state);

  /** Saves the signed agreement on our server, for this one person. Runs when they add the first photo, and nothing uploads until it has
   * worked. Gives back which signed copy it is, or "" if it didn't work. */
  async function signAgreement(target: Album = "photos"): Promise<string> {
    const things = target === "theme_photos", at = things ? "things" : "sign", kind = KIND[target];
    const who = personIn(target) || state, about = "slot" in who ? (who as Person).name : state.child_name;
    const answers = things
      ? { kind, version: CONSENT_VERSION, things: state.things_ok, name: state.things_name }
      : { kind, version: CONSENT_VERSION, state: who.photo_state, who: who.photo_who, use: who.photo_use, name: who.photo_name, about, person: who.photo_id };
    const problem = problemFor(kind, answers);
    if (problem) { setError(problem); setErrorAt(at); return ""; }
    setSigning(true); setError(null); setErrorAt("");
    try {
      const res = await fetch("/api/photo/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(answers) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok || !d.agreement) throw new Error(d.error || "We couldn't save that. Please try again.");
      const done = { agreed: CONSENT_VERSION, signed: d.agreement as string, photo_for: about, came_off: 0 };
      if (things) setState((s) => ({ ...s, things_agreed: CONSENT_VERSION, things_signed: d.agreement, things_came_off: 0 }));
      else setState((s) => (s.photo_id === who.photo_id ? { ...s, ...done } : { ...s, extra_people: s.extra_people.map((p) => (p.photo_id === who.photo_id ? { ...p, ...done } : p)) }));
      setAsking("");
      return d.agreement;
    } catch (e: any) { setError(e?.message || "We couldn't save that. Please try again."); setErrorAt(at); return ""; }
    finally { setSigning(false); }
  }

  const openAgreement = (which: Album) => {
    settleNames(); // answers half filled in for someone else don't count
    setError(null); setErrorAt(""); setAsking(which);
    if (which === "photos") setState((s) => ({ ...s, photo_for: s.child_name }));
    else if (slotOf(which)) setState((s) => ({ ...s, extra_people: s.extra_people.map((p) => (p.slot === slotOf(which) ? { ...p, photo_for: p.name } : p)) }));
  };
  /** An answer in the photo agreement. It clears the message about what was missing. */
  const answer = (change: Partial<typeof state>) => { if (error) { setError(null); setErrorAt(""); } setState((s) => ({ ...s, ...change })); };

  /** Takes the photos of the child off the form and out of our storage, for example when the answers change. */
  function undoAgreement() {
    for (const url of state.photos) takeBack(url);
    resetReading();
    setState((s) => withoutWords({ ...s, ...nobodyYet(), photo_state: s.photo_state }));
  }
  const takeBack = (url: string) => void fetch("/api/photo", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }), keepalive: true }).catch(() => {});

  async function handleFiles(list: FileList | null, target: Album = "photos") {
    const files = Array.from(list || []);
    if (!files.length) return;
    setError(null); setErrorAt("");
    const things = target === "theme_photos", person = things ? "" : personIn(target)?.photo_id || "";
    const agreement = !may(target) ? await signAgreement(target) : things ? state.things_signed : personIn(target)!.signed;
    if (!agreement) return;
    setUploading(true);
    try {
      const remaining = mostFor(target) - album(target).length;
      const toUpload = files.slice(0, remaining);
      for (const file of toUpload) {
        if (!file.type.startsWith("image/")) {
          throw new Error(`"${file.name}" isn't a picture. Please choose a photo.`);
        }
        if (file.size > MAX_PHOTO_BYTES) {
          throw new Error(`"${file.name}" is too large. Please use a smaller photo.`);
        }
      }
      // Each photo shows as soon as it's in, so one that fails doesn't lose the others.
      for (const [i, file] of toUpload.entries()) {
        const url = await uploadPhoto(file, target, person, agreement);
        // It goes to the person it was signed for. If their name changed while it was on its way, it goes to nobody.
        setState((s) => things ? { ...s, theme_photos: [...s.theme_photos, url] }
          : s.photo_id === person ? { ...s, photos: [...s.photos, url] }
          : { ...s, extra_people: s.extra_people.map((p) => (p.photo_id === person ? { ...p, photos: [...p.photos, url] } : p)) });
        if (target === "photos" && !state.photos.length && i === 0) void readPhoto(url);
      }
      if (files.length > remaining) { setError(`We can take up to ${mostFor(target)} photos here, so we added the first ${remaining}.`); setErrorAt(spot(target)); }
    } catch (e: any) {
      setError(e?.message || "Photo upload failed.");
      setErrorAt(spot(target));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (themeFileInputRef.current) themeFileInputRef.current.value = "";
    }
  }

  function removePhoto(idx: number, target: "photos" | "theme_photos" = "photos") {
    const gone = state[target][idx];
    takeBack(gone);
    setState((s) => {
      const next = { ...s, [target]: s[target].filter((_, i) => i !== idx) };
      // Taking away the photo we read also takes away the words it gave us, unless they were edited.
      if (target === "photos" && (gone === readingUrl.current || next.photos.length === 0)) {
        for (const k of LOOK_KEYS) if (s.from_photo[k] && s[k] === s.from_photo[k]) next[k] = "";
        next.from_photo = {};
      }
      return next;
    });
    if (target === "photos" && (gone === readingUrl.current || state.photos.length === 1)) {
      readingUrl.current = "";
      setReading("idle");
      setPeople([]);
      setPicked(null);
    }
  }

  const hasCode = codeOk && !isSubscription;
  const noPhotos = state.photo_state !== "" && !takesPhotos(state.photo_state);
  const photoCount = state.photos.length + state.theme_photos.length + state.extra_people.reduce((n, p) => n + p.photos.length, 0);
  const showPhotos = state.draw === "photos" || state.photos.length > 0;
  const inWords = state.draw === "words" && !state.photos.length; // one box, instead of the six a photo fills in
  const showLook = editLook && !inWords;
  const looks = [state.hair, state.eyes, state.skin_tone, state.glasses, state.clothing].filter((x) => x.trim());

  /** What still needs fixing on a step: the words to show, and which question to show them beside. */
  function validateStep(s: number): [string, string] | null {
    const child = state.child_name.trim();
    if (s === 1) {
      if (!child) return ["Please add your child's first name.", "name"];
      if (!/\d/.test(state.child_age)) return ["Please add their age.", "name"];
      if (!state.pronouns) return ["Please pick he, she or they.", "pronouns"];
      const empty = topics.findIndex((t) => !t);
      if (empty >= 0) return [bookCount === 3 ? `Please tell us what book ${empty + 1} should be about.` : "Please tell us what the story should be about.", "loves"];
      if (!EMAIL.test(state.parent_email.trim())) return ["Please add your email.", "email"];
    }
    if (s === 2) {
      if (!state.reading_level) return [`Please pick ${child}'s reading level.`, "level"];
      if (uploading) return ["One moment, your photo is still uploading.", "photo"];
      if (faces.length > 1 && picked === null && !state.photo_note.trim())
        return [`There's more than one person in your photo. Tap the one that is ${child}, so we draw the right person.`, "photo"];
      if (!state.photos.length && !(state.hair.trim() && state.skin_tone.trim() && state.eyes.trim()) && state.look_notes.trim().length < 20)
        return [state.draw === "words" ? `Please tap ${child}'s hair, skin tone and eyes, or type how they look.` : `Please add a photo of ${child}, or tap "Just describe them" and tell us how they look.`, "photo"];
      if (state.extra_people.some((p) => !p.name.trim())) return ["Please name the extra character, or tap Remove.", "extras"];
    }
    if (s === 3) {
      if (hasCode && !isDigital) {
        if (!state.parent_name.trim()) return ["Please add your name.", "address"];
        if (!state.shipping_street.trim() || !state.shipping_city.trim() || !state.shipping_state.trim() || !/^\d{5}/.test(state.shipping_zip.trim()))
          return ["Please finish the mailing address.", "address"];
      }
      if (!state.consent) return ["Please check the box to agree before you order.", "agree"];
    }
    return null;
  }

  /** Goes to the step with the problem, and shows it right beside the question. */
  function showProblem(onStep: number, [message, at]: [string, string]) {
    setStep(onStep);
    setError(message);
    setErrorAt(at);
    setTimeout(() => document.querySelector(".notice.error")?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
  }
  /** The error message, drawn beside question `at`. */
  const problem = (at: string) => (error && errorAt === at ? <div className="notice error" role="alert">{error}</div> : null);

  // Each step opens at the progress bar, not back up at the page heading.
  function toForm() {
    const top = document.querySelector(".order-layout")?.getBoundingClientRect().top ?? 0;
    window.scrollTo({ top: Math.max(0, window.scrollY + top - 84), behavior: "smooth" });
  }

  /** Saves the first screen, so we can send one reminder if they stop here. The form never waits for it. */
  async function saveFirstScreen() {
    const { product, start_ref, parent_email, child_name, child_age, pronouns, topics } = state;
    const body = { product, parent_email, child_name, child_age, pronouns, topics: topics.slice(0, bookCount), came_from: cameFrom() }, key = JSON.stringify(body);
    if (savedStart.current === key) return;
    savedStart.current = key;
    try {
      const res = await fetch("/api/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, start_ref }), keepalive: true });
      const d = await res.json();
      if (res.ok && d.ref) setState((s) => ({ ...s, start_ref: d.ref }));
    } catch {
      savedStart.current = ""; // Their order still works. It just can't send a reminder.
    }
  }

  function next() {
    if (settleNames() !== state && step === 2) return; // photos came off, and the note beside them says so
    const err = validateStep(step);
    if (err) return showProblem(step, err);
    if (step === 1) void saveFirstScreen();
    // Still reading the photo: wait, then carry on by itself. It may need to ask which person is the child.
    if (step === 2 && reading === "waiting") return setHolding(true);
    setError(null); setErrorAt("");
    track(`Order: finished step ${step}`);
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
    toForm();
  }

  function back() {
    setError(null); setErrorAt("");
    setStep((s) => Math.max(1, s - 1));
    toForm();
  }

  useEffect(() => {
    if (!holding || reading === "waiting") return;
    setHolding(false);
    next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, reading]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const off = (s: FormState) => s.came_off + s.extra_people.reduce((n, p) => n + p.came_off, 0);
    if (off(settleNames()) > off(state)) return showProblem(2, ["A name changed, so those photos came off. Please look this over before you order.", "changed"]);
    for (const n of [1, 2, 3]) {
      const err = validateStep(n);
      // A set picked on this step has its topic boxes right here too, so there's no need to go back.
      if (err) return showProblem(err[1] === "loves" && bookCount === 3 ? 3 : n, err);
    }
    setErrorAt("");
    setSubmitting(true);
    setError(null); setErrorAt("");
    try {
      // Paying by card, Stripe asks for the name and address, and can fill them in with Apple Pay or Google Pay.
      const shipping_address = isDigital || !hasCode
        ? ""
        : [
            state.parent_name,
            state.shipping_street,
            state.shipping_street2,
            `${state.shipping_city}, ${state.shipping_state} ${state.shipping_zip}`,
            "US",
          ]
            .filter((s) => s && s.trim())
            .join("\n");
      // The friends & family code is single-book only — never send it on a
      // subscription (the field is hidden then, but stale state could linger
      // if the shopper typed a code and then switched plans).
      const { from_photo: _notSent, photo_state: _a, photo_who: _b, photo_use: _c, photo_name: _d, agreed: _e, draw: _f, topics: _g, things_ok: _h, things_name: _i, things_agreed: _j, start: _k, photo_for: _l, came_off: _m, things_came_off: _n, photo_id: child_id, signed: child_agreement, things_signed: things_agreement, favorite_color, lesson, lesson_note, ...answers } = state;
      const payload = {
        ...answers, child_id, child_agreement, things_agreement,
        lesson: lessonText(lesson, lesson_note),
        came_from: cameFrom(),
        parent_name: hasCode ? state.parent_name : "",
        theme_1: topics[0] || "", theme_2: topics[1] || "", theme_3: topics[2] || "",
        special_details: [bookCount === 3 ? `One topic per book. ${topics.map((t, i) => `Book ${i + 1}: ${t}`).join(". ")}.` : "", favorite_color.trim() && `Favorite color: ${favorite_color.trim()}`, state.special_details].filter(Boolean).join("\n"),
        digital_copy: withCopy, extra_people: people.map(({ name, look, slot, photos, photo_id, signed }) => ({ name, look, slot, photos, id: photo_id, agreement: signed })), shipping_address, friends_code: hasCode ? state.friends_code : "" };
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.sign) {
        const which = (Object.keys(KIND) as Album[]).find((a) => KIND[a] === data.sign) || "photos";
        takeOff(which);
        setSubmitting(false);
        return showProblem(2, [data.error, spot(which)]);
      }
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      try {
        // The gift card on the next page opens with their name on it. Stays in this browser tab.
        sessionStorage.setItem("clr_gift", JSON.stringify({ child: cleanName(state.child_name), cover: sample?.key || "" }));
      } catch {
        // No storage: they can type the name there.
      }
      track(hasCode ? "Order: used a free code" : "Order: went to payment");
      if (data.url) window.location.href = data.url;
      else throw new Error("No checkout URL returned");
    } catch (err: any) {
      setError(err.message || "Checkout failed");
      setSubmitting(false);
    }
  }

  const hasLook = (key: "hair" | "eyes" | "skin_tone", w: string) => state[key].toLowerCase().split(", ").includes(w.toLowerCase());
  /** Hair can be a color and a style, so those add up. Eyes and skin are one each. */
  function tapLook(key: "hair" | "eyes" | "skin_tone", w: string) {
    if (hasLook(key, w)) return update(key, state[key].split(", ").filter((x) => x.toLowerCase() !== w.toLowerCase()).join(", "));
    if (key !== "hair") return update(key, w);
    const same = HAIR.find((g) => g.includes(w))!;
    update("hair", [...state.hair.split(", ").filter((x) => x && !same.includes(x)), w].join(", "));
  }
  const ideaChips = (
    <div className="idea-chips" role="group" aria-label="Topics kids love">
      {IDEAS.map((x) => (
        <button key={x} type="button" aria-pressed={topics.some((t) => t.toLowerCase() === x.toLowerCase())} onClick={() => tapIdea(x)}>{x}</button>
      ))}
    </div>
  );
  const topicBoxes = topics.map((_, i) => {
    const nudge = topicNudge(state.topics[i]);
    return (
      <label key={i} className={`topic-box${bookCount === 3 && topicBox === i ? " on" : ""}`}>
        {bookCount === 3 ? `What should book ${i + 1} be about?` : "What should the story be about?"}
        <input type="text" value={state.topics[i]} onFocus={() => setTopicBox(i)} onChange={(e) => setTopic(i, e.target.value)} placeholder={`Something they love, like ${["soccer", "sharks", "space"][i]}`} maxLength={100} required aria-required="true" />
        {nudge && (
          <span className="hint" role="status">
            {nudge === "which-sport" ? "Which sport? Soccer, hockey, dance? We'll build the story around it."
              : nudge === "which-animal" ? "Which animal? A dog, a horse, a shark? We'll build the story around it."
              : "One main thing makes the best story. Pick a favorite, and put the rest under \"Add more details.\""}
          </span>
        )}
      </label>
    );
  });


  // One book or three. Someone who came in for three isn't asked, so there's nothing to talk them down.
  const cameForSet = state.start.endsWith("_set") && !hasCode;
  const bookToggle = (where: string) => !cameForSet && !isSubscription && !isDigital && (
    <fieldset className="book-toggle">
      <legend className="sr-only">How many books?</legend>
      {(hardcovers ? (["hardcover_single", "hardcover_set"] as const) : (["paperback_single", "paperback_set"] as const)).map((id) => (
        <label key={id} className={state.product === id ? "on" : undefined}>
          <input type="radio" name={`books-${where}`} value={id} checked={state.product === id} onChange={() => pickBook(id)} />
          <b>{id.endsWith("_set") ? "Pack of 3" : "Single"}</b>
          <span>{hasCode ? "Free" : productById(id)!.priceLabel}</span>
        </label>
      ))}
    </fieldset>
  );
  const hardcoverLink = !isSubscription && !isDigital && !state.start.startsWith("hardcover") && (
    <button type="button" className="linkish set-link" onClick={() => pickBook(hardcovers ? (state.product.replace("hardcover", "paperback") as ProductId) : "hardcover_set")}>
      {hardcovers ? "Back to paperback" : `Want a hardcover gift set?${hasCode ? "" : ` Three for ${productById("hardcover_set")!.priceLabel}`}`}
    </button>
  );
  /** Goes to the box for book `i`. Step 2 doesn't have one, so that goes back to the first screen. */
  function goToTopic(i: number) {
    if (step === 2 || step > 3) setStep(1);
    setTopicBox(i);
    setTimeout(() => document.querySelectorAll<HTMLInputElement>(".topic-box input")[i]?.focus(), 80);
  }

  return (
    <div className="order-layout">
      <main className="order-main">
        <div className="step-bar" role="img" aria-label={`Step ${step} of ${TOTAL_STEPS}`}>{Array.from({ length: TOTAL_STEPS }, (_, n) => <i key={n} className={n < step ? "on" : undefined} />)}</div>
        {/* Phones don't have the box on the right, so the same choice sits here. */}
        <div className="order-mini">{bookToggle("top")}{step === 3 && hardcoverLink}</div>

        {signAgain && <p className="look-note waiting" role="status" style={{ marginBottom: 16 }}>To finish your order, we need a new photo agreement. Please fill in the form again and sign for each person&apos;s photos, or describe them instead. You haven&apos;t been charged.</p>}
        <form onSubmit={handleSubmit} className="intake-form" noValidate>
          {step === 1 && (
            <div className="card">
              <h3 className="legend painted">Who&apos;s the <em>star?</em></h3>
              <div className="name-age">
                <label>
                  First name
                  <input type="text" value={state.child_name} autoComplete="off" onChange={(e) => update("child_name", e.target.value)} onBlur={settleNames} required aria-required="true" />
                </label>
                <label>
                  Age
                  <input type="text" inputMode="numeric" value={state.child_age} onChange={(e) => update("child_age", e.target.value)} maxLength={12} required aria-required="true" />
                </label>
              </div>
              {problem("name")}
              {cameOff(state.came_off, state.child_name.trim() || "your child")}

              <fieldset className="pick-row">
                <legend>In the story, call them</legend>
                {[["he/him", "he"], ["she/her", "she"], ["they/them", "they"]].map(([v, t]) => (
                  <button key={v} type="button" aria-pressed={state.pronouns === v} onClick={() => update("pronouns", state.pronouns === v ? "" : v)}>{t}</button>
                ))}
              </fieldset>
              {problem("pronouns")}

              {topicBoxes}
              {problem("loves")}
              <details className="ideas">
                <summary>Need ideas?</summary>
                {ideaChips}
              </details>
              <label>
                Your email
                <input type="email" value={state.parent_email} autoComplete="email" inputMode="email" onChange={(e) => update("parent_email", e.target.value)} required aria-required="true" aria-describedby="email-why" />
                <span className="hint" id="email-why">For updates about the book. If you stop partway, we may send one reminder.</span>
              </label>
              {problem("email")}
            </div>
          )}

          {step === 2 && (
            <div className="card">
              <h3 className="legend painted">Let&apos;s make it <em>theirs</em></h3>
              {problem("changed")}
              <fieldset className="level-pick">
                <legend>Which could {state.child_name.trim() || "they"} read without help? <span className="hint">Between two? Pick the easier one.</span></legend>
                {LEVEL_PICKS.map((l, n) => (
                  <label key={l.value} className={state.reading_level === l.value ? "on" : undefined}>
                    <input type="radio" name="reading_level" value={l.value} checked={state.reading_level === l.value} onChange={() => update("reading_level", l.value)} />
                    {l.line ? <><b>{n + 1}</b><span>{l.line}<small>{l.label.replace(/^Level \d: /, "").replace(/^./, (c) => c.toUpperCase())}</small></span></> : <span>I&apos;m not sure. Match their age</span>}
                  </label>
                ))}
              </fieldset>
              {problem("level")}
              <div className="photo-upload photo-first" id="draw">
                <p className="draw-title">How should we draw {state.child_name.trim() || "your child"}?</p>
                {!state.photos.length && <>
                  <div className="draw-pick" role="group" aria-label="How should we draw them?">
                    <button type="button" aria-pressed={state.draw === "photos"} onClick={() => update("draw", "photos")}><b>Add photos</b><small>For the closest likeness.</small></button>
                    <button type="button" aria-pressed={state.draw === "words"} onClick={() => update("draw", "words")}><b>Just describe them</b><small>A few taps. No photo needed.</small></button>
                  </div>
                </>}
                {showPhotos && !state.photos.length && <p className="photo-count"><strong>More photos, closer likeness.</strong> We suggest 3 with different expressions, and you can add up to {MAX_CHILD_PHOTOS}.</p>}
                {showPhotos && !mayUpload && <PhotoStart label={`Add a photo of ${state.child_name.trim() || "your child"}`} note="A parent or guardian signs a short agreement first." onOpen={() => openAgreement("photos")} describe={noPhotos ? { child: state.child_name.trim() || "your child", onDescribe: () => update("draw", "words") } : undefined} />}
                {errorAt !== "photo" && cameOff(state.came_off, state.child_name.trim() || "your child")}
                {showPhotos && mayUpload && <>
                <div className="photo-thumbs">
                  {state.photos.map((url, i) => (
                    <div key={url} className="photo-thumb">
                      <Image src={url} width={140} height={140} alt={`Reference photo ${i + 1}`} unoptimized />
                      <button type="button" className="photo-remove" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}>&times;</button>
                    </div>
                  ))}
                  {state.photos.length < MAX_CHILD_PHOTOS && (
                    <label className="photo-add">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => handleFiles(e.target.files)}
                        style={{ display: "none" }}
                        disabled={uploading}
                      />
                      <span aria-hidden="true">{uploading ? "..." : "+"}</span>
                      <span className="photo-add-text">{uploading ? "Uploading..." : state.photos.length ? "Add another" : `Add a photo of ${state.child_name.trim() || "your child"}`}</span>
                    </label>
                  )}
                </div>
                {!uploading && state.photos.length < MAX_CHILD_PHOTOS && (
                  <div className="photo-tips">
                    <p><strong>{["A good mix:", "Got it. Two more will bring us closer:", "Great. One more makes three:"][state.photos.length] || `That's plenty to work with. You can still add ${MAX_CHILD_PHOTOS - state.photos.length === 1 ? "one more" : "two more"}:`}</strong></p>
                    <ul>
                      {state.photos.length < 3 && <>
                        <li>Looking at the camera, in good light</li>
                        <li>A big smile</li>
                        <li>Head to toe, standing up</li>
                      </>}
                      <li>{state.photos.length < 3 ? "If you have them: a big" : "A big"} laugh, a silly face or a side view</li>
                    </ul>
                    <p className="hint">Recent photos, with no hat or sunglasses. Please crop out everyone except {state.child_name.trim() || "your child"}.</p>
                  </div>
                )}
                <p className="hint">You signed our <a className="linkish" href="/photo-policy" target="_blank" rel="noopener">photo agreement</a>. Not right? <button type="button" className="linkish" onClick={undoAgreement}>Undo it and remove my photos</button></p>
                </>}
                {reading === "waiting" && (
                  <p className="look-note waiting" role="status">Looking at the photo. This takes a few seconds, and you can keep going.</p>
                )}
                {reading === "failed" && (
                  <p className="look-note waiting" role="status">We couldn&apos;t read this photo, but we&apos;ll still use it to draw. Please describe them below.</p>
                )}
                {reading === "done" && faces.length > 1 && (
                  <fieldset className="who-picker">
                    <legend>In your photo, which one is {state.child_name.trim() || "your child"}?</legend>
                    {problem("photo") || <p className="hint">We see {faces.length} people. Tap the right one, so we draw the right person.</p>}
                    {faces.map((p, i) => (
                      <button key={i} type="button" aria-pressed={picked === i} onClick={() => { setPicked(i); fillFrom(p, true); setError(null); setErrorAt(""); }}>
                        {(p.where || p.clothing || `Person ${i + 1}`).replace(/^./, (c) => c.toUpperCase())}
                      </button>
                    ))}
                  </fieldset>
                )}
                {state.photos.length > 0 && reading !== "waiting" && faces.length === 0 && (
                  <label>
                    In your photo, which one is {state.child_name.trim() || "your child"}? (only if it shows more than one person)
                    <input value={state.photo_note} onChange={(e) => update("photo_note", e.target.value)} placeholder="Front left, blue shirt" maxLength={200} />
                  </label>
                )}
                {!(reading === "done" && faces.length > 1) && problem("photo")}
                {looks.length > 0 && !showLook && !inWords && (
                  <div className="look-note" role="status">
                    <span aria-hidden="true">&#10003;</span>
                    <span>
                      We&apos;ll draw: {looks.join("; ")}.{" "}
                      <button type="button" className="linkish" onClick={() => setEditLook(true)}>Change this</button>
                    </span>
                  </div>
                )}
                {!editLook && looks.length === 0 && reading !== "waiting" && state.photos.length > 0 && (
                  <button type="button" className="linkish" onClick={() => setEditLook(true)}>Describe how they look</button>
                )}

              {inWords && (
                <div className="look-taps">
                  {LOOKS.map(({ key, ask, picks, swatches }) => (
                    <fieldset key={ask}>
                      <legend>{ask}{swatches && picks.some((w) => hasLook(key, w)) && <span>: {picks.find((w) => hasLook(key, w))}</span>}</legend>
                      <div className={swatches ? "dots" : undefined}>
                        {picks.map((w, n) => (
                          <button key={w} type="button" aria-pressed={hasLook(key, w)} aria-label={swatches ? w : undefined} title={swatches ? w : undefined} onClick={() => tapLook(key, w)}>
                            {swatches ? <i style={{ background: swatches[n] }} aria-hidden="true" /> : w}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                  <label>
                    Anything else? (optional)
                    <input value={state.look_notes} onChange={(e) => update("look_notes", e.target.value)} placeholder="Freckles, glasses" maxLength={300} />
                  </label>
                </div>
              )}
              {showLook && (
                <div className="look-fields">
              <label>
                Hair
                <input
                  type="text"
                  value={state.hair}
                  onChange={(e) => update("hair", e.target.value)}
                  placeholder="Short brown hair, curly blonde, etc."
                />
              </label>
              <label>
                Eyes
                <input
                  type="text"
                  value={state.eyes}
                  onChange={(e) => update("eyes", e.target.value)}
                  placeholder="Blue, brown, hazel..."
                />
              </label>
              <label>
                Skin tone
                <input
                  type="text"
                  value={state.skin_tone}
                  onChange={(e) => update("skin_tone", e.target.value)}
                  placeholder="Describe in your own words"
                />
              </label>
              <label>
                Glasses / accessories
                <input
                  type="text"
                  value={state.glasses}
                  onChange={(e) => update("glasses", e.target.value)}
                  placeholder="Round glasses, bow in hair, favorite hat, freckles..."
                />
              </label>
              <label>
                Favorite outfit / clothing style
                <input
                  type="text"
                  value={state.clothing}
                  onChange={(e) => update("clothing", e.target.value)}
                  placeholder="Yellow soccer jersey, pink dress, dinosaur shirt..."
                />
              </label>
              <label>
                Anything a photo doesn&apos;t show
                <textarea
                  value={state.look_notes}
                  onChange={(e) => update("look_notes", e.target.value)}
                  placeholder="A hearing aid, a wheelchair, freckles, missing front teeth, the stuffed animal that goes everywhere. Whatever makes them them."
                />
              </label>

                </div>
              )}
              </div>

              {!isSubscription && !isDigital && (
                <div className="story-people">
                  {problem("extras")}
                  {state.extra_people.map((p, i) => {
                    const which = `person${p.slot}` as Album, them = p.name.trim() || "them";
                    return (
                    <div key={p.slot} className="extra-person">
                      <p><strong>{i === 0 ? "Second" : "Third"} character, {tag(EXTRA_CHARACTER.priceCents)}</strong>
                        <button type="button" className="linkish" onClick={() => removePerson(p)}>Remove</button></p>
                      <label>Who are they?<input type="text" value={p.name} onChange={(e) => setPerson(p.slot, { name: e.target.value })} onBlur={settleNames} placeholder="Grandpa Joe" maxLength={60} /></label>
                      <label>How do they look?<input type="text" value={p.look} onChange={(e) => setPerson(p.slot, { look: e.target.value })} placeholder="Gray beard, round glasses, red cap" maxLength={160} /></label>
                      {!personMay(p) && <PhotoStart label={p.name.trim() ? `Add a photo of ${them}` : "Add a photo"} note="Optional. You sign a short agreement for them first." onOpen={() => { if (p.name.trim()) return openAgreement(which); setError("Please type who they are first, then add a photo."); setErrorAt(which); }} describe={p.photo_state && !takesPhotos(p.photo_state) ? { child: them, onDescribe: () => document.querySelectorAll<HTMLInputElement>(".extra-person")[i]?.querySelectorAll("input")[1]?.focus() } : undefined} />}
                      {personMay(p) && <div className="photo-thumbs">
                        {p.photos.map((url, n) => (
                          <div key={url} className="photo-thumb">
                            <Image src={url} width={140} height={140} alt={`Photo ${n + 1} of ${them}`} unoptimized />
                            <button type="button" className="photo-remove" onClick={() => { takeBack(url); setPerson(p.slot, { photos: p.photos.filter((x) => x !== url) }); }} aria-label={`Remove photo ${n + 1} of ${them}`}>&times;</button>
                          </div>
                        ))}
                        {p.photos.length < MAX_PERSON_PHOTOS && (
                          <label className="photo-add">
                            <input type="file" accept="image/*" multiple className="visually-hidden" onChange={(e) => { const input = e.target; void handleFiles(input.files, which).finally(() => { input.value = ""; }); }} disabled={uploading} />
                            <span aria-hidden="true">{uploading ? "..." : "+"}</span>
                            <span className="photo-add-text">{uploading ? "Uploading..." : p.photos.length ? "Add another" : `Add a photo of ${them}`}</span>
                          </label>
                        )}
                      </div>}
                      {asking !== which && problem(which)}
                      {errorAt !== which && cameOff(p.came_off, them)}
                    </div>
                    );
                  })}
                  {state.extra_people.length < MAX_EXTRA_PEOPLE && (
                    <button type="button" className="linkish extra-add" onClick={addPerson}>+ Add {state.extra_people.length ? "a third character" : "someone they love to the story"}, {tag(EXTRA_CHARACTER.priceCents)}</button>
                  )}
                </div>
              )}

              <details className="more" open={errorAt === "things" || state.things_came_off > 0 || undefined}>
                <summary>Tell us more about them (optional)</summary>
              <label>
                Add a lesson? <span className="hint">Optional. The story shows it. It never preaches.</span>
                <select value={state.lesson} onChange={(e) => update("lesson", e.target.value)}>
                  <option value="">No, just a fun story</option>
                  {LESSONS.map(({ label }) => <option key={label}>{label}</option>)}
                </select>
              </label>
              {state.lesson && (
                <label>
                  {state.lesson === "Something else" ? "What would you like it to be about?" : "Anything we should know?"}
                  {state.lesson !== "Something else" && <span className="hint">Optional</span>}
                  <input type="text" value={state.lesson_note} onChange={(e) => update("lesson_note", e.target.value)} placeholder={LESSONS.find((l) => l.label === state.lesson)?.ask} maxLength={140} />
                </label>
              )}
                <label>
                  Favorite color
                  <input type="text" value={state.favorite_color} onChange={(e) => update("favorite_color", e.target.value)} placeholder="Green" maxLength={40} />
                </label>
                <label>
                  Names and details that matter
                  <textarea value={state.special_details} onChange={(e) => update("special_details", e.target.value)} rows={3} placeholder={"Our dog Bella is brown and loves tennis balls. His jersey number is 55. He calls his grandma Nana."} />
                </label>
              <div className="photo-upload">
                <p className="photo-upload-label">Photos of the things they love (optional, up to 3)</p>
                <p className="photo-upload-hint">A pet, a favorite toy or a place? Add a photo and we can draw that one.</p>
                {noPhotos ? <p className="hint">We can&apos;t take photos for this order. Tell us about them in the box above.</p> : <>
                {!mayUploadThings && <PhotoStart label="Add a photo" note="You sign first that no people are in it." onOpen={() => openAgreement("theme_photos")} />}
                {asking !== "theme_photos" && problem("things")}
                {errorAt !== "things" && cameOff(state.things_came_off, "")}
                {mayUploadThings && <div className="photo-thumbs">
                  {state.theme_photos.map((url, i) => (
                    <div key={url} className="photo-thumb">
                      <Image src={url} width={140} height={140} alt={`Theme reference photo ${i + 1}`} unoptimized />
                      <button type="button" className="photo-remove" onClick={() => removePhoto(i, "theme_photos")} aria-label={`Remove theme photo ${i + 1}`}>&times;</button>
                    </div>
                  ))}
                  {state.theme_photos.length < MAX_THEME_PHOTOS && (
                    <label className="photo-add">
                      <input
                        ref={themeFileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => handleFiles(e.target.files, "theme_photos")}
                        style={{ display: "none" }}
                        disabled={uploading}
                      />
                      <span aria-hidden="true">{uploading ? "..." : "+"}</span>
                      <span className="photo-add-text">{uploading ? "Uploading..." : "Add photo"}</span>
                    </label>
                  )}
                </div>}
                </>}
              </div>
              </details>
            </div>
          )}

          {step === 3 && (
            <div className="card">
              <div className="step-cover">
                {sample && <NameCover cover={sample} name={cleanName(state.child_name)} sizes="110px" level={(Number(/^Level (\d)/.exec(state.reading_level)?.[1]) || 0) as 0 | 1 | 2 | 3 | 4} />}
                <div>
                  <h3 className="legend painted">{state.child_name.trim() ? `${state.child_name.trim()}'s` : "Their"} <em>{bookCount === 3 ? "books" : "book"}</em></h3>
                  <p>{[state.child_age.trim() && `Age ${state.child_age.trim()}`, bookCount === 1 && topics[0], /^Level \d/.exec(state.reading_level)?.[0]].filter(Boolean).join(" \u00b7 ")}{" "}
                    <button type="button" className="linkish" onClick={() => { setStep(1); toForm(); }}>Edit</button></p>
                  {sample && <p className="hint">Sample cover. We&apos;ll draw {state.child_name.trim() || "your child"} on the real one.</p>}
                  <p className="hint">Updates go to {state.parent_email.trim()}</p>
                </div>
              </div>
              {bookCount === 3 && (
                <fieldset className="topics">
                  <legend>Three books, three stories</legend>
                  {topicBoxes}
                  <details className="ideas"><summary>Need ideas?</summary>{ideaChips}</details>
                </fieldset>
              )}
              {bookCount === 3 && problem("loves")}

              <details className="more" open={!!state.gift_message || undefined}>
                <summary>Add a free gift message inside the book{bookCount === 3 && "s"}</summary>
                <label>
                  Your message
                  <input value={state.gift_message} onChange={(e) => update("gift_message", e.target.value)} placeholder="For Mia. Love, Grandma" maxLength={160} />
                </label>
              </details>
              <details className="more">
                <summary>Add a free preview of {state.child_name.trim() ? `${state.child_name.trim()}'s` : "the"} character{state.preview_first && <span className="added"> &#10003; Added</span>}</summary>
                <p>We&apos;ll email you a picture of how we draw {state.child_name.trim() || "your child"} before we make the book{bookCount === 3 && "s"}. You get one free round of changes. We wait for your answer, so it takes longer.</p>
                <label className="check-row see-first">
                  <input type="checkbox" checked={state.preview_first} onChange={(e) => update("preview_first", e.target.checked)} />
                  <span><strong>Yes, let me preview it first</strong></span>
                </label>
              </details>
              <details className="more">
                <summary>Add a note for us</summary>
                <label>
                  Anything else we should know?
                  <textarea value={state.other_notes} onChange={(e) => update("other_notes", e.target.value)} rows={2} placeholder="Needed by a certain date, how to say their name, sensory notes" />
                </label>
              </details>

              {hasCode && !isDigital && (
                <div className="code-address">
                  {problem("address")}
                  <p><strong>Where should we mail it?</strong></p>
                  <label>
                    Your name
                    <input type="text" value={state.parent_name} autoComplete="name" onChange={(e) => update("parent_name", e.target.value)} required aria-required="true" />
                  </label>
                  <label>
                    Street address
                    <input
                      type="text"
                      value={state.shipping_street}
                      autoComplete="address-line1"
                      onChange={(e) => update("shipping_street", e.target.value)}
                      placeholder="123 Main St"
                      aria-required="true"
                      required
                    />
                  </label>
                  <label>
                    Apt / Suite (optional)
                    <input
                      type="text"
                      value={state.shipping_street2}
                      autoComplete="address-line2"
                      onChange={(e) => update("shipping_street2", e.target.value)}
                      placeholder="Apt 4B"
                    />
                  </label>
                  <div className="city-state-zip">
                    <label>
                      City
                      <input
                        type="text"
                        value={state.shipping_city}
                        autoComplete="address-level2"
                        onChange={(e) => update("shipping_city", e.target.value)}
                        aria-required="true"
                        required
                      />
                    </label>
                    <label>
                      State
                      <select
                        value={state.shipping_state}
                        autoComplete="address-level1"
                        onChange={(e) => update("shipping_state", e.target.value)}
                        aria-required="true"
                        required
                      >
                        <option value="">Select</option>
                        {US_STATES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </label>
                    <label>
                      ZIP
                      <input
                        type="text"
                        value={state.shipping_zip}
                        autoComplete="postal-code"
                        inputMode="numeric"
                        onChange={(e) => update("shipping_zip", e.target.value)}
                        placeholder="55044"
                        aria-required="true"
                        required
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {EXTRAS_STEP && step === 4 && (
            <div className="card">
              <h3 className="legend">Want to add anything?</h3>
              <p className="extras-lead">All optional. {state.child_name.trim() ? `${state.child_name.trim()}'s` : "Their"} book is ready to order as it is.</p>
              {!picked3 && <button type="submit" className="linkish skip-top" disabled={submitting}>No thanks, {hasCode ? "place my order" : "go to payment"} &rarr;</button>}
              <div className="extra-cards">
                {/* Lowest price first. */}
                <label className={`extra-card${state.fun_pack ? " on" : ""}`}>
                  <Image src="/art/extra-pack.webp" width={240} height={240} sizes="84px" alt="" />
                  <span>
                    <b>A fun pack to print</b>
                    <small>A certificate, bookmarks, a reading path and a card to give now.{" "}<a className="linkish" href="/fun-pack" target="_blank" rel="noopener">See it</a>{FUN_PACK.note && !hasCode && <em>{FUN_PACK.note}</em>}</small>
                  </span>
                  <strong>{tag(FUN_PACK.priceCents)}</strong>
                  <input type="checkbox" checked={state.fun_pack} onChange={(e) => update("fun_pack", e.target.checked)} />
                </label>
                <label className={`extra-card${state.go_fish ? " on" : ""}`}>
                  <Image src="/art/extra-fish.webp" width={240} height={240} sizes="84px" alt="" />
                  <span>
                    <b>Go Fish cards to print</b>
                    <small>Made from the words in their book.{" "}<a className="linkish" href="/word-cards" target="_blank" rel="noopener">See them</a>{GO_FISH.note && !hasCode && <em>{GO_FISH.note}</em>}</small>
                  </span>
                  <strong>{tag(GO_FISH.priceCents)}</strong>
                  <input type="checkbox" checked={state.go_fish} onChange={(e) => update("go_fish", e.target.checked)} />
                </label>
                <label className={`extra-card${state.digital_copy ? " on" : ""}`}>
                  
                  <span>
                    <b>A digital copy</b>
                    <small>Read it on a phone or tablet.</small>
                  </span>
                  <strong>{tag(DIGITAL_COPY.priceCents)}</strong>
                  <input type="checkbox" checked={state.digital_copy} onChange={(e) => update("digital_copy", e.target.checked)} />
                </label>
                <label className={`extra-card${state.parent_read_along ? " on" : ""}`}>
                  
                  <span>
                    <b>A grown-up line</b>
                    <small>A second line on each page for you to read aloud.{" "}<button type="button" className="linkish" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowReadAlongInfo(true); }}>How it works</button></small>
                  </span>
                  <strong>{tag(READ_ALONG.priceCents)}</strong>
                  <input type="checkbox" checked={state.parent_read_along} onChange={(e) => update("parent_read_along", e.target.checked)} />
                </label>
                <label className={`extra-card${state.coloring_book ? " on" : ""}`}>
                  <Image src="/art/extra-coloring.webp" width={240} height={240} sizes="84px" alt="" />
                  <span>
                    <b>A matching coloring book</b>
                    <small>24 big pages about them and what they love, printed and mailed.{bookCount === 3 && " One for the set."}{" "}<button type="button" className="linkish" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowColoring(true); }}>See pages</button>{COLORING_BOOK.note && !hasCode && <em>{COLORING_BOOK.note}</em>}</small>
                  </span>
                  <strong>{tag(COLORING_BOOK.priceCents)}</strong>
                  <input type="checkbox" checked={state.coloring_book} onChange={(e) => update("coloring_book", e.target.checked)} />
                </label>
              </div>
            </div>
          )}

          {step === 3 && <>
            {problem("agree")}
            <div className="agree agree-own">
              <label className="check-row">
                <input type="checkbox" checked={state.consent} onChange={(e) => update("consent", e.target.checked)} aria-required="true" />
                <span><strong>Yes, use these details to make this book.</strong> I&apos;m 18 or older, and I agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a> and the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span>
              </label>
              <p className="hint">
                We have kids too. We use what you share only for this book, and we show nothing publicly.{" "}
                <a href="/photo-policy" target="_blank" rel="noopener">How we use photos</a>
              </p>
            </div>
          </>}

          {error && !errorAt && <div className="notice error" role="alert">{error}</div>}

          {step === TOTAL_STEPS && <>
          {hasCode ? (
            <p className="code-ok" role="status"><span><strong>Your code works. This book is free.</strong> No payment needed.</span>
              <button type="button" className="linkish" onClick={() => { setCodeOk(false); setCodeOpen(false); update("friends_code", ""); }}>Remove</button></p>
          ) : codeOpen ? (
            <div className="code-box">
              <label>Your code
                <input value={state.friends_code} onChange={(e) => { update("friends_code", e.target.value); setCodeNote(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void tryCode(state.friends_code); } }} maxLength={40} autoComplete="off" autoCapitalize="characters" autoFocus />
              </label>
              <button type="button" className="button secondary" onClick={() => void tryCode(state.friends_code)}>Use code</button>
              {codeNote && <p role="status">{codeNote}</p>}
            </div>
          ) : (
            <p className="code-ask"><button type="button" className="linkish" onClick={() => setCodeOpen(true)}>Have a code?</button></p>
          )}
            {!isDigital && <p className="ship-line"><strong>Free US shipping.</strong> Allow about {SHIPS_WITHIN}.</p>}
          </>}

          <div className="step-nav">
            {step > 1 && (
              <button type="button" className="button secondary" onClick={back}>
                &larr; Back
              </button>
            )}
            {step < TOTAL_STEPS && (
              <button type="button" className="button primary" onClick={next} disabled={holding}>
                {holding ? "Looking at your photo..." : <>Next &rarr;</>}
              </button>
            )}
            {step === TOTAL_STEPS && (
              <button type="submit" className="button primary" disabled={submitting}>
                {submitting
                  ? hasCode ? "Placing your order..." : "Redirecting to checkout..."
                  : hasCode
                    ? "Place my free order"
                    : isSubscription
                      ? "Subscribe & checkout"
                      : EXTRAS_STEP && !picked3 ? `No thanks, go to payment, ${total}` : `Continue to payment, ${total}`}
              </button>
            )}
          </div>

          {step === TOTAL_STEPS && (
            <>
              <ul className="pay-promise">
                <li>We check every page before it prints.</li>
                {state.preview_first && <li>You get one free round of changes after you see the preview.</li>}
                <li>If we make a mistake, we fix it for free.</li>
                {photoCount > 0 && <li>Your photos stay private. We start deleting them two weeks after your book arrives.</li>}
              </ul>
              <p className="pay-note">Each book is personalized, so once we start, it can&apos;t be returned or refunded for other reasons. <a href="/guarantee" target="_blank" rel="noopener">How it works</a></p>
              <p className="pay-note">{hasCode ? "Nothing to pay with your code." : "Next: your mailing address and payment, on Stripe's safe page. Apple Pay works on iPhone."}</p>
            </>
          )}

          {asking === "photos" && <PhotoAgreement child={state.child_name.trim()} state={state} update={answer} onFiles={(f) => void handleFiles(f)} onMissing={() => { setError(signProblem(state)); setErrorAt("sign"); }} onDescribe={() => { setAsking(""); update("draw", "words"); }} onClose={() => setAsking("")} busy={signing || uploading} problem={problem("sign")} />}
          {(["person1", "person2"] as const).map((which) => {
            const p = state.extra_people.find((x) => x.slot === slotOf(which));
            return asking === which && p && <PhotoAgreement key={which} person child={p.name.trim()} state={p} update={(change) => setPerson(p.slot, change)} onFiles={(f) => void handleFiles(f, which)} onMissing={() => { setError(signPersonProblem(p.name, p)); setErrorAt("sign"); }} onDescribe={() => setAsking("")} onClose={() => setAsking("")} busy={signing || uploading} problem={problem("sign")} />;
          })}
          {asking === "theme_photos" && <ThingsAgreement state={state} update={answer} onFiles={(f) => void handleFiles(f, "theme_photos")} onMissing={() => { setError(signThingsProblem(state)); setErrorAt("things"); }} onClose={() => setAsking("")} busy={signing || uploading} problem={problem("things")} />}

          {showColoring && (
            <div className="modal-overlay" onClick={() => setShowColoring(false)} role="dialog" aria-modal="true" aria-label="About the coloring book">
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="modal-close" onClick={() => setShowColoring(false)} aria-label="Close">&times;</button>
                <h3 style={{ marginTop: 0 }}>Their own coloring book</h3>
                <Image src="/art/coloring-pages.webp" width={992} height={1272} alt="Sample coloring pages: a gingerbread house, words to match with pictures, a hat to trace and big sight words to color" style={{ width: "100%", height: "auto", borderRadius: 10, marginBottom: 14 }} />
                <p>24 big pages about {state.child_name.trim() || "your child"} and what they love: pictures to color, two mazes, tracing, matching, and sight words, at the same reading level as the book.{bookCount === 3 && " One coloring book for the set."}</p>
                <p>8.5 by 11 inches, black and white. It comes with the book or in its own envelope.</p>
                <button type="button" className="button primary" onClick={() => { update("coloring_book", true); setShowColoring(false); }} style={{ marginTop: 8 }}>{state.coloring_book ? "Got it" : `Add it for ${tag(COLORING_BOOK.priceCents)}`}</button>
              </div>
            </div>
          )}

          {showReadAlongInfo && (
            <div className="modal-overlay" onClick={() => setShowReadAlongInfo(false)} role="dialog" aria-modal="true" aria-label="About the grown-up line">
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="modal-close" onClick={() => setShowReadAlongInfo(false)} aria-label="Close">&times;</button>
                <h3 style={{ marginTop: 0 }}>The grown-up line</h3>
                <p>Each page gets one extra line, smaller and in italics, for you to read aloud. It uses richer words and tells more of the story. Your child reads their own simple line.</p>
                <p>It&apos;s optional, and it never changes the words your child reads.</p>
                <button type="button" className="button primary" onClick={() => setShowReadAlongInfo(false)} style={{ marginTop: 8 }}>Got it</button>
              </div>
            </div>
          )}
        </form>
      </main>

      <aside className="order-summary early" aria-label="Order summary">
        <div className="order-summary-card">
          <p className="summary-eyebrow">Your order</p>
          {bookToggle("side")}
          <h3 className="summary-product">{product.name}</h3>
          <p className="summary-price">
            {hasCode ? "Free" : extras.cents ? total : product.priceLabel}
          </p>
          {extras.rows.map((r) => (
            <p key={r.name} className="summary-billed">+ {hasCode ? "" : `${money(r.cents * r.quantity)} `}{r.name === GO_FISH.name ? r.name : r.name.toLowerCase()}{r.quantity > 1 && ` x${r.quantity}`}
              {r.name === DIGITAL_COPY.name && <> <button type="button" className="linkish" onClick={() => update("digital_copy", false)}>Remove</button></>}
              {([[COLORING_BOOK.name, "coloring_book"], [GO_FISH.name, "go_fish"], [FUN_PACK.name, "fun_pack"]] as const).map(([name, key]) => r.name === name && <span key={key}> <button type="button" className="linkish" onClick={() => update(key, false)}>Remove</button></span>)}
              {r.name === READ_ALONG.name && <> <button type="button" className="linkish" onClick={() => update("parent_read_along", false)}>Remove</button></>}
            </p>
          ))}
          {product.cadence !== "one_time" && <p className="summary-billed">First season $89, then $69 each season · cancel any time</p>}
          {product.perBookLabel && !hasCode && <p className="summary-per">{product.perBookLabel}</p>}
          {hardcoverLink}
          <hr />
          {state.child_name && (
            <p className="summary-row"><strong>For:</strong> {state.child_name}{state.child_age && `, age ${state.child_age}`}</p>
          )}
          {state.reading_level && state.reading_level !== NOT_SURE_LEVEL && (
            <p className="summary-row"><strong>Level:</strong> {state.reading_level.split(" — ")[0]}</p>
          )}
          {bookCount === 1 && topics[0] && <p className="summary-row"><strong>About:</strong> {topics[0]}</p>}
          {bookCount === 3 && topics.map((t, i) => <p key={i} className="summary-row"><strong>Book {i + 1}:</strong> {t || <a href="#loves" onClick={(e) => { e.preventDefault(); goToTopic(i); }}>Pick a topic</a>}</p>)}
          {lessonText(state.lesson, state.lesson_note) && (
            <p className="summary-row"><strong>Lesson:</strong> {lessonText(state.lesson, state.lesson_note)}</p>
          )}
          {photoCount > 0 && (
            <p className="summary-row"><strong>Photos:</strong> {photoCount} attached</p>
          )}
          {!isDigital && <p className="summary-shipping"><span aria-hidden="true">&#10004;</span> Free: US shipping, and a gift message inside the book</p>}
          {!isDigital && <p className="summary-row">Made to order. Allow about {SHIPS_WITHIN}.</p>}
        </div>
      </aside>
    </div>
  );
}
