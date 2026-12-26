"use client";

import { Analytics } from "@vercel/analytics/next";

/** Counts page visits. Everything after "?" is dropped first, because a link can carry a child's name, the free
 * code or an order number. Our own pages and families' private books are never counted. */
export function cleanVisit<T extends { url: string }>(event: T): T | null {
  const u = new URL(event.url);
  if (/^\/(admin|books|api)(\/|$)/.test(u.pathname)) return null;
  const path = u.pathname.replace(/^\/personalized-book-for\/.+/, "/personalized-book-for/a-name");
  return { ...event, url: u.origin + path };
}

export default function Visits() {
  return <Analytics beforeSend={cleanVisit} />;
}
