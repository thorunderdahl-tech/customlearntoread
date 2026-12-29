"use client";

import { useEffect, useRef, useState } from "react";
import localFont from "next/font/local";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { INK, type Ink } from "@/lib/covers";
import { pagesPdf } from "@/lib/pagesPdf";
import { sampleMark } from "@/lib/sampleMark";
import { deck, readCardsLink, type Card } from "@/lib/wordCards";

// The same easy-to-read letters as the word page in the book.
const reading = localFont({ src: [{ path: "../fonts/andika.woff2", weight: "400" }, { path: "../fonts/andika-bold.woff2", weight: "700" }], display: "swap", preload: false });

// Standard playing cards, 2.5 x 3.5 inches, nine to a letter page. Measured in points.
const W = 180, H = 252, X0 = 36, Y0 = 18;
const NAVY = "#12213a";
const COLORS: Ink[] = ["blue", "red", "yellow"];
// Yellow is drawn darker here so a small word still reads on white paper.
const TONE = ["#1f62ae", "#cf3f32", "#a87400"];

const SAMPLE = { child: "Charlotte", words: "far ice sister now play right wait skated wide wall puck back stick held slid called one want".split(" ") };
type Deck = { child: string; words: string[] };
type Look = { reading: string; painted: string; art: HTMLImageElement | null };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Wait for the real letters. Only the first name in the list: the backup after it is Arial, and on a phone without Arial
 * asking for both fails at once, before the real letters arrive. */
const letter = (style: string, family: string) => document.fonts.load(`${style} ${family.split(",")[0]}`);

function fit(c: CanvasRenderingContext2D, text: string, weight: number, family: string, width: number, max: number) {
  c.font = `${weight} 100px ${family}`;
  const size = Math.min(max, (width / c.measureText(text).width) * 100);
  c.font = `${weight} ${size}px ${family}`;
  return size;
}
function frame(c: CanvasRenderingContext2D, color: string) {
  c.strokeStyle = color; c.lineWidth = 3;
  c.beginPath(); c.roundRect(11, 11, W - 22, H - 22, 12); c.stroke();
}
function painted(c: CanvasRenderingContext2D, text: string, ink: Ink, y: number, max: number, family: string) {
  const size = fit(c, text, 400, family, W - 46, max);
  c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = Math.max(0.5, size / 60);
  c.strokeStyle = INK[ink][1]; c.fillStyle = INK[ink][0];
  c.strokeText(text, W / 2, y); c.fillText(text, W / 2, y);
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath(); c.lineJoin = "round";
  c.fillStyle = INK.yellow[0]; c.strokeStyle = INK.yellow[1]; c.lineWidth = 1.6;
  c.fill(); c.stroke();
}
function sentences(c: CanvasRenderingContext2D, title: string, lines: string[], color: string, family: string) {
  frame(c, color);
  c.fillStyle = color; c.textAlign = "center";
  fit(c, title, 700, family, W - 44, 17);
  c.fillText(title, W / 2, 38);
  c.fillStyle = NAVY; c.textAlign = "left"; c.font = `400 9.6px ${family}`;
  let y = 59;
  for (const l of lines) {
    let row = "";
    for (const w of l.split(" ")) {
      const next = row ? `${row} ${w}` : w;
      if (c.measureText(next).width > W - 44) { c.fillText(row, 22, y); y += 12.4; row = w; } else row = next;
    }
    c.fillText(row, 22, y); y += 17;
  }
}

function drawCard(c: CanvasRenderingContext2D, card: Card, d: Deck, look: Look) {
  if (card.kind === "word") {
    const color = TONE[card.ink];
    frame(c, color);
    const size = fit(c, card.word, 700, look.reading, W - 46, 46);
    c.fillStyle = NAVY; c.textAlign = "center"; c.fillText(card.word, W / 2, H / 2 + size * 0.27);
    // Small in two corners, so it still reads when a child holds a hand of cards.
    c.font = `700 13px ${look.reading}`; c.fillStyle = color; c.textAlign = "left";
    c.fillText(card.word, 22, 33);
    c.save(); c.translate(W - 22, H - 33); c.rotate(Math.PI); c.fillText(card.word, 0, 0); c.restore();
  } else if (card.kind === "name") {
    frame(c, TONE[0]);
    painted(c, d.child, "blue", 62, 40, look.painted);
    if (look.art) { const w = W - 34, h = (w * look.art.height) / look.art.width; c.drawImage(look.art, 17, 84, w, h); }
    else star(c, W / 2, 150, 58);
  } else if (card.kind === "blank") {
    frame(c, TONE[1]);
    c.fillStyle = "#6b6e76"; c.textAlign = "center"; c.font = `400 10.5px ${look.reading}`;
    c.fillText("Write your own word", W / 2, H - 40); c.fillText("on two cards.", W / 2, H - 26);
    c.strokeStyle = "#b9bcc4"; c.lineWidth = 1; c.beginPath(); c.moveTo(32, 138); c.lineTo(W - 32, 138); c.stroke();
  } else if (card.kind === "title") {
    frame(c, TONE[1]);
    painted(c, d.child + "'s", "blue", 82, 40, look.painted);
    painted(c, "Go Fish", "red", 130, 40, look.painted);
    star(c, W / 2, 176, 21);
    c.fillStyle = NAVY; c.textAlign = "center"; c.font = `400 10.5px ${look.reading}`;
    c.fillText("Words from my own book", W / 2, H - 28);
  } else if (card.kind === "rules") {
    const ask = d.words.reduce((a, b) => (b.length > a.length ? b : a));
    sentences(c, "Go Fish", [
      "2 to 4 players. Deal 5 cards each. The rest is the pond.",
      "Lay down any pair you have, and read the word.",
      `Ask for a word in your hand: \u201cDo you have ${ask}?\u201d`,
      "Yes? Take it and lay down the pair.",
      "No? \u201cGo fish!\u201d Take a card from the pond.",
      "Whoever has the most pairs wins.",
    ], TONE[1], look.reading);
  } else {
    sentences(c, "More ways to play", [
      "Flash cards: use one of each word. Read it, then keep it.",
      "Memory: lay the pairs face down. Read each word as you flip it.",
      "Word hunt: pick a card, then find that word in your book.",
      "Silly story: pick three cards. Tell a story with all three.",
    ], TONE[2], look.reading);
  }
}

