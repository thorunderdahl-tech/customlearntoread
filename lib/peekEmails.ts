// The two "you forgot something" emails. Change the words here.
import { COUPON_CENTS, couponSet, dollars, lastDay } from "@/lib/peek";
import { productByName } from "@/lib/products";

export type PeekEmail = { subject: string; html: string; text: string };
type Common = { child: string; product: string; button: string; stop: string; cover: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const P = "font-size:17px;line-height:1.55;margin:0 0 16px;color:#1b1d22";
/** The cover travels inside the email, so there is no public link to a picture of someone's child. */
export const COVER_CID = "cover";

function frame(o: { head: string; before: string[]; cover: boolean; alt: string; label: string; href: string; after: (string | { words: string; link: string; href: string })[]; stop: string }) {
  const para = (t: string | { words: string; link: string; href: string }) =>
    `<p style="${P}">${typeof t === "string" ? esc(t) : `${esc(t.words)} <a href="${esc(t.href)}" style="color:#1a5fb4;font-weight:700">${esc(t.link)}</a>`}</p>`;
  const html = `<!doctype html><html><body style="margin:0;background:#ffffff"><div style="background:#edf4fc;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"><div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px">
<h1 style="font-size:27px;line-height:1.2;margin:0 0 14px;color:#1b1d22">${esc(o.head)}</h1>
${o.before.map(para).join("\n")}
${o.cover ? `<p style="margin:4px 0 22px;text-align:center"><a href="${esc(o.href)}"><img src="cid:${COVER_CID}" width="300" alt="${esc(o.alt)}" style="width:300px;max-width:100%;height:auto;border:1px solid #d9dde3;border-radius:6px"></a></p>` : ""}
<p style="margin:0 0 22px;text-align:center"><a href="${esc(o.href)}" style="display:inline-block;background:#1a5fb4;color:#ffffff;text-decoration:none;font-weight:700;font-size:18px;padding:15px 26px;border-radius:999px">${esc(o.label)}</a></p>
${o.after.map(para).join("\n")}
<p style="${P};margin:0">Thor and Lydia<br>Custom Learn to Read</p>
</div><p style="max-width:520px;margin:16px auto 0;font-size:13px;line-height:1.5;color:#565a63;text-align:center">You're getting this because you started an order at customlearntoread.com.<br><a href="${esc(o.stop)}" style="color:#565a63">Don't send me reminders</a></p></div></body></html>`;
  const text = [o.head, ...o.before, `${o.label}: ${o.href}`, ...o.after.map((t) => (typeof t === "string" ? t : `${t.words} ${t.link}: ${t.href}`)), "Thor and Lydia\nCustom Learn to Read", `You're getting this because you started an order at customlearntoread.com. No more reminders: ${o.stop}`].join("\n\n");
  return { html, text };
}
const names = (child: string) => ({ who: child || "your child", own: child ? `${child}'s` : "your child's" });
const books = (product: string) => (/set of 3/i.test(product) ? "books" : "book");

/** The next day. No coupon: the picture does the asking. */
export function firstEmail(o: Common): PeekEmail {
  const { who, own } = names(o.child), b = books(o.product), price = productByName(o.product)?.priceLabel;
  return {
    subject: o.cover ? `You forgot something! ${own.replace(/^./, (c) => c.toUpperCase())} cover is ready` : `You forgot something! ${own.replace(/^./, (c) => c.toUpperCase())} ${b}`,
    ...frame({
      head: "You forgot something!",
      before: o.cover ? [`You started ${own} ${b} but didn't finish. We couldn't wait, so we drew the cover.`] : [`You started ${own} ${b} but didn't finish. We saved everything you told us.`],
      cover: o.cover, alt: `A first look at ${own} book cover`, label: `Finish ${own} ${b}${price ? `, ${price}` : ""}`, href: o.button,
      after: [
        `${o.cover ? "Next, we" : "We'll"} write a story just for ${who} and check every word against their reading level.`,
        `Everything you filled in is saved, so it only takes a minute. ${o.cover ? "This is a first look, and your order comes with one free round of changes." : "Shipping in the US is free."}`,
      ],
      stop: o.stop,
    }),
  };
}

/** Three days later, and the last one. The button carries the coupon, so there is no code to type. */
export function couponEmail(o: Common & { exp: number; keep: string }): PeekEmail {
  const { who, own } = names(o.child), { set, cents, singles } = couponSet(o.product), off = dollars(COUPON_CENTS);
  const f = frame({
    head: `${off} off a set of 3`,
    before: [o.cover ? `${own.replace(/^./, (c) => c.toUpperCase())} cover is still here. What if there were three?` : `What if ${who} had three books to read, not one?`],
    cover: o.cover, alt: `A first look at ${own} book cover`, label: `Get all 3 for ${dollars(cents)}`, href: o.button,
    after: [
      `That's three different stories starring ${who}, for ${dollars(cents)} instead of ${set.priceLabel}. Bought one at a time, they'd be ${dollars(singles)}.`,
      `The ${off} comes off when you tap the button, so there's no code to type. It works on the ${set.name.toLowerCase()} through ${lastDay(o.exp)}.`,
      ...(/set of 3/i.test(o.product) ? [] : [{ words: "Just want the one book?", link: `Finish ${own} book`, href: o.keep }]),
      "This is our last reminder.",
    ],
    stop: o.stop,
  });
  return { subject: `${off} off three books for ${who}`, ...f };
}
