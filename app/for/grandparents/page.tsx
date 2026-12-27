import Link from "next/link";
import type { Metadata } from "next";
import { EXTRA_CHARACTER, FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
import { TOPICS } from "@/lib/topics";
import { LandingHero } from "../../HomeParts";
import EmailUs from "../../components/EmailUs";
import "../../home.css";

const url = `${process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com"}/for/grandparents`;
const title = "Personalized Book Gift for a Grandchild Learning to Read";
const description = "Give your grandchild a book where they're the star, drawn to look like them and written at their reading level. No photo needed. Free US shipping.";

export const metadata: Metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", images: [{ url: "/og-books.png", width: 1200, height: 630 }] },
};

// The photo answer has to match AGREEMENT in lib/photoConsent.ts: only a parent or legal guardian can sign it.
const FAQ = [
  { q: "What if I don't have a photo?", a: "You don't need one. Tell us their hair, eyes, skin tone and favorite clothes, and we draw them from that." },
  { q: "I have a photo. Can I use it?", a: "Only a parent or legal guardian can sign our photo agreement. If that isn't you, describe your grandchild instead, or ask their parent to fill out the order with you." },
  { q: "What if I don't know their reading level?", a: "Ask their mom, dad or teacher what they're reading now. The order form shows a sample line for each level. If you're still not sure, pick the easier one." },
  { q: "Can Grandma or Grandpa be in the story?", a: `Yes. You can add another person on the order form for $${EXTRA_CHARACTER.priceCents / 100}. Tell us what they call you, too.` },
  { q: "Will it come in time?", a: `${SHIPPING_NOTE} If there's a birthday coming, put the date in the notes. You can print a free gift card to hand over while we make the book.` },
  { q: "Can you mail it to their house?", a: "Yes, to any US address. Shipping is free." },
];

export default function GrandparentsPage() {
  const from = Math.min(...FOR_SALE.map((p) => p.priceCents)) / 100;
  return (
    <>
      <div className="ap" id="top">
        <LandingHero
          title="A book starring your grandchild"
          sub="Pick what they love. We draw them into the story and write it at their reading level."
          foot={`From $${from.toFixed(0)}. Free US shipping. No photo needed.`}
          coverKey="pets"
          choose
          who="grandchild"
        />
        <section className="ap-three" aria-label="What to have ready">
          <h2>Three things to know before you order.</h2>
          <ul>
            <li><h3>What they love</h3><p>A sport, a pet, a favorite toy. One is plenty.</p></li>
            <li><h3>What they look like</h3><p>Hair, eyes, skin tone and favorite clothes. We draw from your words.</p></li>
            <li><h3>How they read</h3><p>Just starting, or reading short sentences? A parent or teacher will know.</p></li>
          </ul>
        </section>
        <section className="ap-sec ap-one-quote" aria-label="From another grandparent">
          <figure>
            <blockquote>&ldquo;The books are perfect, I can&apos;t wait to see my grandson open them up.&rdquo;</blockquote>
            <figcaption>A grandparent, on books for a grandson</figcaption>
          </figure>
        </section>
      </div>

      <section className="section muted">
        <div className="section-heading">
          <h2>Something to hand them now</h2>
          <p>Each book is made to order, so it takes a few weeks. Print a free gift card with their name on it and give them that first.</p>
        </div>
        <div className="cta-row" style={{ justifyContent: "center" }}>
          <Link className="button primary" href="/order">Make their book</Link>
          <Link className="button secondary" href="/gift-card">Print the gift card</Link>
        </div>
      </section>

      <section className="section">
        <div className="section-heading"><h2>Questions</h2></div>
        <div className="faq-list">{FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        <EmailUs />
        <p className="email-us">
          Books by favorite thing: {TOPICS.map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link href={`/for/${x.slug}`}>{x.label.toLowerCase()}</Link></span>)}
        </p>
      </section>
    </>
  );
}
