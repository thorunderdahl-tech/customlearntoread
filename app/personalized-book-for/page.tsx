import type { Metadata } from "next";
import Link from "next/link";
import { POPULAR_NAMES, nameToSlug } from "@/lib/names";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread-z3hs.vercel.app";

export const metadata: Metadata = {
  title: "Personalized Books by Name | Custom Learn-to-Read Stories",
  description:
    "Find a personalized learn-to-read book for your child by name. Custom beginning-reader stories made with their name, look, and favorite things.",
  alternates: { canonical: `${siteUrl}/personalized-book-for` },
};

export default function PersonalizedBooksIndex() {
  const names = [...POPULAR_NAMES].sort((a, b) => a.localeCompare(b));
  return (
    <>
      <section className="center-narrow">
        <p className="eyebrow">Personalized beginning-reader books</p>
        <h1 className="painted">A custom book for every little <em>reader</em></h1>
        <p>
          Pick a name to see it on a cover, or{" "}
          <Link href="/order" style={{ borderBottom: "2px solid var(--blue)" }}>
            start a book
          </Link>{" "}
          with any name. Your child is the star, by name and by look.
        </p>
      </section>

      <section className="section muted">
        <div className="section-heading">
          <h2 className="painted">Popular <em className="red">names</em></h2>
          <p>Don&apos;t see your child&apos;s name? Every name works. Just start an order.</p>
        </div>
        <ul className="name-grid">
          {names.map((name) => (
            <li key={name}>
              <Link href={`/personalized-book-for/${nameToSlug(name)}`}>
                Book for {name}
              </Link>
            </li>
          ))}
        </ul>
        <div className="cta-row" style={{ justifyContent: "center", marginTop: 32 }}>
          <Link className="button primary" href="/order">
            Create my child&apos;s book
          </Link>
        </div>
      </section>
    </>
  );
}
