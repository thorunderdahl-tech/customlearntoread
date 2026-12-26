// "You forgot something." When a family fills in the order form and leaves at the payment page, we draw their
// child on the cover and email it. Three days later, one last email has a coupon for a set of 3. Then we stop.
//
// This file decides who gets what and when. It sends nothing. See app/api/cron/abandoned for the sending,
// lib/peekEmails.ts for the words, and app/admin/covers for the page where Thor or Lydia approves a cover.
import { coverFor, type CoverArt, type Ink } from "@/lib/covers";
import { productById, productByName, type Product } from "@/lib/products";

type Order = { id: string; createdTime: string; fields: Record<string, any> };

/** Columns on the order. All five must exist in Airtable, or nothing is sent (see claim in the cron). */
export const COL = { cover: "Cover peek", asked: "Cover asked", first: "Recovery sent", second: "Coupon sent", stop: "No reminders" } as const;

const HOUR = 36e5, DAY = 24 * HOUR;
export const UNFINISHED = new Set(["Pending payment", "Abandoned"]);
export const COUPON_CENTS = 1000;
export const COUPON_DAYS = 7;

const text = (o: Order, k: string) => String(o.fields?.[k] ?? "").trim();
export const emailOf = (o: Order) => text(o, "Parent email").toLowerCase();
const at = (o: Order) => new Date(o.createdTime).getTime();

export type Step = "ask" | "plain" | "coupon";
/** What to do next about one unfinished order, or null for nothing. `all` is every order we have. */
export function nextStep(o: Order, all: Order[], now: number): Step | null {
  const email = emailOf(o), age = now - at(o);
  if (!UNFINISHED.has(text(o, "Status")) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || age < HOUR) return null;
  const theirs = all.filter((x) => emailOf(x) === email);
  if (theirs.some((x) => text(x, COL.stop))) return null;
  // They came back and ordered, or started again: only the newest unfinished order counts, and only if nothing was bought since.
  if (theirs.some((x) => x.id !== o.id && at(x) >= at(o) && text(x, "Status") !== "Cancelled")) return null;
  // One set of these emails per family every 60 days, however many times they start an order.
  if (theirs.some((x) => x.id !== o.id && text(x, COL.first) && now - new Date(text(x, COL.first)).getTime() < 60 * DAY)) return null;

  const first = new Date(text(o, COL.first)).getTime();
  if (!Number.isFinite(first)) {
    if (age > 3 * DAY) return null; // too late to be a reminder
    if (!text(o, COL.asked)) return text(o, "Reference photos") ? "ask" : "plain";
    return age >= DAY ? "plain" : null; // nobody got to the cover in time
  }
  if (text(o, COL.second)) return null;
  const since = now - first;
  return since >= 3 * DAY && since <= 6 * DAY ? "coupon" : null;
}

/** Families hear from us between 8 in the morning and 7 at night, Central time. */
export function daytime(now: number): boolean {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", hourCycle: "h23" }).format(now));
  return h >= 8 && h < 19;
}

/** The coupon runs through the end of the seventh day, Central time. */
export function couponEnds(now: number): number {
  const [h, m] = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).split(":").map(Number);
  return now + COUPON_DAYS * DAY + ((23 - h) * 60 + (59 - m)) * 6e4;
}

/** The set the coupon works on: the same kind of cover they picked. */
export function couponSet(productName: string): { set: Product; cents: number; singles: number } {
  const picked = productByName(productName), hard = /hardcover/i.test(picked?.name || productName);
  const set = productById(hard ? "hardcover_set" : "paperback_set")!, one = productById(hard ? "hardcover_single" : "paperback_single")!;
  return { set, cents: set.priceCents - COUPON_CENTS, singles: one.priceCents * 3 };
}
export const dollars = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
export const lastDay = (exp: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric" }).format(exp);

// ---- the drawing ----

const SCENES: Record<string, string> = {
  dinosaurs: "riding on the back of a big, friendly green dinosaur", hockey: "skating fast with a hockey stick, in a plain helmet and jersey with no team name",
  princesses: "hugging a small, friendly dragon, with a simple gold crown on", trucks: "sitting in the seat of a big yellow digger, one hand up in a wave",
  space: "in a white space suit with the helmet off, sitting on a small red rocket", soccer: "kicking a soccer ball, in a plain shirt with no team name",
  pets: "kneeling and holding a happy puppy", horses: "standing beside a small brown pony, one hand on its neck",
  football: "throwing a football, in a plain jersey with no team name", basketball: "jumping with a basketball, in a plain jersey with no team name",
  baseball: "running in a plain baseball cap and shirt with no team name", camping: "sitting by a small campfire with a tent close behind",
};

export type Title = [string, Ink][];
export const titleFor = (loves: string): Title => coverFor(loves)?.title ?? [["Has", "red"], ["Fun", "yellow"]];
/** Words typed by hand become a title: the first word red, the rest yellow. */
export function paint(words: string): Title {
  const [a = "", ...rest] = words.trim().replace(/\s+/g, " ").split(" ");
  return rest.length ? [[a, "red"], [rest.join(" "), "yellow"]] : [[a, "red"]];
}

export const lovesOf = (f: Record<string, any>) => ["Theme 1", "Theme 2", "Theme 3"].map((k) => String(f?.[k] || "").trim()).filter(Boolean).join(", ");

/** What to paste into ChatGPT, with the child's photos attached. The rules match the art desk's. */
export function drawingRequest(f: Record<string, any>): string {
  const g = (k: string) => String(f?.[k] || "").replace(/\s+/g, " ").trim().slice(0, 200);
  const loves = lovesOf(f), cover: CoverArt | undefined = coverFor(loves);
  const looks = [["Hair", g("Hair")], ["Eyes", g("Eyes")], ["Skin", g("Skin tone")], ["Glasses or other things they wear", g("Glasses / accessories")], ["Clothes", g("Clothing")], ["Also", g("Look notes")], ["Which one is the child", g("Photo subject")]].filter(([, v]) => v);
  const age = Number.parseInt(g("Age"), 10), heads = !age || age >= 8 ? (age ? "5.5 to 6" : "about 5") : age <= 4 ? "4.5" : "5";
  return [
    "Draw one picture for the front of a children's book. Use the attached photos to make the child look like this real child.",
    `The picture: the child ${cover ? SCENES[cover.key] : `happily doing this: ${loves || "reading a book"}`}. Head to toe, smiling, facing us.`,
    `Tall picture, 2 wide by 3 high. Leave the top third completely empty and white, because we add the title there. Plain pure white background, no scenery, no frame. Nothing cut off at an edge.`,
    "The face: use this child's own brows, eyes, nose, mouth, cheeks, chin, ears and hairline from the photo. Don't swap in a standard cartoon face. A parent should know their child from across the room, and nobody should think it's a photo.",
    "The paint: simple storybook paint with light colored-pencil grain and one soft colored outline. Flat skin with one darker tone and a soft blush. Hair in ten to twenty painted clumps, no single strands. Clothes in flat color with a few fold lines. Animals and things are just as simple as the child.",
    `The body: ${heads} heads tall${age ? `, a real ${age}-year-old's build` : ""}. Five fingers on each hand. Hair and skin in their true daylight colors.`,
    "No words, letters, numbers, logos or team names anywhere.",
    ...(looks.length ? [`What the family told us:\n${looks.map(([k, v]) => `- ${k}: ${v}`).join("\n")}`] : []),
  ].join("\n\n");
}
