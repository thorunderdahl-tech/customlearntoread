"use client";

import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { DIGITAL_COPY, FOR_SALE, SHIPS_WITHIN, type ProductId } from "@/lib/products";
import { LESSONS, lessonText } from "@/lib/lessons";
import type { Look } from "@/lib/photoLook";

type LookKey = "hair" | "eyes" | "skin_tone" | "glasses" | "clothing" | "photo_note";
const LOOK_KEYS: LookKey[] = ["hair", "eyes", "skin_tone", "glasses", "clothing", "photo_note"];

type FormState = {
  product: ProductId;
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
  photos: string[];
  photo_note: string;
  preview_first: boolean;
  digital_copy: boolean;
  /** Words we filled in from the photo. A box is only refilled while it still holds these. */
  from_photo: Partial<Record<LookKey, string>>;
  theme_photos: string[];
  loves: string;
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
  friends_code: string;
  consent: boolean;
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
const LEVEL_STRINGS = [
  "",
  "Level 1 — Tiny Reader · brand-new reader · “Pip is big.”",
  "Level 2 — Beginner Reader · very early reader · “Up with the sand!”",
  "Level 3 — Growing Reader · “Maya gave the puck a soft tap.”",
  "Level 4 — Confident Reader · “June used it to make a batch of tiny pancakes.”",
];
const NOT_SURE_LEVEL = "Not sure — we'll match their age";

const initial: FormState = {
  product: "paperback_set",
  parent_name: "",
  parent_email: "",
  child_name: "",
  child_age: "",
  reading_level: NOT_SURE_LEVEL,
  parent_read_along: false,
  pronouns: "",
  hair: "",
  eyes: "",
  skin_tone: "",
  glasses: "",
  clothing: "",
  look_notes: "",
  photos: [],
  photo_note: "",
  preview_first: false,
  digital_copy: false,
  from_photo: {},
  theme_photos: [],
  loves: "",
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
  friends_code: "",
  consent: false,
};

// Draft persistence: a customer who reaches Stripe checkout and cancels (or
// closes the tab) keeps everything they typed. Cleared on the success page
// (which uses the same literal key in ClearDraft.tsx).
const DRAFT_KEY = "clr_order_draft_v2";
const MAX_PHOTO_BYTES = 30 * 1024 * 1024; // shrunk on the phone before it is sent

const TOTAL_STEPS = 2;
const STEP_TITLES = ["Your child", "Your book"];
const IDEAS = ["Dinosaurs", "Princesses", "Sports", "Animals", "Trucks", "Space", "Superheroes", "Camping", "Family", "Music", "Art", "Building"];

/** "Hockey, dogs and Grandma" becomes up to three story themes. Anything past that rides along as a detail. */
export function splitLoves(t: string): string[] {
  return t.split(/,|;|\n|\s+(?:and|&)\s+/i).map((x) => x.trim().replace(/[.!]+$/, "")).filter(Boolean);
}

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

export default function OrderForm() {
  const params = useSearchParams();
  const [state, setState] = useState<FormState>(initial);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPhotoInfo, setShowPhotoInfo] = useState(false);
  const [showReadAlongInfo, setShowReadAlongInfo] = useState(false);
  const [editLook, setEditLook] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Reading the photo: idle, waiting, done, or failed (they can still type).
  const [reading, setReading] = useState<"idle" | "waiting" | "done" | "failed">("idle");
  const [people, setPeople] = useState<Look[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const readingUrl = useRef("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const themeFileInputRef = useRef<HTMLInputElement>(null);

  const draftLoadedRef = useRef(false);
  // True once the parent explicitly picks a level in the dropdown — the optional
  // level-helper question must never overwrite an explicit choice.
  const manualLevelPick = useRef(false);

  // On mount: restore any saved draft, then let an explicit ?plan= override
  // the product choice. Runs once.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft && typeof draft === "object") {
          setState((s) => ({
            ...s,
            ...draft,
            photos: Array.isArray(draft.photos) ? draft.photos : [],
            theme_photos: Array.isArray(draft.theme_photos) ? draft.theme_photos : [],
            from_photo: draft.from_photo && typeof draft.from_photo === "object" ? draft.from_photo : {},
            product: FOR_SALE.some((p) => p.id === draft.product) ? draft.product : s.product,
          }));
          // A restored draft with an explicit level counts as a manual pick.
          if (draft.reading_level && draft.reading_level !== NOT_SURE_LEVEL) manualLevelPick.current = true;
        }
      }
    } catch {
      // Corrupt or unavailable storage — start fresh.
    }
    // Picks made on the home page a moment ago: a name, something they love, or a book.
    let picked: { child?: string; love?: string; plan?: string } = {};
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
        loves: picked.love && !s.loves.toLowerCase().includes(picked.love.toLowerCase()) ? [s.loves.trim(), picked.love].filter(Boolean).join(", ") : s.loves,
      }));
    }
    const plan = picked.plan || params.get("plan");
    if (plan && FOR_SALE.some((p) => p.id === plan)) {
      setState((s) => ({ ...s, product: plan as ProductId }));
    }
    // SEO landing pages (/personalized-book-for/[name]) link here with ?child=.
    // Prefill the child's name unless the visitor already typed one (draft wins).
    const child = params.get("child");
    if (child && child.trim()) {
      setState((s) => (s.child_name.trim() ? s : { ...s, child_name: child.trim() }));
    }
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
  const withCopy = state.digital_copy && !isSubscription && !isDigital;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((s) => ({ ...s, [key]: value }));
  }

  async function uploadPhoto(file: File) {
    const small = await shrink(file);
    if (small.size > 4 * 1024 * 1024) throw new Error("That photo is too large. Please try a smaller one, or a JPG.");
    const fd = new FormData();
    fd.append("file", small, "photo.jpg");
    const res = await fetch("/api/photo", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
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

  async function handleFiles(files: FileList | null, target: "photos" | "theme_photos" = "photos") {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const remaining = 3 - state[target].length;
      const toUpload = Array.from(files).slice(0, remaining);
      for (const file of toUpload) {
        if (!file.type.startsWith("image/")) {
          throw new Error(`"${file.name}" isn't an image — please choose a photo.`);
        }
        if (file.size > MAX_PHOTO_BYTES) {
          throw new Error(`"${file.name}" is too large. Please use a smaller photo.`);
        }
      }
      const urls: string[] = [];
      for (const file of toUpload) {
        const url = await uploadPhoto(file);
        urls.push(url);
      }
      setState((s) => ({ ...s, [target]: [...s[target], ...urls] }));
      if (target === "photos" && !state.photos.length && urls[0]) void readPhoto(urls[0]);
    } catch (e: any) {
      setError(e?.message || "Photo upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (themeFileInputRef.current) themeFileInputRef.current.value = "";
    }
  }

  function removePhoto(idx: number, target: "photos" | "theme_photos" = "photos") {
    const gone = state[target][idx];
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

  const hasCode = !!state.friends_code.trim() && !isSubscription;
  const looks = [state.hair, state.eyes, state.skin_tone, state.glasses, state.clothing].filter((x) => x.trim());

  function validateStep(s: number): string | null {
    const child = state.child_name.trim();
    if (s === 1) {
      if (uploading) return "One moment, your photo is still uploading.";
      if (!child) return "Please add your child's first name.";
      if (!/\d/.test(state.child_age)) return "Please add their age.";
      if (people.length > 1 && picked === null && !state.photo_note.trim()) return `Please tap which one is ${child}.`;
      if (!state.photos.length && !state.hair.trim() && !state.look_notes.trim())
        return `Please add a photo of ${child}, or tell us how they look.`;
      if (!splitLoves(state.loves).length) return `Please add something ${child} loves.`;
    }
    if (s === 2) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(state.parent_email.trim())) return "Please add your email.";
      if (hasCode && !isDigital) {
        if (!state.parent_name.trim()) return "Please add your name.";
        if (!state.shipping_street.trim() || !state.shipping_city.trim() || !state.shipping_state.trim() || !/^\d{5}/.test(state.shipping_zip.trim()))
          return "Please finish the mailing address.";
      }
      if (!state.consent) return "Please check the box about your photos and details.";
    }
    return null;
  }

  // Each step opens at the progress bar, not back up at the page heading.
  function toForm() {
    const top = document.querySelector(".order-layout")?.getBoundingClientRect().top ?? 0;
    window.scrollTo({ top: Math.max(0, window.scrollY + top - 84), behavior: "smooth" });
  }

  function next() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
    toForm();
  }

  function back() {
    setError(null);
    setStep((s) => Math.max(1, s - 1));
    toForm();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateStep(1) || validateStep(2);
    if (err) {
      setError(err);
      return;
    }
    setSubmitting(true);
    setError(null);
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
      const { from_photo: _notSent, loves, lesson, lesson_note, ...answers } = state;
      const themes = splitLoves(loves);
      const payload = {
        ...answers,
        lesson: lessonText(lesson, lesson_note),
        parent_name: hasCode ? state.parent_name : "",
        theme_1: themes[0] || "", theme_2: themes[1] || "", theme_3: themes[2] || "",
        special_details: [themes.slice(3).length ? `Also loves: ${themes.slice(3).join(", ")}` : "", state.special_details].filter(Boolean).join("\n"),
        digital_copy: withCopy, shipping_address, friends_code: isSubscription ? "" : state.friends_code };
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      if (data.url) window.location.href = data.url;
      else throw new Error("No checkout URL returned");
    } catch (err: any) {
      setError(err.message || "Checkout failed");
      setSubmitting(false);
    }
  }

  return (
    <div className="order-layout">
      <main className="order-main">
        <p className="step-count">Step {step} of {TOTAL_STEPS}: {STEP_TITLES[step - 1]}</p>

        <form onSubmit={handleSubmit} className="intake-form" noValidate>
          {step === 1 && (
            <div className="card">
              <h3 className="legend">Tell us about your child</h3>
              <div className="name-age">
                <label>
                  First name
                  <input type="text" value={state.child_name} autoComplete="off" onChange={(e) => update("child_name", e.target.value)} required aria-required="true" />
                </label>
                <label>
                  Age
                  <input type="text" inputMode="numeric" value={state.child_age} onChange={(e) => update("child_age", e.target.value)} maxLength={12} required aria-required="true" />
                </label>
              </div>

              <div className="photo-upload photo-first">
                <div className="photo-thumbs">
                  {state.photos.map((url, i) => (
                    <div key={url} className="photo-thumb">
                      <Image src={url} width={140} height={140} alt={`Reference photo ${i + 1}`} unoptimized />
                      <button type="button" className="photo-remove" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}>&times;</button>
                    </div>
                  ))}
                  {state.photos.length < 3 && (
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
                {reading === "waiting" && (
                  <p className="look-note waiting" role="status">Looking at the photo. This takes a few seconds, and you can keep going.</p>
                )}
                {reading === "failed" && (
                  <p className="look-note waiting" role="status">We couldn&apos;t read this photo, but we&apos;ll still use it to draw. Please describe them below.</p>
                )}
                {reading === "done" && people.length > 1 && (
                  <fieldset className="who-picker">
                    <legend>Which one is {state.child_name.trim() || "your child"}?</legend>
                    {people.map((p, i) => (
                      <button key={i} type="button" aria-pressed={picked === i} onClick={() => { setPicked(i); fillFrom(p, true); setError(null); }}>
                        {(p.where || p.clothing || `Person ${i + 1}`).replace(/^./, (c) => c.toUpperCase())}
                      </button>
                    ))}
                  </fieldset>
                )}
                {state.photos.length > 0 && reading !== "waiting" && people.length === 0 && (
                  <label>
                    Which one is {state.child_name.trim() || "your child"}? (only if the photo shows more than one person)
                    <input value={state.photo_note} onChange={(e) => update("photo_note", e.target.value)} placeholder="Front left, blue shirt" maxLength={200} />
                  </label>
                )}
                {looks.length > 0 && !editLook && (
                  <div className="look-note" role="status">
                    <span aria-hidden="true">&#10003;</span>
                    <span>
                      We&apos;ll draw: {looks.join("; ")}.{" "}
                      <button type="button" className="linkish" onClick={() => setEditLook(true)}>Change this</button>
                    </span>
                  </div>
                )}
                {!editLook && looks.length === 0 && reading !== "waiting" && (
                  <button type="button" className="linkish" onClick={() => setEditLook(true)}>
                    {state.photos.length ? "Describe how they look" : "No photo? Tell us how they look instead"}
                  </button>
                )}
                {!editLook && !state.photos.length && <p className="photo-upload-hint" style={{ marginTop: 10 }}>AI reads the photo and fills in how they look. We delete it two weeks after your book arrives.</p>}
              </div>

              {editLook && (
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

              <label>
                What do they love?
                <span className="hint">Up to three things. Details help, like a team or a pet&apos;s name.</span>
                <input type="text" value={state.loves} onChange={(e) => update("loves", e.target.value)} placeholder="Dinosaurs, soccer, our dog Bella" maxLength={200} required aria-required="true" />
              </label>
              <div className="idea-chips" aria-label="Ideas to add">
                {IDEAS.filter((x) => !state.loves.toLowerCase().includes(x.toLowerCase())).slice(0, 8).map((x) => (
                  <button key={x} type="button" onClick={() => update("loves", state.loves.trim() ? `${state.loves.trim().replace(/,$/, "")}, ${x.toLowerCase()}` : x)}>+ {x}</button>
                ))}
              </div>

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

              <fieldset className="pick-row">
                <legend>In the story, call them</legend>
                {[["he/him", "he"], ["she/her", "she"], ["they/them", "they"]].map(([v, t]) => (
                  <button key={v} type="button" aria-pressed={state.pronouns === v} onClick={() => update("pronouns", state.pronouns === v ? "" : v)}>{t}</button>
                ))}
              </fieldset>

              <details className="more">
                <summary>Add more details (optional)</summary>
                <label>
                  Reading level
                  <select value={state.reading_level} onChange={(e) => { manualLevelPick.current = e.target.value !== NOT_SURE_LEVEL; update("reading_level", e.target.value); }}>
                    <option>{NOT_SURE_LEVEL}</option>
                    {LEVEL_STRINGS.slice(1).map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label>
                  Names and details that matter
                  <textarea value={state.special_details} onChange={(e) => update("special_details", e.target.value)} rows={3} placeholder={"Our dog Bella is brown and loves tennis balls. His jersey number is 55. He calls his grandma Nana."} />
                </label>
              <div className="photo-upload">
                <p className="photo-upload-label">Photos of the things they love (optional, up to 3)</p>
                <p className="photo-upload-hint">A real pet, stuffed animal, person or place? Add a photo and we can draw that one.</p>
                <div className="photo-thumbs">
                  {state.theme_photos.map((url, i) => (
                    <div key={url} className="photo-thumb">
                      <Image src={url} width={140} height={140} alt={`Theme reference photo ${i + 1}`} unoptimized />
                      <button type="button" className="photo-remove" onClick={() => removePhoto(i, "theme_photos")} aria-label={`Remove theme photo ${i + 1}`}>&times;</button>
                    </div>
                  ))}
                  {state.theme_photos.length < 3 && (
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
                </div>
              </div>

                <label className="check-row">
                  <input type="checkbox" checked={state.parent_read_along} onChange={(e) => update("parent_read_along", e.target.checked)} />
                  <span>
                    Add a second line on each page for a grown-up to read aloud.{" "}
                    <button type="button" className="linkish" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowReadAlongInfo(true); }}>How it works</button>
                  </span>
                </label>
              </details>
            </div>
          )}

          {step === 2 && (
            <div className="card">
              <h3 className="legend">Pick {state.child_name.trim() ? `${state.child_name.trim()}'s` : "your"} book</h3>
              <div className="format-list">
                {FOR_SALE.map((p) => (
                  <label key={p.id} className={`format-row${state.product === p.id ? " checked" : ""}`}>
                    <input type="radio" name="product" value={p.id} checked={state.product === p.id} onChange={() => update("product", p.id)} />
                    <span className="name">{p.name}{p.bestValue && <em>Best value</em>}</span>
                    <strong>{p.priceLabel}</strong>
                  </label>
                ))}
              </div>

              {!isSubscription && !isDigital && (
                <label className="check-row addon-row">
                  <input type="checkbox" checked={state.digital_copy} onChange={(e) => update("digital_copy", e.target.checked)} />
                  <span>
                    <strong>Add a digital copy for ${DIGITAL_COPY.priceCents / 100}</strong>
                    <span className="hint" style={{ fontWeight: 400 }}>{DIGITAL_COPY.blurb}</span>
                  </span>
                </label>
              )}

              <label>
                Your email
                <input type="email" value={state.parent_email} autoComplete="email" inputMode="email" onChange={(e) => update("parent_email", e.target.value)} required aria-required="true" />
              </label>

              <details className="more">
                <summary>Gift message, notes or a code (optional)</summary>
                <label>
                  Gift message <span className="hint">Free. Printed at the front of the book.</span>
                  <input value={state.gift_message} onChange={(e) => update("gift_message", e.target.value)} placeholder="For Mia. Love, Grandma" maxLength={160} />
                </label>
                <label>
                  Anything else we should know?
                  <textarea value={state.other_notes} onChange={(e) => update("other_notes", e.target.value)} rows={2} placeholder="Needed by a certain date, how to say their name, sensory notes" />
                </label>
                <label className="check-row">
                  <input type="checkbox" checked={state.preview_first} onChange={(e) => update("preview_first", e.target.checked)} />
                  <span>
                    Show me two finished pictures first
                    <span className="hint" style={{ fontWeight: 400 }}>We&apos;ll wait for your answer before we make the rest, so the book takes longer.</span>
                  </span>
                </label>
                {!isSubscription && (
                  <label>
                    Friends &amp; family code
                    <input value={state.friends_code} onChange={(e) => update("friends_code", e.target.value)} maxLength={40} autoComplete="off" autoCapitalize="characters" />
                  </label>
                )}
              </details>

              {hasCode && !isDigital && (
                <div className="code-address">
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

              <label
                style={{
                  flexDirection: "row",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  fontWeight: 500,
                }}
              >
                <input
                  type="checkbox"
                  checked={state.consent}
                  onChange={(e) => update("consent", e.target.checked)}
                  style={{ width: "auto", marginTop: 4 }}
                  aria-required="true"
                />
                <span>
                  We have kids too. We use what you share only to make this book. Nothing is
                  shown publicly, and we delete your photos two weeks after the book arrives. I confirm
                  I have the right to use any photos I&apos;ve uploaded, including any photos of
                  children.{" "}
                  <button
                    type="button"
                    className="photo-info-link"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowPhotoInfo(true); }}
                  >
                    How we use your photos &rarr;
                  </button>
                </span>
              </label>
            </div>
          )}

          {error && <div className="notice error" role="alert">{error}</div>}

          <div className="step-nav">
            {step > 1 && (
              <button type="button" className="button secondary" onClick={back}>
                &larr; Back
              </button>
            )}
            {step < TOTAL_STEPS && (
              <button type="button" className="button primary" onClick={next}>
                Continue &rarr;
              </button>
            )}
            {step === TOTAL_STEPS && (
              <button type="submit" className="button primary" disabled={submitting}>
                {submitting
                  ? !isSubscription && state.friends_code.trim() ? "Placing your order..." : "Redirecting to checkout..."
                  : !isSubscription && state.friends_code.trim()
                    ? "Place my free order"
                    : isSubscription
                      ? "Subscribe & checkout"
                      : `Continue to payment, $${(product.priceCents + (withCopy ? DIGITAL_COPY.priceCents : 0)) / 100}`}
              </button>
            )}
          </div>

          {step === TOTAL_STEPS && (
            <>
              <p className="pay-note">{hasCode ? "Nothing to pay with your code." : "Next, Stripe takes your payment and mailing address safely. Apple Pay works too."}</p>
            </>
          )}

          {showPhotoInfo && (
            <div className="modal-overlay" onClick={() => setShowPhotoInfo(false)} role="dialog" aria-modal="true" aria-label="How we use your photos">
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="modal-close" onClick={() => setShowPhotoInfo(false)} aria-label="Close">&times;</button>
                <h3 style={{ marginTop: 0 }}>How we use your photos</h3>
                <p style={{ color: "var(--muted)" }}>Reference photos are optional. They help us make your book&apos;s characters look like your child and the things they love.</p>
                <p><strong>Your rights.</strong> Only upload photos you have the right to use, including any photos of children. Please don&apos;t upload photos that belong to someone else or that could harm or mislead others.</p>
                <p><strong>How we use them.</strong> We use your photos only to create your book — including using AI to describe how your child looks and to help create the illustrations. We don&apos;t sell them, share them for advertising, or use them for marketing.</p>
                <p><strong>How long we keep them.</strong> We keep them until two weeks after your book arrives, in case something needs fixing. Then we delete them.</p>
                <button type="button" className="button primary" onClick={() => setShowPhotoInfo(false)} style={{ marginTop: 8 }}>Got it</button>
              </div>
            </div>
          )}

          {showReadAlongInfo && (
            <div className="modal-overlay" onClick={() => setShowReadAlongInfo(false)} role="dialog" aria-modal="true" aria-label="About Parent Read-Along Lines">
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="modal-close" onClick={() => setShowReadAlongInfo(false)} aria-label="Close">&times;</button>
                <h3 style={{ marginTop: 0 }}>Parent Read-Along Lines</h3>
                <p>Every book is written so your child can read it themselves. Turn this on and each page gets one extra line &mdash; smaller and in italics &mdash; for you to read aloud. It uses richer words and tells a fuller story, while your child proudly reads their own simple line.</p>
                <p>Reading has two halves: sounding out words, and understanding language. Parent Read-Along Lines are a gentle way to support both at once &mdash; especially at the earliest levels, where a child&apos;s own text is necessarily simple. It&apos;s completely optional, and it never changes the words your child reads.</p>
                <p>Inside the book, a short note up front explains which line is which. After that, the two styles make it obvious.</p>
                <button type="button" className="button primary" onClick={() => setShowReadAlongInfo(false)} style={{ marginTop: 8 }}>Got it</button>
              </div>
            </div>
          )}
        </form>
      </main>

      <aside className={`order-summary${step === 1 ? " early" : ""}`} aria-label="Order summary">
        <div className="order-summary-card">
          <p className="summary-eyebrow">Your order</p>
          <h3 className="summary-product">{product.name}</h3>
          <p className="summary-price">
            {withCopy ? `$${(product.priceCents + DIGITAL_COPY.priceCents) / 100}` : product.priceLabel}
          </p>
          {withCopy && <p className="summary-billed">{product.priceLabel} + ${DIGITAL_COPY.priceCents / 100} digital copy</p>}
          {product.cadence !== "one_time" && <p className="summary-billed">First season $89, then $69 each season · cancel any time</p>}
          {product.perBookLabel && <p className="summary-per">{product.perBookLabel}</p>}
          <hr />
          {state.child_name && (
            <p className="summary-row"><strong>For:</strong> {state.child_name}{state.child_age && `, age ${state.child_age}`}</p>
          )}
          {state.reading_level && state.reading_level !== NOT_SURE_LEVEL && (
            <p className="summary-row"><strong>Level:</strong> {state.reading_level.split(" — ")[0]}</p>
          )}
          {state.loves.trim() && (
            <p className="summary-row"><strong>Loves:</strong> {state.loves}</p>
          )}
          {lessonText(state.lesson, state.lesson_note) && (
            <p className="summary-row"><strong>Lesson:</strong> {lessonText(state.lesson, state.lesson_note)}</p>
          )}
          {state.parent_read_along && (
            <p className="summary-row"><strong>Read-Along:</strong> Parent lines added</p>
          )}
          {(state.photos.length + state.theme_photos.length) > 0 && (
            <p className="summary-row"><strong>Photos:</strong> {state.photos.length + state.theme_photos.length} attached</p>
          )}
          {!isDigital && <p className="summary-shipping"><span aria-hidden="true">&#10004;</span> Free US shipping · Made to order. Please allow up to {SHIPS_WITHIN} for production before your order ships. Need it by a certain date? Tell us in the notes.</p>}
        </div>
      </aside>
    </div>
  );
}
