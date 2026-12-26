// Sends the "you forgot something" emails. Server only.
import { getOrderRecord, updateOrderRecord, type AirtableOrder } from "@/lib/airtable";
import { signTag } from "@/lib/auth";
import { cleanName } from "@/lib/covers";
import { COL, couponEnds } from "@/lib/peek";
import { COVER_CID, couponEmail, firstEmail, type PeekEmail } from "@/lib/peekEmails";
import { parsePhotoRef } from "@/lib/photos";
import { readPhoto } from "@/lib/photoStore";

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com").replace(/\/+$/, "");
export const owners = () => (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
/** Only the live site writes to families. Every test copy writes to us instead. */
export const isLive = () => process.env.VERCEL_ENV === "production";

export async function sendMail(to: string[], mail: PeekEmail, cover?: Buffer | null, stop?: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email isn't set up.");
  if (!to.length) throw new Error("There's nobody to send it to.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.FROM_EMAIL || "orders@customlearntoread.com", to, reply_to: owners()[0], subject: mail.subject, html: mail.html, text: mail.text,
      ...(cover ? { attachments: [{ filename: "cover.jpg", content: cover.toString("base64"), content_type: "image/jpeg", content_id: COVER_CID }] } : {}),
      ...(stop ? { headers: { "List-Unsubscribe": `<${stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`The email didn't send (${res.status}). ${(await res.text().catch(() => "")).slice(0, 160)}`);
}

export async function links(id: string, exp: number) {
  const site = siteUrl(), [keep, offer, stop] = await Promise.all([signTag(id, "resume"), signTag(`${id}.${exp}`, "set-offer"), signTag(id, "no-reminders")]);
  const back = `${site}/api/resume?id=${encodeURIComponent(id)}&s=${keep}`;
  return { keep: back, set: `${back}&until=${exp}&offer=${offer}`, stop: `${site}/api/no-reminders?id=${encodeURIComponent(id)}&s=${stop}` };
}

export const coverOf = async (o: AirtableOrder): Promise<Buffer | null> => {
  const ref = parsePhotoRef(o.fields[COL.cover]);
  return ref ? readPhoto(ref) : null;
};

/** Writes the send date first and checks it was saved, so a missing column or a second run can't send the same email twice. */
async function claim(id: string, col: string, expectEmpty = true): Promise<void> {
  const before = await getOrderRecord(id);
  if (!before || (expectEmpty && before.fields[col])) throw new Error("That one was already sent.");
  const stamp = new Date().toISOString();
  await updateOrderRecord(id, { [col]: stamp });
  const after = await getOrderRecord(id);
  if (!after?.fields[col]) throw new Error(`Airtable has no "${col}" column, so nothing was sent.`);
}

export async function sendStep(o: AirtableOrder, which: "first" | "coupon", now: number): Promise<void> {
  const exp = couponEnds(now), to = String(o.fields["Parent email"] || "").trim(), url = await links(o.id, exp), cover = await coverOf(o);
  const common = { child: cleanName(String(o.fields["Child name"] || "")), product: String(o.fields["Product"] || ""), stop: url.stop, cover: !!cover };
  const mail = which === "first" ? firstEmail({ ...common, button: url.keep }) : couponEmail({ ...common, button: url.set, keep: url.keep, exp });
  const col = which === "first" ? COL.first : COL.second;
  await claim(o.id, col);
  try {
    if (isLive()) await sendMail([to], mail, cover, url.stop);
    else await sendMail(owners(), { ...mail, subject: `[Test] ${mail.subject}` }, cover);
  } catch (e) {
    await updateOrderRecord(o.id, { [col]: "" }).catch(() => {});
    throw e;
  }
}

/** Both emails with a picture, sent to us only. Uses no order and saves nothing. */
export async function sendSamples(child: string, product: string, cover: Buffer | null, now: number): Promise<number> {
  const order = `${siteUrl()}/order`, common = { child: cleanName(child), product, stop: siteUrl(), cover: !!cover };
  const mails = [firstEmail({ ...common, button: order }), couponEmail({ ...common, button: order, keep: order, exp: couponEnds(now) })];
  for (const m of mails) await sendMail(owners(), { ...m, subject: `[Test] ${m.subject}` }, cover);
  return owners().length;
}
