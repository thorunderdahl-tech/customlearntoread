import { extrasFrom, FUN_PACK, GO_FISH, money, SHIPPING_NOTE } from "@/lib/products";
import { cardsLink, packLink, wordLists } from "@/lib/wordCards";
import { signedBy } from "@/lib/photoConsent";

/** Every email a family can get. The first goes out by itself. The rest are written and waiting on the
 * order page, where Thor or Lydia can read, change and send them. Edit the words here. */
export type EmailKind = "received" | "photo" | "question" | "preview" | "delay" | "shipped" | "arrived" | "digital" | "sorry" | "cards" | "pack";
export type EmailDraft = { kind: EmailKind; label: string; when: string; subject: string; body: string };

type Fields = Record<string, any>;
const get = (f: Fields, k: string) => String(f?.[k] ?? "").trim();
const first = (t: string) => t.split(/\s+/)[0] || "";

export function emailDrafts(f: Fields): EmailDraft[] {
  const child = get(f, "Child name") || "your child";
  const own = get(f, "Child name") ? `${child}'s` : "your child's";
  const hi = first(get(f, "Parent name")) ? `Hi ${first(get(f, "Parent name"))},` : "Hi there,";
  const several = /set of 3/i.test(get(f, "Product"));
  const book = several ? "books" : "book";
  const track = get(f, "Tracking link");
  // Paid printables. The server adds the order's id and key (see withPrintKey), so only an order that bought them has a working link.
  const bought = extrasFrom(get(f, "Add-ons"));
  const paid = { id: get(f, "Order id"), key: get(f, "Print key") };
  const loves = ["Theme 1", "Theme 2", "Theme 3"].map((k) => get(f, k)).filter(Boolean).join(", ");
  const pack = bought.funPack ? packLink(get(f, "Child name") || "My", loves, paid) : "";
  // One Go Fish link for each book, once its word list is on the order.
  const decks = bought.goFish ? wordLists(String(f?.["Book words"] ?? ""), several).map((w) => cardsLink(get(f, "Child name") || "My", w, paid)) : [];
  // One order's own page of extras. Only the order's key opens it.
  const more = paid.id && paid.key ? `https://customlearntoread.com/order/extras?o=${paid.id}&k=${paid.key}` : "";
  const toPrint = [!bought.funPack && `a fun pack to print (${money(FUN_PACK.priceCents)})`, !bought.goFish && `Go Fish cards with the words in the ${book} (${money(GO_FISH.priceCents)})`].filter(Boolean) as string[];
  const cards = decks.map((u, i) => (decks.length > 1 ? `Book ${i + 1}: ${u}` : u)).join("\n\n");
  const bye = "Thank you,\nThor and Lydia\nCustom Learn to Read";
  const looksFirst = get(f, "Preview first") === "Yes";
  const steps = [
    `We write the story and check every word against ${own} reading level.`,
    ...(looksFirst
      ? [`We draw ${own} character and email you a preview, like you asked. Reply and tell us if it looks like ${child}. You get one free round of changes, so please tell us everything at once.`, "Once you say yes, we draw the book and check every page."]
      : [`We draw ${child} into it and check every page.`]),
    "We print it and mail it to you.",
  ];
  const signed = signedBy(get(f, "Consent record")); // only when photos came with the order
  const photoLine = signed
    ? `Your photo agreement was signed by ${signed}. You can read it any time: https://customlearntoread.com/photo-policy. We keep your photos until two weeks after ${own} ${book} arrive${several ? "" : "s"}, then we delete our copies.\n\n`
    : "";
  const out: EmailDraft[] = [
    {
      kind: "received", label: "We got your order", when: "Sent by itself after payment",
      subject: `We're making ${own} ${book}`,
      body: `${hi}\n\nThank you! We have everything we need to start ${own} ${book}.\n\nHere's what happens next:\n\n${steps.map((x, n) => `${n + 1}. ${x}`).join("\n")}\n\n${SHIPPING_NOTE}${looksFirst ? " Time spent waiting for your answer adds to that." : ""}\n\n${pack ? `Your fun pack is ready to print now, with a card to hand over while we make the ${book}: ${pack}\n\n` : ""}${bought.goFish ? `Your Go Fish cards use the words in ${own} story, so we'll email them when the ${book} ship${several ? "" : "s"}.\n\n` : ""}${more ? `Want to add something? You can still get ${toPrint.length ? `${toPrint.join(", ")} and more` : "a few extras"} here: ${more}\n\n` : ""}We'll email you when it ships. If you need to change anything, just reply to this email.\n\n${photoLine}${bye}`,
    },
    {
      kind: "photo", label: "Ask for better photos", when: "When we can't see their face well",
      subject: `A few more photos of ${child}?`,
      body: `${hi}\n\nWe're getting ready to draw ${child}, and we want to get it right. Could you reply with a few more photos?\n\nThese three work best:\n\n- A big smile\n- Face to the camera, in good light\n- Head to toe, standing up\n\nRecent photos are best, with no hat or sunglasses. Please crop out anyone else.\n\nWe need a parent or guardian's OK for these too. If you agree, copy this into your reply and add your full name:\n\n\"I'm 18 or older and this child's parent or legal guardian. The child doesn't live in Illinois or Washington, and I'm not sending these from there. I agree to the photo agreement at customlearntoread.com/photo-policy for these photos.\"\n\nIf the child does live in Illinois or Washington, please don't send photos. Tell us how they look instead, and we'll draw from that.\n\nAs soon as we hear from you, we'll get back to work on ${own} ${book}.\n\n${bye}`,
    },
    {
      kind: "question", label: "Ask a question", when: "When something in the order isn't clear",
      subject: `A quick question about ${own} ${book}`,
      body: `${hi}\n\nWe're working on ${own} story and have one quick question:\n\n[Type your question here]\n\nJust reply to this email and we'll keep going.\n\n${bye}`,
    },
    {
      kind: "preview", label: "A preview of the character", when: "Only if they asked to approve the character first",
      subject: `A first look at ${own} character`,
      body: `${hi}\n\nHere's how we're drawing ${child}:\n\n[Paste the picture link here]\n\nDoes this look like ${child}? If it does, just reply "Looks great" and we'll make the book. If something is off, tell us everything you'd like changed in one reply. Your book comes with one free round of changes. We'll make them, then draw the rest.\n\n${bye}`,
    },
    {
      kind: "delay", label: "It's taking longer", when: "When we'll miss the date we promised",
      subject: `${own.replace(/^./, (c) => c.toUpperCase())} ${book} will take a little longer`,
      body: `${hi}\n\nWe're sorry. ${own.replace(/^./, (c) => c.toUpperCase())} ${book} will take longer than we told you, because [the reason]. We now expect to ship by [date].\n\nWe would rather take the extra time than send you something we aren't proud of. If you need it by a certain day, or would like to cancel for a full refund, just reply and we'll take care of it.\n\n${bye}`,
    },
    {
      kind: "shipped", label: "It shipped", when: "Sent when you tap “It shipped”",
      subject: `${own.replace(/^./, (c) => c.toUpperCase())} ${book} ${several ? "are" : "is"} on the way`,
      body: `${hi}\n\n${own.replace(/^./, (c) => c.toUpperCase())} ${book} left the printer and ${several ? "are" : "is"} headed to you.${track ? `\n\nTrack the package: ${track}` : ""}\n\nFor the first read, let ${child} go slowly and sound out each word. At the back there's a list of words to read, and five stars to color, one for each time ${child} reads it.\n\n${cards ? `Here are your Go Fish cards to print. Every word on them is in the story:\n\n${cards}\n\n` : ""}${more && toPrint.length ? `Want something to do while you wait? You can add ${toPrint.join(" and ")} here: ${more}\n\n` : ""}If anything isn't right when it arrives, reply to this email and we'll fix it.\n\n${bye}`,
    },
    {
      kind: "arrived", label: "How did it go?", when: "About a week after it arrives",
      subject: `How did ${child} like the ${book}?`,
      body: `${hi}\n\nWe hope ${child} has had a chance to read by now. We'd love to know two things:\n\n1. Was the reading level too easy, just right, or too hard?\n2. What did ${child} think?\n\nIf you're happy with it, would you let us share a sentence from your reply on our website? We'd use your first name only, and never a photo.\n\nAnd if anything wasn't right, please tell us. We'll fix it.\n\n${bye}`,
    },
    {
      kind: "sorry", label: "Something was wrong", when: "When they tell us about a problem",
      subject: `We'll make it right`,
      body: `${hi}\n\nThank you for telling us, and we're sorry. That isn't the ${book} we wanted ${child} to open.\n\nHere's what we'd like to do: [reprint it with the fix, at no cost / send a refund].\n\nYou don't need to send anything back. Does that work for you?\n\n${bye}`,
    },
  ];
  if (bought.funPack) out.splice(6, 0, {
    kind: "pack", label: "Their fun pack to print", when: "Sent by itself if they add it later. The first order email has the link too",
    subject: `${own.replace(/^./, (c) => c.toUpperCase())} fun pack is ready to print`,
    body: `${hi}\n\nHere is ${own} fun pack: a reading certificate, four bookmarks, a reading path to color, and a card to give now.\n\n${pack}\n\nOpen the link, tap Save, and print. Thick paper works best for the bookmarks.\n\n${bye}`,
  });
  if (bought.goFish) out.splice(6, 0, {
    kind: "cards", label: "Their Go Fish cards", when: "When the book is finished, if the cards didn't go out with the shipping email",
    subject: `${own.replace(/^./, (c) => c.toUpperCase())} Go Fish cards are ready to print`,
    body: `${hi}\n\nHere are ${own} Go Fish cards. Every word on them is in the story, so each game is reading practice too:\n\n${cards || "[Add the word list to this order first]"}\n\nPrint the pages, cut on the dashed lines and play. The rules are on one of the cards.\n\n${bye}`,
  });
  if (/digital/i.test(`${get(f, "Add-ons")} ${get(f, "Product")}`))
    out.splice(5, 0, {
      kind: "digital", label: "The digital copy is ready", when: "When the digital book is finished",
      subject: `${own.replace(/^./, (c) => c.toUpperCase())} digital ${book} ${several ? "are" : "is"} ready`,
      body: `${hi}\n\n${own.replace(/^./, (c) => c.toUpperCase())} digital ${book} ${several ? "are" : "is"} ready to read:\n\n[Paste the link here]\n\nIt works on a phone, a tablet or a computer. Please keep the link private, since the story is about ${child}.\n\n${bye}`,
    });
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain words in, a tidy email out. Links on their own become links; numbered and dashed lines stay lined up. */
export function emailHtml(body: string): string {
  const link = (t: string) => esc(t).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#0e6b66;font-weight:700">${u}</a>`);
  const blocks = body.trim().split(/\n{2,}/).map((b) => `<p style="font-size:16px;line-height:1.6;margin:0 0 16px">${b.split("\n").map(link).join("<br>")}</p>`);
  return `<div style="background:#f3f7f5;padding:28px 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#12213a"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:30px 28px">${blocks.join("")}</div></div>`;
}

/** Brackets mark words a person still has to fill in, so an unfinished email can't go out. */
export function unfinished(text: string): string {
  return text.match(/\[[^\]\n]{2,90}\]/)?.[0] || "";
}
