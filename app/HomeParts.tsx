"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

const PAGE = { width: 760, height: 1175 };

/** Carries what a parent picked on the home page to the order form. Kept in this browser tab only, never in the web address. */
function start(go: (to: string) => void, picked: { child?: string; love?: string; plan?: string }) {
  try {
    sessionStorage.setItem("clr_start", JSON.stringify(picked));
  } catch {
    // Private mode: the form simply opens empty.
  }
  go("/order");
}

const clean = (s: string) => s.replace(/[^\p{L}\p{M}' -]/gu, "").replace(/^\s+/, "").slice(0, 14);

/** The sample cover with any name on it, in the same lettering as the printed books. */
function Cover({ name }: { name: string }) {
  const text = useRef<SVGTextElement>(null);
  const [size, setSize] = useState(232);
  useEffect(() => {
    let on = true;
    const fit = () => {
      const el = text.current;
      if (!on || !el) return;
      el.setAttribute("font-size", "100");
      const w = el.getComputedTextLength();
      const next = Math.min(232, w ? (572 / w) * 100 : 232);
      el.setAttribute("font-size", String(next));
      setSize(next);
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => { on = false; };
  }, [name]);
  return (
    <div className="ap-cover">
      <Image src="/samples/hockey-blank.webp" width={900} height={1391} priority sizes="(max-width: 800px) 62vw, 400px" alt="" />
      <svg viewBox="0 0 900 1391" role="img" aria-label={`Sample cover: ${name} Skates Back`}>
        <text ref={text} x="352" y={118 + size * 0.62} fontSize={size} textAnchor="middle" fill="#1f62ae" stroke="#184f8f">{name}</text>
        <text x="450" y={size * 0.3 + 356} fontSize="126" textAnchor="middle">
          <tspan fill="#cf3f32" stroke="#a9332a">Skates </tspan>
          <tspan fill="#f6c021" stroke="#b98a08">Back</tspan>
        </text>
      </svg>
    </div>
  );
}

export function Hero() {
  const go = useRouter().push;
  const [name, setName] = useState("");
  const shown = clean(name).trim();
  return (
    <section className="ap-hero">
      <div className="ap-hero-copy">
        <h1>A book about your child that sneaks in learning to read</h1>
        <p className="ap-sub">They see themselves as the hero. You hear them sounding out real words.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(go, { child: shown });
          }}
        >
          <label htmlFor="ap-name">See their name on the cover</label>
          <div className="ap-field">
            <input id="ap-name" value={name} onChange={(e) => setName(clean(e.target.value))} placeholder="First name" autoComplete="off" autoCapitalize="words" enterKeyHint="go" />
            <button className="ap-btn" type="submit">{shown ? "Make this book" : "Create a book"}</button>
          </div>
        </form>
        <p className="ap-small">From $49. Free US shipping.</p>
      </div>
      <div className="ap-hero-art">
        <Cover name={shown || "Maya"} />
        <p className="ap-small">Sample art. Your book shows your child and what they love.</p>
      </div>
    </section>
  );
}

const LOVES: [string, string][] = [
  ["Dinosaurs", "love-dinosaurs"],
  ["Princesses", "love-princesses"],
  ["Sports", "love-hockey"],
  ["Animals", "love-horses"],
  ["Trucks", "love-trucks"],
  ["Space", "love-space"],
  ["Camping", "love-camping"],
];

export function Loves() {
  const go = useRouter().push;
  return (
    <section className="ap-sec" id="loves">
      <h2>What do they love? <span>Start there.</span></h2>
      <ul className="ap-loves">
        {LOVES.map(([love, src]) => (
          <li key={love}>
            <button type="button" onClick={() => start(go, { love })}>
              <Image src={`/samples/${src}.webp`} width={420} height={420} sizes="160px" alt="" />
              {love}
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => start(go, {})}>
            <i aria-hidden="true">+</i>
            Anything else
          </button>
        </li>
      </ul>
      <p className="ap-lesson"><b>Want it to help with something?</b> Add a lesson, like sharing, making friends or tryouts. The story shows it. It never preaches.</p>
    </section>
  );
}

const LEVELS = [
  { n: 1, page: "pip-07-w", who: "Just starting to read", words: "1 to 4 words a page", line: "Pip is big." },
  { n: 2, page: "bo-05-w", who: "Sounding out short words", words: "3 to 6 words a page", line: "Up with the sand!" },
  { n: 3, page: "maya-17-w", who: "Reading short sentences", words: "4 to 10 words a page", line: "Maya gave the puck a soft tap." },
  { n: 4, page: "june-27-w", who: "Reading with confidence", words: "6 to 12 words a page", line: "June used it to make a batch of tiny pancakes." },
];

export function Levels() {
  const [n, setN] = useState(1);
  const l = LEVELS[n - 1];
  return (
    <div className="ap-levels">
      <div className="ap-seg" role="group" aria-label="Reading level">
        {LEVELS.map((x) => (
          <button key={x.n} type="button" aria-pressed={x.n === n} onClick={() => setN(x.n)}>Level {x.n}</button>
        ))}
      </div>
      <div className="ap-level" aria-live="polite">
        <Image key={l.page} src={`/samples/${l.page}.webp`} {...PAGE} sizes="(max-width: 800px) 70vw, 340px" alt={`A Level ${l.n} page: ${l.line}`} />
        <div>
          <h3>{l.who}</h3>
          <p>{l.words}</p>
          <p>Not sure? Skip it when you order. We&apos;ll match their age.</p>
        </div>
      </div>
    </div>
  );
}

export type Plan = { id: string; price: string; cents: number };

export function Shop({ plans, digital }: { plans: Record<string, Plan>; digital: number }) {
  const go = useRouter().push;
  const [cover, setCover] = useState<"paperback" | "hardcover">("paperback");
  const [many, setMany] = useState<"single" | "set">("single");
  const pick = plans[`${cover}_${many}`];
  const three = many === "set";
  return (
    <div className="ap-shop">
      <div className={`ap-shop-art${three ? " three" : ""}`} aria-hidden="true">
        {(three ? ["pip", "maya", "bo"] : ["maya"]).map((b) => (
          <Image key={b} src={`/samples/${b}-front-c.webp`} width={800} height={1236} sizes="(max-width: 800px) 44vw, 260px" alt="" />
        ))}
      </div>
      <div className="ap-shop-pick">
        <fieldset>
          <legend>Cover</legend>
          {(["paperback", "hardcover"] as const).map((c) => (
            <label key={c} className={cover === c ? "on" : ""}>
              <input type="radio" name="ap-cover" checked={cover === c} onChange={() => setCover(c)} />
              <b>{c === "paperback" ? "Paperback" : "Hardcover"}</b>
              <span>{plans[`${c}_${many}`].price}</span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>How many</legend>
          {(["single", "set"] as const).map((m) => (
            <label key={m} className={many === m ? "on" : ""}>
              <input type="radio" name="ap-many" checked={many === m} onChange={() => setMany(m)} />
              <b>{m === "single" ? "One book" : "Three books"}</b>
              <span>{m === "single" ? plans[`${cover}_single`].price : `$${(plans[`${cover}_set`].cents / 300).toFixed(2).replace(".00", "")} each`}</span>
            </label>
          ))}
        </fieldset>
        <div className="ap-total" aria-live="polite">
          <strong>{pick.price}</strong>
          <span>Free US shipping{three ? ". Three stories, same hero." : ""}</span>
        </div>
        <button type="button" className="ap-btn wide" onClick={() => start(go, { plan: pick.id })}>Create {three ? "their books" : "their book"}</button>
        <p className="ap-small">Add a digital copy for ${digital} when you order.</p>
      </div>
    </div>
  );
}
