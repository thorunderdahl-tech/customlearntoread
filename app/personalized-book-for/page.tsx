import type { Metadata } from "next";
import "../home.css";
import Link from "next/link";
import { LandingHero } from "../HomeParts";
import { SHIPS_WITHIN } from "@/lib/products";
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
      <div className="ap" id="top">
        <LandingHero title={<>A book with their <em>name</em> on it</>} foot={`From $49. 32 color pages. Free US shipping. Allow about ${SHIPS_WITHIN}.`} coverKey="dinosaurs" choose />
      </div>

      <section className="section">
        <details className="names-more">
          <summary>See a page for a popular name</summary>
          <ul className="name-grid">
            {names.map((name) => (
              <li key={name}>
                <Link href={`/personalized-book-for/${nameToSlug(name)}`}>Book for {name}</Link>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </>
  );
}
