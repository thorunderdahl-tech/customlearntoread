// The Go Fish deck (a paid extra), made from the word list on the last pages of a child's book. Every word is on two cards.
//
// The name and the words travel in the part of the link after the #. Browsers never send that part to a website,
// so nothing about the child is stored or logged here. The part before the # says which order it is, and a key shows it was paid for. app/word-cards draws the cards on the family's own device.

export const MIN_WORDS = 6;
export const MAX_WORDS = 24;

/** Whatever was pasted, as a clean list: real words only, each one once, in the order given. */
export function cleanWords(text: string): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const raw of text.replace(/[\u2018\u2019]/g, "'").split(/[^\p{L}\p{M}'-]+/u)) {
    const w = raw.replace(/^['-]+|['-]+$/g, "");
    if (!w || w.length > 14 || seen.has(w.toLowerCase())) continue;
    seen.add(w.toLowerCase());
    out.push(w);
  }
  return out.slice(0, MAX_WORDS);
}

/** An order for three books has three lists, with an empty line between them. */
export const wordLists = (text: string, several = false) => (several ? text.split(/\n\s*\n/) : [text]).map(cleanWords).filter((l) => l.length >= MIN_WORDS);

export type PrintKey = { id: string; key: string };
export const printQuery = (p: PrintKey) => (p.id && p.key ? `?${new URLSearchParams({ o: p.id, k: p.key })}` : "");
export const packLink = (child: string, loves: string, paid: PrintKey, site = "https://customlearntoread.com", page = "fun-pack") =>
  `${site}/${page}${printQuery(paid)}#${new URLSearchParams({ n: child, l: loves })}`;
export const cardsLink = (child: string, words: string[], paid: PrintKey, site = "https://customlearntoread.com") =>
  `${site}/word-cards${printQuery(paid)}#${new URLSearchParams({ n: child, w: words.join(" ") })}`;

export function readCardsLink(hash: string): { child: string; words: string[] } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const words = cleanWords(p.get("w") || "");
  const child = (p.get("n") || "").replace(/[^\p{L}\p{M}' -]/gu, "").trim().slice(0, 14);
  return words.length >= MIN_WORDS && child ? { child, words } : null;
}

export type Card =
  | { kind: "word"; word: string; ink: number }
  | { kind: "name" }
  | { kind: "blank" }
  | { kind: "title" }
  | { kind: "rules" }
  | { kind: "more" };

/** Nine cards to a page, and no page is left with holes: write-your-own cards fill it, always in pairs. */
export function deck(words: string[]): Card[] {
  const cards: Card[] = words.flatMap((word, i) => [0, 1].map(() => ({ kind: "word" as const, word, ink: i % 3 })));
  cards.push({ kind: "name" }, { kind: "name" });
  const tail: Card[] = [{ kind: "rules" }, { kind: "more" }, { kind: "title" }];
  let spare = (9 - ((cards.length + tail.length) % 9)) % 9;
  if (spare % 2) { tail.push({ kind: "title" }); spare--; }
  for (let i = 0; i < spare; i++) cards.push({ kind: "blank" });
  return [...cards, ...tail];
}
