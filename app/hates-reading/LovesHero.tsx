"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { COVERS, coverFor } from "@/lib/covers";
import { CAME_FROM_KEY } from "@/lib/cameFrom";
import NameCover from "../NameCover";
import { start } from "../HomeParts";

const PAGE_NAME = "hates-reading-page";

/** The top of this page asks what they love, not their name. What a parent types picks the cover and goes along to the order form. */
export default function LovesHero({ foot }: { foot: string }) {
  const go = useRouter().push;
  const [love, setLove] = useState("");
  const cover = coverFor(love) || COVERS[0];
  const at = COVERS.indexOf(cover);
  const behind = [COVERS[(at + 2) % COVERS.length], COVERS[(at + 6) % COVERS.length]];

  // So an order can say it came from this page. A link that names its own post or ad wins.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("from") || q.get("utm_campaign") || q.get("utm_source")) return;
    try { localStorage.setItem(CAME_FROM_KEY, JSON.stringify({ v: PAGE_NAME, at: Date.now() })); } catch { /* private window */ }
  }, []);

  return (
    <div className="ap-top">
      <section className="ap-hero fan hr-hero">
        <div className="ap-hero-copy">
          <h1>They <em className="red">hate</em> reading? Let&rsquo;s make them the <em>star</em> of what they love.</h1>
          <form onSubmit={(e) => { e.preventDefault(); start(go, { love: love.trim() || undefined }); }}>
            <label htmlFor="hr-love">What can&rsquo;t they stop talking about?</label>
            <div className="ap-field">
              <input id="hr-love" value={love} onChange={(e) => setLove(e.target.value.slice(0, 60))} placeholder="Sharks" autoComplete="off" enterKeyHint="go" />
              <button className="ap-btn" type="submit">Make that book</button>
            </div>
          </form>
          <p className="ap-small">{foot}</p>
          <div className="ap-pick" role="group" aria-label="Or tap one">
            {COVERS.map((c) => (
              <button key={c.key} type="button" aria-pressed={love === c.loves} onClick={() => setLove(c.loves)}>{c.label}</button>
            ))}
          </div>
        </div>
        <div className="ap-hero-art">
          <div className="ap-stack">
            {behind.map((c) => <div key={c.key} className="ap-cover back" aria-hidden="true"><NameCover cover={c} name="" sizes="(max-width: 800px) 40vw, 300px" /></div>)}
            <div className="ap-cover"><NameCover cover={cover} name="" priority sizes="(max-width: 800px) 52vw, 400px" /></div>
          </div>
          <p className="ap-small">Sample covers. Yours can be about anything they love, and we draw your child.</p>
        </div>
      </section>
    </div>
  );
}
