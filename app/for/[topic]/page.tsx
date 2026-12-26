import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
import { TOPICS, cleanPlace, topicBySlug } from "@/lib/topics";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
type Props = { params: { topic: string }; searchParams: Record<string, string | string[] | undefined> };

export function generateMetadata({ params }: Props): Metadata {
  const t = topicBySlug(params.topic);
  if (!t) return {};
  const title = `${t.label} Book for Kids Learning to Read, Starring Your Child`;
  const description = `A made-for-them ${t.label.toLowerCase()} story with your child's name and look, written at the reading level you pick. 32 color pages, free US shipping.`;
  const url = `${siteUrl}/for/${t.slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website", images: [{ url: "/og-covers.png", width: 1200, height: 630 }] } };
}

export default function TopicPage({ params, searchParams }: Props) {
  const t = topicBySlug(params.topic);
  if (!t) notFound();
  const place = cleanPlace(searchParams.place);
  const low = t.label.toLowerCase();
  const order = `/order?loves=${encodeURIComponent(t.loves)}`;
  const from = Math.min(...FOR_SALE.map((p) => p.priceCents)) / 100;
  const headline = place && /fan$/.test(t.fan) ? `A book for your little ${place} ${t.fan}` : `A ${low.replace(/s$/, "")} book starring your child`;
  const faq = [
    { q: "Is my child really in the book?", a: "Yes. They're the main character, by name and by look. You add a photo or describe them, and we draw them." },
    { q: "How do I pick the level?", a: "Show them two short samples on the order page. If they get stuck a lot, pick the easier one. You can tell us more in the notes." },
    { q: "How long does it take?", a: `${SHIPPING_NOTE} US shipping is free.` },
    ...(/fan$/.test(t.fan) ? [{ q: "Can you put our team in the book?", a: "We can use your child's favorite colors and jersey number. We don't use real team names, logos or players, because those belong to the teams." }] : []),
  ];
  return (
    <>
      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">Made for one kid: yours</p>
          <h1>{headline}</h1>
          <p className="subhead">{t.lead}</p>
          <div className="cta-row">
            <Link className="button primary" href={order}>Make their book</Link>
            <Link className="button secondary" href="/#how">See how it works</Link>
          </div>
          <p style={{ marginTop: 16, fontWeight: 700 }}>From ${from.toFixed(0)}. 32 color pages. Free US shipping.</p>
        </div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <Image src={t.picture.src} width={t.picture.w} height={t.picture.h} alt={t.picture.alt} priority sizes="(max-width: 900px) 70vw, 380px"
            style={{ width: "min(70vw, 360px)", height: "auto", mixBlendMode: t.picture.h > t.picture.w ? "normal" : "multiply", borderRadius: t.picture.h > t.picture.w ? 10 : 0, boxShadow: t.picture.h > t.picture.w ? "0 16px 40px rgba(0,0,0,.22)" : "none" }} />
        </div>
      </section>

      <section className="promise">
        <h2>Words they can really read</h2>
        <p>You pick the level. We write every page to match it, and check each word by how it sounds.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 28, justifyContent: "center", margin: "26px 0 4px" }}>
          {[["Just starting", t.one], ["Reading short sentences", t.three]].map(([k, line]) => (
            <figure key={k} style={{ margin: 0, maxWidth: 340 }}>
              <blockquote style={{ margin: 0, fontSize: "1.7rem", lineHeight: 1.35, fontWeight: 700 }}>{line}</blockquote>
              <figcaption style={{ marginTop: 6 }}>{k}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="section muted">
        <div className="section-heading"><h2>Story ideas to steal</h2></div>
        <ul style={{ maxWidth: 520, margin: "0 auto", padding: "0 0 0 20px", fontSize: "1.15rem", lineHeight: 1.9 }}>
          {t.ideas.map((i) => <li key={i}>{i}</li>)}
        </ul>
        <p style={{ textAlign: "center", marginTop: 18 }}>Or tell us something only your family would know. Those make the best books.</p>
        <div className="cta-row" style={{ justifyContent: "center", marginTop: 22 }}>
          <Link className="button primary" href={order}>Make their book</Link>
        </div>
      </section>

      <section className="section">
        <div className="section-heading"><h2>Questions</h2></div>
        <div className="faq-list">{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        <p style={{ textAlign: "center", marginTop: 28 }}>
          More books: {TOPICS.filter((x) => x.slug !== t.slug).map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link href={`/for/${x.slug}`}>{x.label.toLowerCase()}</Link></span>)}
        </p>
      </section>
    </>
  );
}
