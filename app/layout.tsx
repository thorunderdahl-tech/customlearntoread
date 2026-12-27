import type { Metadata } from "next";
import FooterSignup from "./components/FooterSignup";
import CameFrom from "./components/CameFrom";
import Visits from "./components/Visits";
import SiteHeader from "./components/SiteHeader";
import localFont from "next/font/local";
import "./globals.css";

// One clean typeface for the site. The playful lettering belongs to the book covers.
const body = localFont({ src: "./fonts/figtree.woff2", weight: "300 900", variable: "--font-body", display: "swap" });
const book = localFont({ src: "./fonts/chelsea.woff2", variable: "--font-book", display: "swap" });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread-z3hs.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    template: "%s | CustomLearnToRead",
    default: "CustomLearnToRead | Personalized Beginning Reader Books",
  },
  description:
    "Personalized learn-to-read books your child will actually want to read - more than a name swap, a full story made around what they love.",
  openGraph: {
    title: "CustomLearnToRead",
    description:
      "Personalized learn-to-read books your child will actually want to read - more than a name swap.",
    type: "website",
    url: siteUrl,
    images: [{ url: "/og-books.png", width: 1200, height: 630, alt: "CustomLearnToRead sample book covers" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CustomLearnToRead",
    description:
      "Personalized learn-to-read books your child will actually want to read.",
    images: ["/og-books.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${body.variable} ${book.variable}`}>
      <body>
        <CameFrom />
        <SiteHeader />
        <main>{children}</main>
        <footer className="site-footer">
          <FooterSignup />
          <p>CustomLearnToRead &mdash; Personalized beginning-reader books.</p>
          <p className="fine-print">
            <a href="/privacy">Privacy</a> &middot; <a href="/photo-policy">Photos</a> &middot; <a href="/terms">Terms</a> &middot;{" "}
            <a href="/guarantee">Guarantee</a> &middot;
            Privacy-first. Kid-centered. Built for early reading confidence.
          </p>
        </footer>
        <Visits />
      </body>
    </html>
  );
}
