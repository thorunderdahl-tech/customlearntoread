"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@vercel/analytics";
import { COVERS, COVER_SIZE, INK, LINE_BOX, NAME_BOX, cleanName, coverByKey, coverFor, fitSize, lineY, nameY, type CoverArt, type Ink } from "@/lib/covers";
import Link from "next/link";
import { onePagePdf } from "@/lib/onePagePdf";
import { sampleMark } from "@/lib/sampleMark";

// One letter page, printed on one side and folded twice. Each of its four panels is PW by PH.
// Everything is drawn in the browser, so the child's name never leaves the page.
const PW = 850, PH = 1100;
type Panel = (c: CanvasRenderingContext2D) => void;
type Card = { child: string; from: string; cover: CoverArt; art: HTMLImageElement; present: HTMLImageElement; title: string; body: string };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function word(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, ink: Ink, font: string) {
  c.font = `${size}px ${font}`;
  c.lineJoin = "round";
  c.lineWidth = Math.max(1.5, size / 60);
  c.strokeStyle = INK[ink][1];
  c.fillStyle = INK[ink][0];
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
}
/** A centered line of painted words, each its own color, no wider than `width`. Returns the size used. */
function line(c: CanvasRenderingContext2D, words: [string, Ink][], x: number, y: number | ((size: number) => number), box: { width: number; max: number }, font: string) {
  const all = words.map(([w]) => w).join(" ");
  c.textAlign = "left";
  c.font = `100px ${font}`;
  const size = fitSize(c.measureText(all).width, box);
  c.font = `${size}px ${font}`;
  let at = x - c.measureText(all).width / 2;
  const base = typeof y === "number" ? y : y(size);
  words.forEach(([w, ink], i) => { word(c, w, at, base, size, ink, font); at += c.measureText(w + (i < words.length - 1 ? " " : "")).width; });
  return size;
}
function plain(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: string, color = "#1b1d22", weight = 500) {
  c.font = `${weight} ${size}px ${font}`;
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(text, x, y);
}

function panels(k: Card): { front: Panel; left: Panel; right: Panel; back: Panel } {
  return {
    front: (c) => {
      line(c, [[`${k.child},`, "blue"]], PW / 2, 250, { width: 690, max: 190 }, k.title);
      line(c, [["look", "red"], ["inside!", "yellow"]], PW / 2, 390, { width: 660, max: 118 }, k.title);
      const s = 560;
      c.drawImage(k.present, (PW - s) / 2, 450, s, s);
    },
    left: (c) => {
      const h = 860, w = (h * COVER_SIZE.w) / COVER_SIZE.h;
      c.save();
      c.translate((PW - w) / 2, (PH - h) / 2 - 20);
      c.save(); c.shadowColor = "#1b1d2240"; c.shadowBlur = 26; c.shadowOffsetY = 10; c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.restore();
      c.scale(w / COVER_SIZE.w, w / COVER_SIZE.w);
      c.drawImage(k.art, 0, 0, COVER_SIZE.w, COVER_SIZE.h);
      const size = line(c, [[k.child, k.cover.name ?? "blue"]], NAME_BOX.x, nameY, NAME_BOX, k.title);
      line(c, k.cover.title, LINE_BOX.x, lineY(size), LINE_BOX, k.title);
      c.lineWidth = 2; c.strokeStyle = "#1b1d2222"; c.strokeRect(0, 0, COVER_SIZE.w, COVER_SIZE.h);
      c.restore();
    },
    right: (c) => {
      line(c, [["A book", "blue"]], PW / 2, 280, { width: 640, max: 140 }, k.title);
      line(c, [["about", "red"], ["you!", "yellow"]], PW / 2, 430, { width: 640, max: 140 }, k.title);
      plain(c, "We are making it now!", PW / 2, 590, 52, k.body);
      plain(c, "It has your name in it.", PW / 2, 662, 52, k.body);
      plain(c, "You can read it!", PW / 2, 734, 52, k.body);
      if (k.from) { plain(c, "Love,", PW / 2, 880, 42, k.body); plain(c, k.from, PW / 2, 942, 52, k.body, "#1b1d22", 700); }
    },
    back: (c) => {
      plain(c, "This is a sample cover. The real book is being made", PW / 2, 930, 25, k.body, "#6b6e76");
      plain(c, "just for you, with your own story and pictures.", PW / 2, 966, 25, k.body, "#6b6e76");
      plain(c, "customlearntoread.com", PW / 2, 1020, 27, k.body, "#1a5fb4", 700);
    },
  };
}
function put(c: CanvasRenderingContext2D, draw: Panel, x: number, y: number, turned = false) {
  c.save();
  c.translate(x, y);
  if (turned) { c.translate(PW, PH); c.rotate(Math.PI); }
  c.beginPath(); c.rect(0, 0, PW, PH); c.clip();
  draw(c);
  c.restore();
}
function blank(el: HTMLCanvasElement, w: number, h: number) {
  el.width = w; el.height = h;
  const c = el.getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
  return c;
}

