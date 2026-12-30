// The one reminder for a family that starts an order and doesn't finish. Who gets it, and what it says.
// This file sends nothing. app/api/cron/abandoned does the sending, once each morning.
//
//   Started           finished the first screen of the order form (name, age, what they love, email) and left
//   Pending payment   went all the way to the payment page and left. "Abandoned" is the same, a day later.
import { cleanName } from "@/lib/covers";
import type { AirtableOrder } from "@/lib/airtable";

export const STARTED = "Started";
export const NO_REMINDERS = "No reminders";
const UNFINISHED = new Set([STARTED, "Pending payment", "Abandoned"]);
const HOUR = 36e5, DAY = 24 * HOUR;
/** What someone typed on the first screen goes after this many days if they never order. The privacy page says so. */
export const KEEP_STARTED_DAYS = 30;

const text = (o: AirtableOrder, k: string) => String(o.fields?.[k] ?? "").trim();
const emailOf = (o: AirtableOrder) => text(o, "Parent email").toLowerCase();
const at = (o: AirtableOrder) => new Date(o.createdTime).getTime();
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 200 && /^[^@\s<>"']+@[^@\s<>"']+\.[^@\s<>"']+$/.test(v.trim());

/** Between an hour and two days old, never reminded, never asked us to stop, and nothing newer from the same person. */
export function mayRemind(o: AirtableOrder, all: AirtableOrder[], now: number): boolean {
  const email = emailOf(o), age = now - at(o);
  if (!UNFINISHED.has(text(o, "Status")) || !isEmail(email) || text(o, "Recovery sent") || !(age >= HOUR && age <= 2 * DAY)) return false;
  const others = all.filter((x) => x.id !== o.id && emailOf(x) === email);
  if ([o, ...others].some((x) => text(x, NO_REMINDERS))) return false;
  // They came back and ordered, or started again. Only the newest one counts.
  if (others.some((x) => at(x) >= at(o) && text(x, "Status") !== "Cancelled")) return false;
  // One reminder per person every 60 days, however many times they start.
  return !others.some((x) => text(x, "Recovery sent") && now - new Date(text(x, "Recovery sent")).getTime() < 60 * DAY);
}

/** A first screen nobody came back to. Someone who said "no reminders" stays on that list, with everything else taken off. */
export function staleStart(o: AirtableOrder, now: number): "delete" | "clear" | null {
  if (text(o, "Status") !== STARTED || !(now - at(o) >= KEEP_STARTED_DAYS * DAY)) return null;
  if (!text(o, NO_REMINDERS)) return "delete";
  return text(o, "Child name") ? "clear" : null;
}
export const CLEARED = { "Child name": "", Age: null, Pronouns: "", "Theme 1": "", "Theme 2": "", "Theme 3": "", "Came from": "", Product: "" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The small print every reminder carries: why they got it, how to stop it, and where we are. */
export const reminderFooter = (stop: string, address: string) =>
  `<p style="max-width:520px;margin:16px auto 0;font-size:13px;line-height:1.5;color:#565a63;text-align:center">You're getting this because you started an order at customlearntoread.com.<br><a href="${esc(stop)}" style="color:#565a63">Don't send me reminders</a>${address ? `<br>Custom Learn to Read, ${esc(address)}` : ""}</p>`;

/** For someone who left after the first screen. Only the child's name goes in, tidied the way we'd print it on a cover, so nobody can use
 * this email to send their own words to a stranger. */
export function startedEmail(o: { child: string; several: boolean; link: string; stop: string; address: string }): { subject: string; html: string; text: string } {
  const child = cleanName(o.child).trim(), own = child ? `${child}'s` : "Your child's", book = o.several ? "books" : "book";
  const p = "font-size:17px;line-height:1.55;margin:0 0 16px;color:#1b1d22";
  const head = `${own} ${book} ${o.several ? "are" : "is"} waiting`;
  const lines = [`You started ${child ? own : "a"} ${book} but didn't finish. We saved what you told us, so you can pick up where you left off.`, "It only takes a few more minutes. You can add photos, or just describe how they look."];
  const after = "Questions? Reply to this email. We read every one. This is the only reminder we'll send.";
  return {
    subject: `${own} ${book} ${o.several ? "aren't" : "isn't"} finished yet`,
    html: `<!doctype html><html><body style="margin:0;background:#ffffff"><div style="background:#edf4fc;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"><div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px"><h1 style="font-size:27px;line-height:1.2;margin:0 0 14px;color:#1b1d22">${esc(head)}</h1>${lines.map((t) => `<p style="${p}">${esc(t)}</p>`).join("")}<p style="margin:0 0 22px;text-align:center"><a href="${esc(o.link)}" style="display:inline-block;background:#1a5fb4;color:#ffffff;text-decoration:none;font-weight:700;font-size:18px;padding:15px 26px;border-radius:999px">Finish ${esc(child ? own : "the")} ${book}</a></p><p style="${p}">${esc(after)}</p><p style="${p};margin:0">Thor and Lydia<br>Custom Learn to Read</p></div>${reminderFooter(o.stop, o.address)}</div></body></html>`,
    text: [head, ...lines, `Finish here: ${o.link}`, after, "Thor and Lydia\nCustom Learn to Read", `No more reminders: ${o.stop}`, o.address && `Custom Learn to Read, ${o.address}`].filter(Boolean).join("\n\n"),
  };
}
