"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COVERS, cleanName, coverByKey, type CoverArt } from "@/lib/covers";
import { SHIPS_WITHIN } from "@/lib/products";
import NameCover from "./NameCover";

const PAGE = { width: 760, height: 1175 };

/** Carries what a parent picked on the home page to the order form. Kept in this browser tab only, never in the web address. */
export function start(go: (to: string) => void, picked: { child?: string; love?: string; plan?: string; level?: number }) {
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
          <p className="ap-small">Sample covers. We write a new story, draw your child, and check every word against their reading level.</p>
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
        title={<><span>Their <em className="red">favorite</em> thing.</span> <span>Words they can <em>read.</em></span> <span>And they&rsquo;re the <em>star!</em></span></>}
        foot={`From $49. 32 color pages. Free US shipping. Allow about ${SHIPS_WITHIN}.`}
        cover={cover} name={name} onName={setName} onCover={setKey}
      />
      <section className="ap-sec" id="levels">
        <h2>Which page can they <em>read?</em></h2>
        <Levels />
        <ul className="ap-inside" id="inside" aria-label="Every book also has">
          {[["maya-words-w", "Words I can read"], ["maya-stars-w", "Five stars to color"], ["charlotte-page2-w", "Your message"]].map(([src, title]) => (
            <li key={src}><Image src={`/art/${src}.webp`} {...PAGE} sizes="(max-width: 800px) 30vw, 200px" alt="" /><b>{title}</b></li>
          ))}
        </ul>
        <p className="ap-link"><Link href="/reading-approach">How we choose every word</Link></p>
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
  const go = useRouter().push;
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
          <button type="button" className="ap-btn" onClick={() => start(go, { level: n })}>Make a Level {n} book</button>
        </div>
      </div>
    </div>
  );
}

export type Plan = { id: string; price: string; cents: number };

export function Shop({ plans }: { plans: Record<string, Plan> }) {
  const go = useRouter().push;
  const [id, setId] = useState<"paperback_single" | "paperback_set">("paperback_single");
  const three = id === "paperback_set";
  return (
    <div className="ap-shop">
      <div className={`ap-shop-art${three ? " three" : ""}`} aria-hidden="true">
        {(three ? ["pip", "charlotte", "bo"] : ["charlotte"]).map((b) => (
          <Image key={b} src={`/art/${b}-front-c.webp`} width={800} height={1236} sizes="(max-width: 800px) 44vw, 260px" alt="" />
        ))}
      </div>
      <div className="ap-shop-pick">
        <fieldset>
          <legend>How many?</legend>
          {([["paperback_single", "One paperback"], ["paperback_set", "Three paperbacks"]] as const).map(([v, label]) => (
            <label key={v} className={id === v ? "on" : ""}>
              <input type="radio" name="ap-book" checked={id === v} onChange={() => setId(v)} />
              <b>{label}</b>
              <span>{plans[v].price}</span>
              <small>{v === "paperback_set" ? "Three different stories" : "One story"}</small>
            </label>
          ))}
        </fieldset>
        <div className="ap-total" aria-live="polite">
          <strong>{plans[id].price}</strong>
          <span>Free US shipping{three && ". Three stories, one star."}</span>
        </div>
        <p className="ap-see">Approve a preview of their character first, free. Just check the box when you order.</p>
        <button type="button" className="ap-btn wide" onClick={() => start(go, { plan: id })}>Create {three ? "their books" : "their book"}</button>
        <button type="button" className="ap-textlink" onClick={() => start(go, { plan: "hardcover_set" })}>Want a hardcover gift set? Three for {plans.hardcover_set.price}</button>
      </div>
    </div>
  );
}

/** On a phone, the button follows along once the one at the top has scrolled away. It steps aside near the buy box and the end. */
export function StickyCreate({ from }: { from: string }) {
  const go = useRouter().push;
  const [on, setOn] = useState(false);
  useEffect(() => {
    const look = () => {
      const shop = document.getElementById("formats")?.getBoundingClientRect();
      const shopHere = !!shop && shop.top < window.innerHeight * 0.8 && shop.bottom > 80;
      const end = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160;
      setOn(window.scrollY > 700 && !shopHere && !end);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  return <div className={`ap-sticky${on ? " on" : ""}`}><button type="button" className="ap-btn wide" tabIndex={on ? 0 : -1} onClick={() => start(go, {})}>Create their book, from {from}</button></div>;
}