export default function GiftCard({ paid, price, note: priceNote }: { paid: boolean; price: string; note: string }) {
  const [child, setChild] = useState("");
  const [from, setFrom] = useState("");
  const [key, setKey] = useState("dinosaurs");
  const [card, setCard] = useState<Card | null>(null);
  const [note, setNote] = useState("");
  const front = useRef<HTMLCanvasElement>(null);
  const inside = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // The paid link carries their name and what they love after the #. Right after an order, this tab remembers them too.
    const link = new URLSearchParams(window.location.hash.slice(1));
    if (link.get("n")) {
      setChild(cleanName(link.get("n")!));
      const known = coverFor(link.get("l") || "");
      if (known) setKey(known.key);
      return;
    }
    try {
      const g = JSON.parse(sessionStorage.getItem("clr_gift") || "{}");
      if (typeof g.child === "string") setChild(cleanName(g.child));
      if (coverByKey(g.cover)) setKey(g.cover);
    } catch {
      // Nothing saved: they fill it in.
    }
  }, []);

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const css = getComputedStyle(document.documentElement);
        const title = css.getPropertyValue("--font-book") || "sans-serif", body = css.getPropertyValue("--font-body") || "sans-serif";
        const cover = coverByKey(key)!;
        const [art, present] = await Promise.all([load(`/art/cover-${key}.webp`), load("/art/present.webp"),
          // Only the first name in each list. The backup is Arial, and on a phone without it asking for both fails right
          // away, so the card could be drawn before its letters arrive.
          ...[["80px", title], ["500 40px", body], ["700 40px", body]].map(([size, f]) => document.fonts.load(`${size} ${f.split(",")[0]}`).catch(() => null))]);
        if (!on || !front.current || !inside.current) return;
        const next: Card = { child: child.trim() || cover.who, from: from.trim(), cover, art, present, title, body };
        const p = panels(next);
        put(blank(front.current, PW, PH), p.front, 0, 0);
        const c = blank(inside.current, PW * 2, PH);
        put(c, p.left, 0, 0); put(c, p.right, PW, 0);
        c.fillStyle = "#1b1d2214"; c.fillRect(PW - 1, 0, 2, PH);
        if (!paid) { sampleMark(front.current.getContext("2d")!, PW, PH); sampleMark(c, PW * 2, PH); }
        setCard(next);
      } catch {
        if (on) setNote("The card didn't load. Please refresh the page.");
      }
    })();
    return () => { on = false; };
  }, [child, from, key, paid]);

  async function save() {
    if (!card || !paid) return;
    if (!child.trim()) { setNote("Add their first name first."); document.getElementById("gift-child")?.focus(); return; }
    setNote("");
    // Folded top to back, then left to back: the front is bottom right, and the top half is upside down.
    const el = document.createElement("canvas"), c = blank(el, PW * 2, PH * 2), p = panels(card);
    put(c, p.right, 0, 0, true); put(c, p.left, PW, 0, true); put(c, p.back, 0, PH); put(c, p.front, PW, PH);
    const jpg = await new Promise<Blob | null>((ok) => el.toBlob(ok, "image/jpeg", 0.93));
    if (!jpg) return setNote("The card didn't save. Please try again.");
    const url = URL.createObjectURL(onePagePdf(new Uint8Array(await jpg.arrayBuffer()), el.width, el.height));
    const a = document.createElement("a");
    a.href = url; a.download = "Gift card.pdf";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    track("Gift card: saved");
    setNote("Saved. Look for “Gift card” in your downloads.");
  }

  return (
    <div className="gift">
      <div>
        <h1 className="painted">A card to give them <em className="red">now</em></h1>
        <p>Their book takes a little time to make. Print this and hand it over today.{!paid && ` It comes in the fun pack, ${price} with any book. ${priceNote}`}</p>
        <label>Their first name
          <input id="gift-child" value={child} onChange={(e) => { setChild(cleanName(e.target.value)); setNote(""); }} autoComplete="off" autoCapitalize="words" />
        </label>
        <label>What they love
          <select value={key} onChange={(e) => setKey(e.target.value)}>{COVERS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
        </label>
        <label>Who it&apos;s from (optional)
          <input value={from} onChange={(e) => setFrom(e.target.value.slice(0, 26))} placeholder="Grandma and Grandpa" autoComplete="off" />
        </label>
        {paid ? <button type="button" className="button primary" onClick={() => void save()} disabled={!card}>Save the card to print</button> : <Link className="button primary" href="/order">Make their book</Link>}
        {note && <p role="status" style={{ marginTop: 12 }}>{note}</p>}
        <ol>
          <li>Print one page, one side. Any paper works.</li>
          <li>Fold the top half behind.</li>
          <li>Fold the left side behind. Done.</li>
        </ol>
      </div>
      <div className="gift-show">
        <figure className="front"><canvas ref={front} role="img" aria-label="Front of the card" width={PW} height={PH} /><figcaption>Front</figcaption></figure>
        <figure><canvas ref={inside} role="img" aria-label="Inside of the card" width={PW * 2} height={PH} /><figcaption>Inside</figcaption></figure>
      </div>
    </div>
  );
}
