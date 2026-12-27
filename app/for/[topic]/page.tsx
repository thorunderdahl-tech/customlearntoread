import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
import { LandingHero } from "../../HomeParts";
import EmailUs from "../../components/EmailUs";
import "../../home.css";
import { TOPICS, cleanPlace, topicBySlug } from "@/lib/topics";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com";
type Props = { params: { topic: string }; searchParams: Record<string, string | string[] | undefined> };

/** "Dinosaurs" is a "Dinosaur" book, "Princesses" a "Princess" book. */
const single = (label: string) => label.replace(/(ss)es$|s$/, "$1");

export function generateMetadata({ params }: Props): Metadata {
  const t = topicBySlug(params.topic);
  if (!t) return {};
  const title = `${single(t.label)} Book for Kids Learning to Read, Starring Your Child`;
  const description = `A made-for-them ${single(t.label).toLowerCase()} story with your child's name and look, written at the reading level you pick. 32 color pages, free US shipping.`;
  const url = `${siteUrl}/for/${t.slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website", images: [{ url: "/og-books.png", width: 1200, height: 630 }] } };
}

export default function TopicPage({ params, searchParams }: Props) {
  const t = topicBySlug(params.topic);
  if (!t) notFound();
  const place = cleanPlace(searchParams.place);
  const low = t.label.toLowerCase();
  const order = `/order?loves=${encodeURIComponent(t.loves)}`;
  const from = Math.min(...FOR_SALE.map((p) => p.priceCents)) / 100;
  const headline = place && /fan$/.test(t.fan) ? `A book for your little ${place} ${t.fan}` : t.headline || `A ${single(low)} book starring your child`;
  const faq = [
    { q: "Is my child really in the book?", a: "Yes. They're the main character, by name and by look. You add a photo or describe them, and we draw them." },
    { q: "How do I pick the level?", a: "Show them two short samples on the order page. If they get stuck a lot, pick the easier one. You can tell us more in the notes." },
    { q: "How long does it take?", a: `${SHIPPING_NOTE} US shipping is free.` },
    ...(/fan$/.test(t.fan) ? [{ q: "Can you put our team in the book?", a: "We can use your child's favorite colors and jersey number. We don't use real team names, logos or players, because those belong to the teams." }] : []),
    ...(t.slug === "pets" ? [{ q: "Can you draw our real pet?", a: "Yes. Tell us their name, color and habits on the order form. If you're the child's parent or guardian, you can add a photo of your pet too." }] : []),
  ];
  return (
    <>
      <div className="ap" id="top">
        <LandingHero title={headline} sub={t.lead} foot={`From $${from.toFixed(0)}. 32 color pages. Free US shipping.`} coverKey={t.cover} />
      </div>

      <section className="promise">
        <h2>Words picked for their level</h2>
        <p>You pick the level. We write every page to match it, and check every word.</p>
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
        <EmailUs />
        <p className="email-us">
          More books: {TOPICS.filter((x) => x.slug !== t.slug).map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link href={`/for/${x.slug}`}>{x.label.toLowerCase()}</Link></span>)}.{" "}
          Buying a gift? <Link href="/for/grandparents">For grandparents</Link>
        </p>
      </section>
    </>
  );
}
