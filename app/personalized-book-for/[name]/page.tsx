import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
import { LandingHero } from "../../HomeParts";
import "../../home.css";
import { POPULAR_NAMES, nameToSlug, slugToDisplayName } from "@/lib/names";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread-z3hs.vercel.app";

// Pre-render the popular names at build time; any other name renders on demand.
export function generateStaticParams() {
  return POPULAR_NAMES.map((n) => ({ name: nameToSlug(n) }));
}
export const dynamicParams = true;
export const revalidate = 86400; // re-cache once a day

function displayNameFromParam(param: string): string {
  return slugToDisplayName(decodeURIComponent(param || ""));
}

export function generateMetadata({ params }: { params: { name: string } }): Metadata {
  const name = displayNameFromParam(params.name);
  if (!name) return { title: "Personalized Beginning Reader Books" };
  const title = `Personalized Book for ${name} | A Custom Learn-to-Read Story`;
  const description = `Make a personalized learn-to-read book starring ${name} — written at their reading level, with their name, their look, and the things ${name} loves. Free US shipping.`;
  const url = `${siteUrl}/personalized-book-for/${nameToSlug(name)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: [{ url: "/og-books.png", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og-books.png"] },
  };
}

export default function PersonalizedBookForName({ params }: { params: { name: string } }) {
  const name = displayNameFromParam(params.name);
  if (!name) notFound();

  const orderHref = `/order?child=${encodeURIComponent(name)}`;
  const fromPrice = Math.min(...FOR_SALE.map((p) => p.priceCents)) / 100;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `Personalized Learn-to-Read Book for ${name}`,
    description: `A custom beginning-reader book starring ${name}, written at their reading level with their name, look, and favorite things.`,
    brand: { "@type": "Brand", name: "CustomLearnToRead" },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: fromPrice.toFixed(2),
      highPrice: (Math.max(...FOR_SALE.map((p) => p.priceCents)) / 100).toFixed(2),
      availability: "https://schema.org/InStock",
    },
  };

  const faq = [
    {
      q: `Is the book really personalized for ${name}?`,
      a: `Yes. ${name} is the main character by name and likeness — we draw their hair, eyes, skin tone, glasses, and favorite outfit, and build the whole story around the things ${name} loves.`,
    },
    {
      q: `What reading level will ${name}'s book be?`,
      a: `You pick the level when you order, from Level 1 (Tiny Reader, brand-new) to Level 4 (Confident Reader). We write ${name}'s story to match, with big text, simple words, and lots of repetition for early readers.`,
    },
    {
      q: `How fast can I get it?`,
      a: `${SHIPPING_NOTE} US shipping is free. Rush production, available after checkout, gives your order priority in our production schedule.`,
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="ap" id="top">
        <LandingHero
          title={`A book where ${name} is the hero`}
          sub={`${name}'s name, ${name}'s look and the things ${name} loves, in words ${name} can sound out.`}
          foot={`From $${fromPrice.toFixed(0)}. 32 color pages. Free US shipping.`}
          coverKey="dinosaurs" child={name} choose
        />
      </div>

      <section className="promise">
        <p className="eyebrow">More than a name on the cover</p>
        <h2>Made about {name}. For {name}. At their reading level.</h2>
        <p>
          Most &quot;personalized&quot; books just swap in a name. We build {name}&apos;s
          whole story around what they love — their best friend, their dog, the
          soccer number on their jersey, the things only {name} cares about — and
          write it at the level they&apos;re ready for. Kids read more when the hero
          is them.
        </p>
        <div className="cta-row" style={{ justifyContent: "center", marginTop: 22 }}>
          <Link className="button primary" href={orderHref}>
            Start {name}&apos;s book &rarr;
          </Link>
        </div>
      </section>

      <section className="section muted">
        <div className="section-heading">
          <p className="eyebrow">Questions</p>
          <h2>Making {name}&apos;s book</h2>
        </div>
        <div className="faq-list">
          {faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
        <div className="cta-row" style={{ justifyContent: "center", marginTop: 28 }}>
          <Link className="button primary" href={orderHref}>
            Create {name}&apos;s book
          </Link>
        </div>
      </section>
    </>
  );
}
