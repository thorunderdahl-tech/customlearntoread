"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { INK, cleanName, type Ink } from "@/lib/covers";
import { favoritePictures } from "@/lib/favorites";
import { pagesPdf } from "@/lib/pagesPdf";
import { sampleMark } from "@/lib/sampleMark";

// Three pages to print: a certificate, four bookmarks and a reading path. Everything is drawn in the browser from the part of
// the link after the #, so the child's name and what they love never reach our server.
const W = 850, H = 1100;
const NAVY = "#12213a";
const TINT = ["#fdf0c4", "#e3effb", "#fbe3df", "#e4f3e6"];
type Look = { painted: string; body: string; pics: HTMLImageElement[] };
type Who = { child: string; loves: string };
const SAMPLE: Who = { child: "Charlotte", loves: "hockey, dogs, rainbow" };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function painted(c: CanvasRenderingContext2D, text: string, ink: Ink, x: number, y: number, box: { width: number; max: number }, family: string) {
  c.font = `100px ${family}`;
  const size = Math.min(box.max, (box.width / c.measureText(text).width) * 100);
  c.font = `${size}px ${family}`;
  c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = Math.max(1, size / 60);
  c.strokeStyle = INK[ink][1]; c.fillStyle = INK[ink][0];
  c.strokeText(text, x, y); c.fillText(text, x, y);
  return size;
}
function say(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, family: string, color = NAVY, weight = 500, width = 760) {
  c.font = `${weight} ${size}px ${family}`;
  const w = c.measureText(text).width;
  if (w > width) c.font = `${weight} ${(size * width) / w}px ${family}`;
  c.fillStyle = color; c.textAlign = "center"; c.fillText(text, x, y);
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | null = INK.yellow[0], edge: string = INK.yellow[1], w = 3) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  c.closePath(); c.lineJoin = "round"; c.lineWidth = w; c.strokeStyle = edge;
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.stroke();
}
const pic = (c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, s: number, turn = 0) => { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(img, -s / 2, -s / 2, s, s); c.restore(); };
const owns = (n: string) => `${n}'s`;

/** Drawn sideways, 1100 by 850, so it hangs on a wall the right way. */
function certificate(c: CanvasRenderingContext2D, w: Who, k: Look) {
  c.lineWidth = 14; c.strokeStyle = INK.blue[0]; c.beginPath(); c.roundRect(42, 42, 1016, 766, 34); c.stroke();
  c.lineWidth = 5; c.strokeStyle = INK.yellow[0]; c.beginPath(); c.roundRect(62, 62, 976, 726, 24); c.stroke();
  painted(c, "Reading Star", "red", 550, 188, { width: 690, max: 112 }, k.painted);
  star(c, 126, 150, 38); star(c, 974, 150, 38);
  say(c, "This star goes to", 550, 262, 34, k.body);
  painted(c, w.child, "blue", 550, 418, { width: 820, max: 168 }, k.painted);
  say(c, "for reading a whole book!", 550, 492, 40, k.body, NAVY, 700);
  k.pics.forEach((p, i) => pic(c, p, 550 + (i - (k.pics.length - 1) / 2) * 160, 590, 112, (i - 1) * 0.06));
  c.lineWidth = 2.5; c.strokeStyle = NAVY;
  for (const [x, word] of [[300, "Date"], [800, "Signed"]] as const) { c.beginPath(); c.moveTo(x - 150, 720); c.lineTo(x + 150, 720); c.stroke(); say(c, word, x, 750, 22, k.body, "#5b5e66"); }
}

/** Four bookmarks, about two inches wide. */
function bookmarks(c: CanvasRenderingContext2D, w: Who, k: Look) {
  const bw = 190, bh = 960, x0 = (W - bw * 4) / 2, y0 = 62;
  const lines = [["I stopped", "here."], ["Shh! I am", "reading."], ["One more", "page!"], ["I can", "read it!"]];
  say(c, "Cut on the lines. Thick paper works best.", W / 2, 40, 17, k.body, "#6b6e76");
  lines.forEach((l, i) => {
    const x = x0 + i * bw, m = x + bw / 2, p = k.pics[i % k.pics.length];
    c.fillStyle = TINT[i]; c.fillRect(x, y0, bw, bh);
    c.fillStyle = "#fff"; c.beginPath(); c.arc(m, y0 + 40, 13, 0, 7); c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#b9bcc4"; c.stroke();
    pic(c, p, m, y0 + 158, 138);
    painted(c, w.child, i % 2 ? "red" : "blue", m, y0 + 310, { width: bw - 26, max: 62 }, k.painted);
    say(c, l[0], m, y0 + 380, 29, k.body, NAVY, 700, bw - 26); say(c, l[1], m, y0 + 416, 29, k.body, NAVY, 700, bw - 26);
    for (let n = 0; n < 6; n++) { const q = k.pics[(i + n) % k.pics.length]; n % 2 ? star(c, m + (n % 4 === 1 ? 34 : -34), y0 + 508 + n * 76, 21, "#fff") : pic(c, q, m + (n % 4 ? 30 : -30), y0 + 500 + n * 76, 68, n % 4 ? 0.18 : -0.18); }
  });
  c.setLineDash([7, 7]); c.lineWidth = 1.4; c.strokeStyle = "#8c8f98";
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x0 + i * bw, y0 - 10); c.lineTo(x0 + i * bw, y0 + bh + 10); c.stroke(); }
  for (const y of [y0, y0 + bh]) { c.beginPath(); c.moveTo(x0 - 10, y); c.lineTo(x0 + bw * 4 + 10, y); c.stroke(); }
  c.setLineDash([]);
}

