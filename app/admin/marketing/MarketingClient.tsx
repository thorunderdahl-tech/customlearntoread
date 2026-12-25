"use client";
import { useEffect, useMemo, useState } from "react";
import type { AdGroup, PlanItem } from "@/lib/marketing";

const SITE = "https://customlearntoread.com";
const TABS = [["Post", "Posts"], ["Video", "Videos"], ["Ads", "Ads"], ["Creator", "Creators"], ["Email", "Emails"], ["Etsy", "Etsy"]] as const;
const ABOUT: Record<string, string> = {
  Post: "Tap Yes on the ones you like. Nothing goes out without a Yes.",
  Video: "Short videos to film on your phone. Real hands and real books do better than anything polished.",
  Ads: "Pick a sport and a place. You get a finished ad to paste into Facebook and Instagram.",
  Creator: "Parents and reading teachers worth a free book. Copy the note, send it from your own Instagram, then tap Sent.",
  Email: "Emails for past customers and anyone who asks to hear from you. Copy and send.",
  Etsy: "Shop listings. Copy each one into Etsy.",
};
const day = (d: string) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "Any time");
const monthOf = (d: string) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "Any time");
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function Copy({ text, label = "Copy words" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="mk-btn" onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1600); }}>
      {ok ? "Copied" : label}
    </button>
  );
}

