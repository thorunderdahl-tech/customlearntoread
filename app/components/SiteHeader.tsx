"use client";

import { useState } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/#levels", label: "Look inside" },
  { href: "/#how", label: "How it works" },
  { href: "/reading-approach", label: "Reading levels" },
  { href: "/#formats", label: "Prices" },
  { href: "/about", label: "Our story" },
  { href: "/#faq", label: "Questions" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <Link className="logo" href="/" aria-label="CustomLearnToRead home" onClick={() => setOpen(false)}>
        <span className="logo-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 8 L15 6.5 L15 25.5 L4 27 Z" fill="currentColor" opacity="0.92" />
            <path d="M28 8 L17 6.5 L17 25.5 L28 27 Z" fill="currentColor" opacity="0.55" />
            <path d="M20.5 3.5 l1 2.6 l2.6 1 l-2.6 1 l-1 2.6 l-1-2.6 l-2.6-1 l2.6-1 Z" fill="#f6c021" />
          </svg>
        </span>
        <span>CustomLearnToRead</span>
      </Link>

      <Link className="button primary nav-cta-small" href="/order" onClick={() => setOpen(false)}>Create</Link>

      <button
        className="nav-toggle"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 8.5h16M4 15.5h16"} />
        </svg>
      </button>

      <nav className={`site-nav${open ? " open" : ""}`}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
        <Link className="button primary nav-cta" href="/order" onClick={() => setOpen(false)}>
          Create a book
        </Link>
      </nav>
    </header>
  );
}