/** Twenty white stones to a big star. Color one after every read. */
function path(c: CanvasRenderingContext2D, w: Who, k: Look) {
  painted(c, `${owns(w.child)} Reading Path`, "blue", W / 2, 112, { width: 740, max: 78 }, k.painted);
  say(c, "Read, then color a stone. Can you get to the star?", W / 2, 164, 27, k.body);
  const rows = 5, per = 4, xs = [150, 330, 510, 690], y = (r: number) => 258 + r * 150;
  const spots = Array.from({ length: rows * per }, (_, n) => { const r = Math.floor(n / per), i = n % per; return { x: xs[r % 2 ? per - 1 - i : i], y: y(r) + Math.sin(n * 1.9) * 12 }; });
  const end = { x: 425, y: 995 };
  c.lineCap = "round"; c.lineJoin = "round";
  for (const [lw, color] of [[86, "#f3d98a"], [74, "#fdf0c4"]] as const) {
    c.lineWidth = lw; c.strokeStyle = color; c.beginPath(); c.moveTo(spots[0].x, spots[0].y);
    spots.slice(1).forEach((p, n) => {
      const q = spots[n];
      if ((n + 1) % per === 0) { const out = q.x > 425 ? 100 : -100; c.bezierCurveTo(q.x + out, q.y, p.x + out, p.y, p.x, p.y); } else c.lineTo(p.x, p.y);
    });
    c.bezierCurveTo(790, spots[19].y, 790, end.y, 690, end.y); c.lineTo(end.x, end.y); c.stroke();
  }
  spots.forEach((p, n) => {
    c.beginPath(); c.arc(p.x, p.y, 31, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 4; c.strokeStyle = INK[(["blue", "red", "yellow"] as Ink[])[n % 3]][0]; c.stroke();
    say(c, String(n + 1), p.x, p.y + 9, 26, k.body, "#6b6e76", 700);
  });
  // Their favorite things, in the gaps between the rows.
  [[240, 1], [600, 2], [420, 3], [240, 4], [600, 4]].forEach(([x, r], i) => pic(c, k.pics[i % k.pics.length], x, y(r) - 75, 66, i % 2 ? 0.14 : -0.14));
  star(c, end.x, end.y + 6, 88); say(c, "You", end.x, end.y + 6, 24, k.body, NAVY, 700); say(c, "did it!", end.x, end.y + 32, 24, k.body, NAVY, 700);
}

const PAGES = [
  { name: "Certificate", w: H, h: W, draw: certificate },
  { name: "Bookmarks", w: W, h: H, draw: bookmarks },
  { name: "Reading path", w: W, h: H, draw: path },
];

export default function FunPack({ paid, price, note: priceNote }: { paid: boolean; price: string; note: string }) {
  const [who, setWho] = useState<Who | null>(null);
  const [name, setName] = useState("");
  const [loves, setLoves] = useState("");
  const [look, setLook] = useState<Look | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [cardLink, setCardLink] = useState("/gift-card");
  const shown = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1));
    setName(cleanName(p.get("n") || "")); setLoves((p.get("l") || "").slice(0, 160));
    setCardLink(`/gift-card${window.location.search}${window.location.hash}`);
  }, []);
  useEffect(() => { setWho({ child: name.trim() || SAMPLE.child, loves: loves.trim() || (name.trim() ? "" : SAMPLE.loves) }); }, [name, loves]);

  useEffect(() => {
    if (!who) return;
    let on = true;
    (async () => {
      try {
        const css = getComputedStyle(document.documentElement);
        const title = css.getPropertyValue("--font-book") || "sans-serif", body = css.getPropertyValue("--font-body") || "sans-serif";
        const [pics] = await Promise.all([Promise.all(favoritePictures(who.loves).map((p) => load(`/icons/${p}.svg`))),
          // Only the first name in each list: see app/word-cards/WordCards.tsx.
          ...[["80px", title], ["500 40px", body], ["700 40px", body]].map(([size, f]) => document.fonts.load(`${size} ${f.split(",")[0]}`).catch(() => null))]);
        if (on) setLook({ painted: title, body, pics: pics as HTMLImageElement[] });
      } catch { if (on) setNote("The pages didn't load. Please refresh."); }
    })();
    return () => { on = false; };
  }, [who]);

  function drawPage(el: HTMLCanvasElement, i: number, scale: number) {
    const p = PAGES[i];
    el.width = Math.round(p.w * scale); el.height = Math.round(p.h * scale);
    const c = el.getContext("2d")!;
    c.fillStyle = "#fff"; c.fillRect(0, 0, el.width, el.height);
    c.scale(scale, scale);
    p.draw(c, who!, look!);
    if (!paid) sampleMark(c, p.w, p.h);
  }
  useEffect(() => {
    if (!who || !look) return;
    PAGES.forEach((_, i) => { const el = shown.current[i]; if (el) drawPage(el, i, 1.1); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, look]);

  async function save() {
    if (!who || !look || !paid) return;
    if (!name.trim()) { setNote("Add their first name first."); document.getElementById("pack-child")?.focus(); return; }
    setBusy(true); setNote("");
    try {
      const out: { jpg: Uint8Array; w: number; h: number }[] = [];
      const el = document.createElement("canvas"), up = document.createElement("canvas");
      for (let i = 0; i < PAGES.length; i++) {
        drawPage(el, i, 3);
        let from = el;
        if (el.width > el.height) { // The paper is upright, so the certificate goes on sideways.
          up.width = el.height; up.height = el.width;
          const c = up.getContext("2d")!; c.translate(up.width, 0); c.rotate(Math.PI / 2); c.drawImage(el, 0, 0); from = up;
        }
        const jpg = await new Promise<Blob | null>((ok) => from.toBlob(ok, "image/jpeg", 0.92));
        if (!jpg) throw new Error("no picture");
        out.push({ jpg: new Uint8Array(await jpg.arrayBuffer()), w: from.width, h: from.height });
      }
      const url = URL.createObjectURL(pagesPdf(out));
      const a = document.createElement("a");
      a.href = url; a.download = `${who.child} fun pack.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      track("Fun pack: saved");
      setNote("Saved. Look for \u201cfun pack\u201d in your downloads.");
    } catch { setNote("The pages didn't save. Please try again."); }
    setBusy(false);
  }

  return (
    <div className="gift">
      <div>
        <h1 className="painted">{paid && name.trim() ? <>{owns(name.trim())} <em>fun pack</em></> : <>A <em>fun pack</em> with their name on it</>}</h1>
        <p>{paid ? "A certificate, four bookmarks and a reading path. Save them, print them and hang one on the fridge." : `A certificate, four bookmarks, a reading path to color and a card to give now. ${price} with any book. ${priceNote} Try it with your child's name.`}</p>
        <label>Their first name
          <input id="pack-child" value={name} onChange={(e) => { setName(cleanName(e.target.value)); setNote(""); }} autoComplete="off" autoCapitalize="words" />
        </label>
        <label>What they love
          <input value={loves} onChange={(e) => setLoves(e.target.value.slice(0, 160))} placeholder="Hockey, dogs, rainbows" autoComplete="off" />
        </label>
        {paid ? <>
          <button type="button" className="button primary" onClick={() => void save()} disabled={!look || busy}>{busy ? "Making the pages..." : "Save the pages to print"}</button>
          <p style={{ marginTop: 14 }}><a href={cardLink}>Then make the card to give now</a></p>
        </> : <Link className="button primary" href="/order">Make their book</Link>}
        {note && <p role="status" style={{ marginTop: 12 }}>{note}</p>}
        <ol>
          <li>Print three pages, one side. The card is one more page.</li>
          <li>Cut out the bookmarks.</li>
          <li>After each read, color one stone on the path.</li>
        </ol>
      </div>
      <div className="gift-show">
        {PAGES.map((p, i) => <figure key={p.name}><canvas ref={(el) => { shown.current[i] = el; }} role="img" aria-label={p.name} width={p.w} height={p.h} /><figcaption>{p.name}</figcaption></figure>)}
      </div>
    </div>
  );
}