/** `scale` is dots per point. 300 dots an inch for paper, far fewer for the preview. */
function drawPage(el: HTMLCanvasElement, cards: Card[], d: Deck, look: Look, scale: number) {
  el.width = Math.round(612 * scale); el.height = Math.round(792 * scale);
  const c = el.getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, el.width, el.height);
  c.scale(scale, scale);
  c.strokeStyle = "#b9bcc4"; c.lineWidth = 0.6; c.setLineDash([3, 3]);
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.moveTo(X0 + i * W, Y0 - 8); c.lineTo(X0 + i * W, Y0 + 3 * H + 8); c.stroke();
    c.beginPath(); c.moveTo(X0 - 8, Y0 + i * H); c.lineTo(X0 + 3 * W + 8, Y0 + i * H); c.stroke();
  }
  c.setLineDash([]);
  cards.forEach((card, i) => { c.save(); c.translate(X0 + (i % 3) * W, Y0 + Math.floor(i / 3) * H); drawCard(c, card, d, look); c.restore(); });
}

export default function WordCards({ paid, price, note: priceNote }: { paid: boolean; price: string; note: string }) {
  const [d, setD] = useState<Deck | null>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const shown = useRef<(HTMLCanvasElement | null)[]>([]);
  const mine = d !== null && d !== SAMPLE;
  const cards = d ? deck(d.words) : [];
  const pages = Array.from({ length: Math.ceil(cards.length / 9) }, (_, i) => cards.slice(i * 9, i * 9 + 9));

  useEffect(() => {
    const read = () => { setNote(""); setD((paid && readCardsLink(window.location.hash)) || SAMPLE); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [paid]);

  useEffect(() => {
    if (!d) return;
    let on = true;
    (async () => {
      try {
        const letters = reading.style.fontFamily, title = getComputedStyle(document.documentElement).getPropertyValue("--font-book") || "sans-serif";
        const [art] = await Promise.all([
          // The girl on the sample is Charlotte. A real deck never shows a child who isn't them.
          d === SAMPLE ? load("/art/maya-friends.webp") : null,
          letter("400 20px", letters), letter("700 20px", letters), letter("40px", title),
        ]);
        if (on) setLook({ reading: letters, painted: title, art: art as HTMLImageElement | null });
      } catch { if (on) setNote("The cards didn't load. Please refresh the page."); }
    })();
    return () => { on = false; };
  }, [d]);

  useEffect(() => {
    if (!d || !look) return;
    pages.forEach((p, i) => { const el = shown.current[i]; if (!el) return; drawPage(el, p, d, look, 1.4); if (!mine) sampleMark(el.getContext("2d")!, 612, 792); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, look]);

  async function save() {
    if (!d || !look || !mine) return;
    setBusy(true); setNote("");
    try {
      const out: { jpg: Uint8Array; w: number; h: number }[] = [];
      const el = document.createElement("canvas"); // one canvas, used again for each page, so a phone doesn't run out of room
      for (const p of pages) {
        drawPage(el, p, d, look, 300 / 72);
        const jpg = await new Promise<Blob | null>((ok) => el.toBlob(ok, "image/jpeg", 0.92));
        if (!jpg) throw new Error("no picture");
        out.push({ jpg: new Uint8Array(await jpg.arrayBuffer()), w: el.width, h: el.height });
      }
      const url = URL.createObjectURL(pagesPdf(out));
      const a = document.createElement("a");
      a.href = url; a.download = `${d.child} Go Fish cards.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      track("Word cards: saved");
      setNote("Saved. Look for \u201cGo Fish cards\u201d in your downloads.");
    } catch { setNote("The cards didn't save. Please try again."); }
    setBusy(false);
  }

  return (
    <div className="gift">
      <div>
        <h1 className="painted">{mine ? <>{d!.child}&apos;s <em>Go Fish</em> cards</> : <><em>Go Fish,</em> with words from their book</>}</h1>
        {mine
          ? <p>Every word on these cards is in {d!.child}&apos;s book. Print them, cut them out and play.</p>
          : <p>{price} with any book, to print at home. {priceNote} Each word is one your child reads in the story. These are from Charlotte&apos;s sample book. Yours will have your child&apos;s name and words.</p>}
        {mine ? <button type="button" className="button primary" onClick={() => void save()} disabled={!look || busy}>{busy ? "Making the cards..." : "Save the cards to print"}</button> : <Link className="button primary" href="/order">Make their book</Link>}
        {note && <p role="status" style={{ marginTop: 12 }}>{note}</p>}
        <ol>
          <li>Print {pages.length || 5} pages, one side. Thick paper works best.</li>
          <li>Cut on the dashed lines.</li>
          <li>Every word is there twice. Find the pairs!</li>
        </ol>
      </div>
      <div className="gift-show word-pages">
        {pages.map((_, i) => (
          <figure key={i}><canvas ref={(el) => { shown.current[i] = el; }} role="img" aria-label={`Page ${i + 1} of the cards`} width={612} height={792} /><figcaption>Page {i + 1} of {pages.length}</figcaption></figure>
        ))}
      </div>
    </div>
  );
}
