"use client";

import { useState } from "react";
import { productById, addOnsFor, money } from "@/lib/products";

// Immediate post-purchase upsell shown on the confirmation page. Selecting add-ons
// starts a second Stripe checkout (Stripe Link makes it near one-tap for the card
// they just used). Dismissible — ignoring it just leaves the normal confirmation.
const IN_THE_BOOK = ["extra_character", "read_along", "rush"]; // too late once the book has shipped

export default function UpsellOffers({ productId, orderId, has = "", printed = false }: { productId: string; orderId: string; has?: string; printed?: boolean }) {
  const product = productById(productId);
  const addons = product ? addOnsFor(product).filter((a) => !has.includes(a.name) && !(printed && IN_THE_BOOK.includes(a.id))) : [];
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!product || addons.length === 0) return null;

  const chosen = addons.filter((a) => sel.includes(a.id) && !a.comingSoon);
  const total = chosen.reduce((s, a) => s + a.priceCents, 0);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function addToOrder() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout-addon", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product: productId, orderId, addOnIds: sel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      if (data.url) window.location.href = data.url;
      else throw new Error("No checkout URL returned");
    } catch (e: any) {
      setError(e?.message || "Checkout failed");
      setBusy(false);
    }
  }

  return (
    <div className="more-offers">
      <h2>Make it even more special</h2>
      <p>Add these to this order in one tap. No need to re-enter anything.</p>
      {addons.map((a) => {
        const on = sel.includes(a.id);
        const words = <span><b>{a.name}<i>{a.priceLabel}</i></b><small>{a.blurb}{a.note && ` ${a.note}`}</small></span>;
        return a.comingSoon
          ? <div key={a.id} className="offer later">{words}</div>
          : <label key={a.id} className={`offer${on ? " on" : ""}`}><input type="checkbox" checked={on} onChange={() => toggle(a.id)} />{words}</label>;
      })}
      {error && <div className="notice error" role="alert">{error}</div>}
      <button type="button" className="button primary" style={{ marginTop: 6 }} onClick={addToOrder} disabled={busy || chosen.length === 0}>
        {busy ? "Redirecting…" : chosen.length ? `Add to my order, ${money(total)}` : "Pick an extra"}
      </button>
      <p style={{ fontSize: ".92rem", margin: "10px 0 0" }}>No thanks? Your book is already confirmed. These are optional.</p>
    </div>
  );
}
