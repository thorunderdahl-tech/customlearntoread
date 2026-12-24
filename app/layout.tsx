import MobileCta from "./components/MobileCta";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import FooterSignup from "./components/FooterSignup";
import SiteHeader from "./components/SiteHeader";
import localFont from "next/font/local";
import "./globals.css";

// Grandstander has the single-story a and g that beginning readers are taught.
const body = localFont({ src: "./fonts/nunito.woff2", weight: "200 1000", variable: "--font-body", display: "swap" });
const heading = localFont({ src: "./fonts/grandstander.woff2", weight: "100 900", variable: "--font-heading", display: "swap" });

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
    images: [{ url: "/og-covers.png", width: 1200, height: 630, alt: "CustomLearnToRead sample book covers" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CustomLearnToRead",
    description:
      "Personalized learn-to-read books your child will actually want to read.",
    images: ["/og-covers.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body>
        <SiteHeader />
        <main>{children}</main>
        <MobileCta />
        <footer className="site-footer">
          <FooterSignup />
          <p>CustomLearnToRead &mdash; Personalized beginning-reader books.</p>
          <p className="fine-print">
            <a href="/privacy">Privacy</a> &middot; <a href="/terms">Terms</a> &middot;{" "}
            <a href="/guarantee">Guarantee</a> &middot;
            Privacy-first. Kid-centered. Built for early reading confidence.
          </p>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