export default function MarketingClient({ plan, ads, from, today, error }: { plan: PlanItem[]; ads: AdGroup[]; from: Record<string, number>; today: string; error: string }) {
  const [items, setItems] = useState(plan);
  const [tab, setTab] = useState<string>("Post");
  const [show, setShow] = useState<"Ready" | "Approved" | "Rest">("Ready");
  const [count, setCount] = useState(6);
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState({ words: "", headline: "" });
  const [problem, setProblem] = useState(error);
  const [busy, setBusy] = useState(false);

  const save = async (ids: string[], change: Partial<PlanItem>) => {
    setBusy(true); setProblem("");
    const before = items;
    setItems((all) => all.map((i) => (ids.includes(i.id) ? { ...i, ...change } : i)));
    try {
      const pic = items.find((i) => i.id === ids[0])?.picture;
      const res = await fetch("/api/admin/marketing", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, picture: pic, ...change }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      if (d.image) setItems((all) => all.map((i) => (i.id === ids[0] && i.kind === "Post" ? { ...i, image: d.image } : i)));
      return true;
    } catch (e: any) {
      setItems(before); setProblem(e?.message || "That didn't save. Try again."); return false;
    } finally { setBusy(false); }
  };

  const mine = useMemo(() => items.filter((i) => i.kind === tab), [items, tab]);
  const inView = mine.filter((i) => (show === "Rest" ? i.status === "Done" || i.status === "Skipped" : i.status === show));
  const n = (k: string, s: string) => items.filter((i) => i.kind === k && i.status === s).length;
  const shown = inView.slice(0, count);
  const firstMonth = inView[0]?.date ? monthOf(inView[0].date) : "";
  const wholeMonth = inView.filter((i) => i.date && monthOf(i.date) === firstMonth);
  const yes = tab === "Creator" ? "Sent" : tab === "Etsy" ? "Listed" : "Yes";
  const yesStatus = tab === "Creator" || tab === "Etsy" ? "Done" : "Approved";

  return (
    <div className="mk">
      <header className="mk-top"><h1>Marketing</h1><a className="mk-btn" href="/admin">Orders</a></header>
      <nav className="mk-tabs" aria-label="Kinds of marketing">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} aria-pressed={tab === k} onClick={() => { setTab(k); setShow("Ready"); setCount(6); setEditing(""); }}>
            {label}{k !== "Ads" && n(k, "Ready") > 0 && <b>{n(k, "Ready")}</b>}
          </button>
        ))}
      </nav>
      <p className="mk-about">{ABOUT[tab]}</p>
      {problem && <p className="mk-problem" role="alert">{problem}</p>}

      {tab === "Ads" ? <Ads ads={ads} from={from} /> : (
        <>
          <div className="mk-filter">
            {([["Ready", "For you"], ["Approved", "Approved"], ["Rest", "Done"]] as const).filter(([k]) => k !== "Approved" || yesStatus === "Approved").map(([k, label]) => (
              <button key={k} type="button" className={show === k ? "on" : ""} aria-pressed={show === k} onClick={() => { setShow(k); setCount(6); }}>{label}</button>
            ))}
          </div>
          {show === "Ready" && yesStatus === "Approved" && wholeMonth.length > 1 && (
            <button type="button" className="mk-btn mk-wide" disabled={busy} onClick={() => save(wholeMonth.map((i) => i.id), { status: "Approved" })}>
              Yes to all {wholeMonth.length} for {firstMonth}
            </button>
          )}
          {shown.length === 0 && <p className="mk-empty">{show === "Ready" ? "All caught up. New ones show up here by themselves." : "Nothing here yet."}</p>}
          {shown.map((i) => (
            <article key={i.id} className="mk-card">
              {i.image && <img src={i.image} alt={`Picture that says: ${i.headline}`} width={1080} height={1350} loading="lazy" />}
              <div className="mk-body">
                <p className="mk-date">{i.kind === "Creator" || i.kind === "Etsy" ? "" : day(i.date)}{i.date && i.date < today && i.status !== "Done" && i.kind !== "Creator" && i.kind !== "Etsy" ? " (date has passed)" : ""}</p>
                <h2>{i.title}</h2>
                {editing === i.id ? (
                  <form onSubmit={async (e) => { e.preventDefault(); if (await save([i.id], i.kind === "Post" ? draft : { words: draft.words })) setEditing(""); }}>
                    {i.kind === "Post" && <label>Big words on the picture<input value={draft.headline} maxLength={90} onChange={(e) => setDraft({ ...draft, headline: e.target.value })} /></label>}
                    <label>Words<textarea rows={9} value={draft.words} onChange={(e) => setDraft({ ...draft, words: e.target.value })} /></label>
                    <div className="mk-row"><button className="mk-btn mk-yes" disabled={busy}>Save</button><button type="button" className="mk-btn" onClick={() => setEditing("")}>Cancel</button></div>
                  </form>
                ) : (
                  <>
                    {i.kind === "Creator" && i.notes && <p className="mk-why">{i.notes}</p>}
                    <p className="mk-words">{i.words}</p>
                    {i.kind !== "Creator" && i.notes && <p className="mk-why">{i.notes}</p>}
                    <div className="mk-row">
                      {i.status === "Ready" && <button type="button" className="mk-btn mk-yes" disabled={busy} onClick={() => save([i.id], { status: yesStatus })}>{yes}</button>}
                      {i.status !== "Ready" && <button type="button" className="mk-btn" disabled={busy} onClick={() => save([i.id], { status: "Ready" })}>Move back</button>}
                      {i.status === "Approved" && <button type="button" className="mk-btn" disabled={busy} onClick={() => save([i.id], { status: "Done" })}>It&apos;s posted</button>}
                      <button type="button" className="mk-btn" onClick={() => { setEditing(i.id); setDraft({ words: i.words, headline: i.headline }); }}>Change</button>
                      {i.status === "Ready" && <button type="button" className="mk-btn" disabled={busy} onClick={() => save([i.id], { status: "Skipped" })}>Skip</button>}
                    </div>
                    <div className="mk-row mk-small">
                      <Copy text={i.kind === "Post" && i.link ? `${i.words}\n\n${i.link}` : i.words} label={i.kind === "Creator" ? "Copy note" : "Copy words"} />
                      {i.image && <a className="mk-btn" href={i.image} download={`${slug(i.title)}.jpg`}>Save picture</a>}
                      {i.kind === "Creator" && i.link && <a className="mk-btn" href={i.link} target="_blank" rel="noreferrer">Open their page</a>}
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}
          {inView.length > count && <button type="button" className="mk-btn mk-wide" onClick={() => setCount(count + 12)}>Show more ({inView.length - count})</button>}
        </>
      )}
    </div>
  );
}

function Ads({ ads, from }: { ads: AdGroup[]; from: Record<string, number> }) {
  const [g, setG] = useState(0);
  const [f, setF] = useState(0);
  const [v, setV] = useState(0);
  const [image, setImage] = useState("");
  const ad = ads[g];
  const fan = ad?.fans[f];
  const put = (t: string) => t.replaceAll("{place}", fan?.place || "").replace(/\s{2,}/g, " ").trim();
  const headline = ad ? put(ad.headline) : "";
  useEffect(() => {
    if (!headline || !ad) return;
    let live = true;
    fetch(`/api/admin/marketing?${new URLSearchParams({ h: headline, p: ad.picture })}`).then((r) => r.json()).then((d) => live && setImage(d.image || "")).catch(() => live && setImage(""));
    return () => { live = false; };
  }, [headline, ad]);
  if (!ad) return <p className="mk-empty">No ads yet.</p>;
  const words = (ad.words[v] || ad.words[0] || "").split("\n").map(put).join("\n");
  const everywhere = !fan || fan.place === "Everywhere";
  const link = `${SITE}/for/${ad.page}?${everywhere ? "" : `place=${encodeURIComponent(fan!.place)}&`}from=ad-${ad.page}${everywhere ? "" : `-${slug(fan!.place)}`}`;
  const results = Object.entries(from).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="mk-pick">
        <label>Sport or interest<select value={g} onChange={(e) => { setG(Number(e.target.value)); setF(0); setV(0); }}>{ads.map((a, i) => <option key={a.id} value={i}>{a.name}</option>)}</select></label>
        {ad.fans.length > 1 && <label>Fans<select value={f} onChange={(e) => setF(Number(e.target.value))}>{ad.fans.map((x, i) => <option key={i} value={i}>{x.type && x.type !== x.place ? `${x.place} (${x.type})` : x.place}</option>)}</select></label>}
      </div>
      <article className="mk-card">
        {image && <img src={image} alt={`Ad picture that says: ${headline}`} width={1080} height={1350} />}
        <div className="mk-body">
          {ad.words.length > 1 && <div className="mk-filter">{ad.words.map((_, i) => <button key={i} type="button" className={v === i ? "on" : ""} aria-pressed={v === i} onClick={() => setV(i)}>Version {i + 1}</button>)}</div>}
          <h2>{headline}</h2>
          <p className="mk-words">{words}</p>
          <div className="mk-row mk-small">
            <Copy text={words} /><Copy text={headline} label="Copy headline" /><Copy text={link} label="Copy link" />
            {image && <a className="mk-btn" href={image} download={`ad-${slug(headline)}.jpg`}>Save picture</a>}
            <a className="mk-btn" href={link} target="_blank" rel="noreferrer">See the page</a>
          </div>
        </div>
      </article>
      <section className="mk-how">
        <h2>Who sees it</h2>
        <dl>
          <dt>Where</dt><dd>{everywhere ? "United States" : `${fan!.place} and nearby`}</dd>
          <dt>Interests to type</dt><dd>{[!everywhere && fan!.type, ad.alsoType].filter(Boolean).join(", ")}</dd>
          <dt>Parents</dt><dd>Parents with preschoolers, and parents with early school-age children</dd>
          <dt>Best months</dt><dd>{ad.months}</dd>
          <dt>First try</dt><dd>$10 a day for 5 days. Keep it only if the ads cost less per order than you clear on a book.</dd>
        </dl>
        <p className="mk-why">Use a team&apos;s name only to choose who sees the ad. The ad and the book can&apos;t use team names, logos or players without a license.</p>
      </section>
      <section className="mk-how">
        <h2>What&apos;s working</h2>
        {results.length ? <dl>{results.map(([k, c]) => <div key={k} className="mk-res"><dt>{k}</dt><dd>{c} {c === 1 ? "order" : "orders"}</dd></div>)}</dl> : <p className="mk-why">Orders that come from an ad or a post will be counted here.</p>}
      </section>
    </>
  );
}
