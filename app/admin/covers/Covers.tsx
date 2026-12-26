"use client";

import { useEffect, useRef, useState } from "react";
import { COVER_SIZE, INK, LINE_BOX, NAME_BOX, cleanName, fitSize, lineY, nameY, type Ink } from "@/lib/covers";
import { drawingRequest, paint, titleFor } from "@/lib/peek";

export type Waiting = { id: string; child: string; product: string; loves: string; when: string; photos: string[]; request: string; title: string };

/** Paints the picture and the title the way they look on a real cover. */
function painted(c: CanvasRenderingContext2D, words: [string, Ink][], x: number, y: (size: number) => number, box: { width: number; max: number }, font: string) {
  const all = words.map(([w]) => w).join(" ");
  c.font = `100px ${font}`;
  const size = fitSize(c.measureText(all).width, box);
  c.font = `${size}px ${font}`; c.lineJoin = "round"; c.lineWidth = Math.max(1.5, size / 60); c.textAlign = "left";
  let at = x - c.measureText(all).width / 2;
  words.forEach(([w, ink], i) => { [c.fillStyle, c.strokeStyle] = INK[ink]; c.strokeText(w, at, y(size)); c.fillText(w, at, y(size)); at += c.measureText(w + (i < words.length - 1 ? " " : "")).width; });
  return size;
}

function Cover({ order, live }: { order?: Waiting; live: boolean }) {
  const [child, setChild] = useState(order?.child || "");
  const [loves, setLoves] = useState(order?.loves || "");
  const [title, setTitle] = useState(order?.title || "");
  const [art, setArt] = useState<HTMLImageElement | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [sent, setSent] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = title || titleFor(loves).map(([w]) => w).join(" ");
  const request = order ? order.request : drawingRequest({ "Theme 1": loves });

  useEffect(() => {
    let on = true;
    (async () => {
      const font = getComputedStyle(document.documentElement).getPropertyValue("--font-book") || "sans-serif";
      await document.fonts.load(`80px ${font}`).catch(() => null);
      const el = canvas.current, c = el?.getContext("2d");
      if (!on || !el || !c || !art) return;
      const { w, h } = COVER_SIZE;
      c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
      // The drawing sits on the bottom edge and fills the width; it never gets stretched.
      const k = Math.min(w / art.naturalWidth, h / art.naturalHeight), dw = art.naturalWidth * k, dh = art.naturalHeight * k;
      c.drawImage(art, (w - dw) / 2, h - dh, dw, dh);
      const size = painted(c, [[child || "Name", "blue"]], NAME_BOX.x, nameY, NAME_BOX, font);
      painted(c, paint(words), LINE_BOX.x, () => lineY(size), LINE_BOX, font);
    })();
    return () => { on = false; };
  }, [art, child, words]);

  function pick(file?: File) {
    if (!file) return;
    setSaid(null); setSure(false);
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => setArt(img);
    img.onerror = () => setSaid({ text: "That picture didn't open. Please use a JPG or PNG.", bad: true });
    img.src = url;
  }
  async function send(to: "us" | "family") {
    if (!canvas.current || !art) return;
    setBusy(true); setSaid(null);
    try {
      const jpg = await new Promise<Blob | null>((ok) => canvas.current!.toBlob(ok, "image/jpeg", 0.9));
      if (!jpg) throw new Error("The picture didn't save. Please try again.");
      const form = new FormData();
      form.set("cover", jpg, "cover.jpg"); form.set("to", to); form.set("child", child); form.set("product", order?.product || "Single Paperback"); form.set("id", order?.id || "");
      const res = await fetch("/api/admin/covers", { method: "POST", body: form }), j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "That didn't send. Please try again.");
      setSaid({ text: j.said });
      if (to === "family") setSent(true);
    } catch (e: any) {
      setSaid({ text: e?.message || "That didn't send. Please try again.", bad: true });
    }
    setBusy(false); setSure(false);
  }

  return (
    <ol>
      {!order && (
        <li>
          <label className="line">First name<input value={child} onChange={(e) => setChild(cleanName(e.target.value))} autoComplete="off" /></label>
          <label className="line">What they love<input value={loves} onChange={(e) => setLoves(e.target.value.slice(0, 80))} placeholder="Dinosaurs" autoComplete="off" /></label>
        </li>
      )}
      <li>
        <strong>1. Get the drawing</strong>
        {order && order.photos.length > 0 && <div className="shots" style={{ marginBottom: 12 }}>{/* eslint-disable-next-line @next/next/no-img-element */}{order.photos.map((p, i) => <a key={p} href={p} target="_blank" rel="noreferrer"><img src={p} alt={`Photo ${i + 1} of ${order.child || "the child"}`} /></a>)}</div>}
        <p>Open ChatGPT, attach the {order ? "photos above" : "child's photos"}, and paste this.</p>
        <button type="button" onClick={() => navigator.clipboard.writeText(request).then(() => setSaid({ text: "Copied. Paste it into ChatGPT." }), () => setSaid({ text: "It didn't copy. Open the words below and copy them.", bad: true }))}>Copy the words for ChatGPT</button>
        <details><summary>See the words</summary><pre>{request}</pre></details>
      </li>
      <li>
        <strong>2. Add the drawing</strong>
        <label className="pick">{art ? "Pick a different one" : "Pick the drawing"}<input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /></label>
      </li>
      {art && (
        <li>
          <strong>3. Does it look like {child || "them"}?</strong>
          <canvas ref={canvas} width={COVER_SIZE.w} height={COVER_SIZE.h} role="img" aria-label={`Cover: ${child} ${words}`} />
          <label className="line">Words under the name<input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 24))} placeholder={words} /></label>
          <div className="row">
            {order && !sent && (sure
              ? <button type="button" className="go" disabled={busy} onClick={() => void send("family")}>{busy ? "Sending..." : live ? "Yes, email it to the family" : "Yes, send (test copy: goes to us)"}</button>
              : <button type="button" className="go" disabled={busy} onClick={() => setSure(true)}>Looks right, send it</button>)}
            <button type="button" className={order ? "" : "go"} disabled={busy} onClick={() => void send("us")}>{busy && !sure ? "Sending..." : "Send both emails to us first"}</button>
          </div>
        </li>
      )}
      {said && <li><p className={`said${said.bad ? " bad" : ""}`} role="status" style={{ margin: 0 }}>{said.text}</p></li>}
    </ol>
  );
}

export default function Covers({ waiting, open, error, live }: { waiting: Waiting[]; open: string; error: string; live: boolean }) {
  const list = [...waiting].sort((a, b) => Number(b.id === open) - Number(a.id === open));
  return (
    <div className="covers">
      <h1>Covers to send</h1>
      <p className="quiet">These families filled in the form but didn&apos;t pay. Send them their child on the cover.{!live && " This is a test copy, so every email comes to us."}</p>
      {error && <p className="said bad">{error}</p>}
      {!error && !list.length && <p>Nobody is waiting right now.</p>}
      {list.map((o) => (
        <section key={o.id}>
          <h2>{o.child || "No name given"}</h2>
          <p className="quiet">{[o.loves, o.product, `left ${o.when}`].filter(Boolean).join(" · ")}</p>
          <Cover order={o} live={live} />
        </section>
      ))}
      <section>
        <h2>Try it yourself</h2>
        <p className="quiet">Use a family photo. Both emails come to us only, and nothing is saved.</p>
        <Cover live={live} />
      </section>
    </div>
  );
}
