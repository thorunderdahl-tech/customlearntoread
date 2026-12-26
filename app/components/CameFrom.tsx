"use client";
import { useEffect } from "react";
import { CAME_FROM_KEY } from "@/lib/cameFrom";

/** Remembers which ad or post brought a family here, so the order can say so. Kept in their own browser. */
export default function CameFrom() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = (q.get("from") || q.get("utm_campaign") || q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60);
    if (!v) return;
    try { localStorage.setItem(CAME_FROM_KEY, JSON.stringify({ v, at: Date.now() })); } catch { /* private window */ }
  }, []);
  return null;
}
