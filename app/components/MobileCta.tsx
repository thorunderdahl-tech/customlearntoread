"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// The floating "Create my book" button on phones. It waits until the first screen, which has
// its own button, is scrolled away. Never on the order form, where it covered the questions
// and sent people back to step 1, and never in the owner tools.
export default function MobileCta() {
  const path = usePathname() || "/";
  const [past, setPast] = useState(false);
  useEffect(() => {
    const look = () => setPast(window.scrollY > 700);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, [path]);
  if (!past || /^\/(order|admin|books)(\/|$)/.test(path)) return null;
  return (
    <a className="mobile-cta button primary" href="/order">
      Create my book
    </a>
  );
}
