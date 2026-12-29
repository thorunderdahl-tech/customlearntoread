"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { COVERS, cleanName, coverByKey, type CoverArt } from "@/lib/covers";
import NameCover from "./NameCover";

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

/** The top of a landing page: type a name, pick what they love, and see both on a cover. */
export function Hero({ title, sub, foot, cover, name, onName, onCover }: {
  title: ReactNode; sub?: string; foot: string; cover: CoverArt; name: string; onName: (s: string) => void; onCover?: (key: string) => void;
}) {
  const go = useRouter().push;
  const [chose, setChose] = useState(!onCover);
  const shown = name.trim();
  // On the home page two more covers stand behind the big one, so a parent sees it can be about anything, all with the name they typed.
  const at = COVERS.findIndex((c) => c.key === cover.key);
  const behind = onCover ? [COVERS[(at + 2) % COVERS.length], COVERS[(at + 6) % COVERS.length]] : [];
  return (
    <div className="ap-top">
      <section className={onCover ? "ap-hero fan" : "ap-hero"}>
        <div className="ap-hero-copy">
          <h1>{title}</h1>
          {sub && <p className="ap-sub">{sub}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(go, { child: shown, love: chose ? cover.loves : undefined });
            }}
          >
            <label htmlFor="ap-name">See their name on the cover</label>
            <div className="ap-field">
              <input id="ap-name" value={name} onChange={(e) => onName(cleanName(e.target.value))} placeholder="First name" autoComplete="off" autoCapitalize="words" enterKeyHint="go" />
              <button className="ap-btn" type="submit">{shown ? "Make this book" : "Create a book"}</button>
            </div>
          </form>
          <p className="ap-small">{foot}</p>
          {onCover && (
            <div className="ap-pick" role="group" aria-label="What do they love?">
              {COVERS.map((c) => (
                <button key={c.key} type="button" aria-pressed={chose && c.key === cover.key} onClick={() => { setChose(true); onCover(c.key); }}>{c.label}</button>
              ))}
            </div>
          )}
        </div>
        <div className="ap-hero-art">
          <div className="ap-stack">
            {behind.map((c) => <div key={c.key} className="ap-cover back" aria-hidden="true"><NameCover cover={c} name={name} sizes="(max-width: 800px) 40vw, 300px" /></div>)}
            <div className="ap-cover"><NameCover cover={cover} name={name} priority sizes="(max-width: 800px) 52vw, 400px" /></div>
          </div>
          <p className="ap-small">Sample art. Your book shows your child and what they love.</p>
        </div>
      </section>
    </div>
  );
}

/** Topic and name pages: the same top as the home page, opened on one cover or one name. */
export function LandingHero({ coverKey, child = "", choose = false, ...rest }: { title: ReactNode; sub?: string; foot: string; coverKey: string; child?: string; choose?: boolean }) {
  const [name, setName] = useState(child);
  const [key, setKey] = useState(coverKey);
  return <Hero {...rest} cover={coverByKey(key)!} name={name} onName={setName} onCover={choose ? setKey : undefined} />;
}

/** The home page's first two screens share the name, so typing it once puts it on every cover. */
export function NameAndLoves() {
  const go = useRouter().push;
  const [name, setName] = useState("");
  const [key, setKey] = useState("dinosaurs");
  const cover = coverByKey(key)!;
  return (
    <>
      <Hero
        title={<><span>They <em>star</em> in it.</span> <span className="mid">It&apos;s about what they <em className="red">love.</em></span> <span className="low">They can <em>read</em> it themselves!</span></>}
        foot="From $49. Free US shipping."
        cover={cover} name={name} onName={setName} onCover={setKey}
      />
      <section className="ap-three" aria-label="What makes it different">
        <h2>More than their <em>name</em> on a cover</h2>
        <ul>
          <li><h3>About them</h3><p>Your child is the hero, by name and by look.</p></li>
          <li><h3>About what they love</h3><p>Hockey, dinosaurs, the family dog. Their favorite things drive the story.</p></li>
          <li><h3>At their reading level</h3><p>You pick from four levels. We check every word against it.</p></li>
        </ul>
      </section>
      <section className="ap-sec" id="loves">
        <h2>What do they <em className="red">love?</em></h2>
        <p className="ap-line">Tap one to start their book.</p>
        <ul className="ap-loves" aria-label="Sample covers. Scroll sideways to see more.">
          {COVERS.map((c) => (
            <li key={c.key}>
              <button type="button" onClick={() => start(go, { child: name.trim(), love: c.loves })}>
                <NameCover cover={c} name={name} sizes="180px" />
                {c.label}
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => start(go, { child: name.trim() })}>
              <i aria-hidden="true">+</i>
              Anything else
            </button>
          </li>
        </ul>
        <p className="ap-lesson"><b>Want it to help with something?</b><br />Add a lesson, like sharing, making friends or trying again. The story shows it. It never preaches.</p>
      </section>
    </>
  );
}

const LEVELS = [
  { n: 1, page: "pip-07-w", who: "Just starting to read", words: "1 to 4 words a page", line: "Pip is big." },
  { n: 2, page: "bo-05-w", who: "Sounding out short words", words: "3 to 6 words a page", line: "Up with the sand!" },
  { n: 3, page: "charlotte-17-w", who: "Reading short sentences", words: "4 to 10 words a page", line: "Charlotte gave the puck a soft tap." },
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
        <Image key={l.page} src={`/art/${l.page}.webp`} {...PAGE} sizes="(max-width: 800px) 70vw, 340px" alt={`A Level ${l.n} page: ${l.line}`} />
        <div>
          <h3>{l.who}</h3>
          <p>{l.words}</p>
          <p>Not sure? Pick the easier one. Early wins matter most.</p>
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
        {(three ? ["pip", "charlotte", "bo"] : ["charlotte"]).map((b) => (
          <Image key={b} src={`/art/${b}-front-c.webp`} width={800} height={1236} sizes="(max-width: 800px) 44vw, 260px" alt="" />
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
