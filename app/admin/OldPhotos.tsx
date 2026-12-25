"use client";

import { useEffect, useState } from "react";

type Counts = { ready: boolean; linked: number; atCloudinary: number; publicFiles: number };
const n = (x: number) => `${x} photo${x === 1 ? "" : "s"}`;

/** Shows only while photos from before private storage are still public. */
export default function OldPhotos() {
  const [c, setC] = useState<Counts | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch("/api/admin/photos").then((r) => (r.ok ? r.json() : null)).then(setC).catch(() => {});
  }, []);

  async function run(step: "move" | "delete") {
    if (step === "delete" && !window.confirm(`Delete ${n(c!.publicFiles)} from public storage? Each one has a private copy. This can't be undone.`)) return;
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/admin/photos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "That didn't work.");
      setC(d.now);
      setNote(step === "move"
        ? `Moved ${n(d.moved)}.${d.failed ? ` ${n(d.failed)} couldn't be copied and stayed where they were.` : ""}${d.left ? ` ${d.left} still to go: tap Move again.` : ""}`
        : `Deleted ${n(d.deleted)} from public storage.${d.kept ? ` Kept ${d.kept} with no private copy yet.` : ""} Tap Refresh before you open an order.`);
    } catch (e: any) {
      setNote(e?.message || "That didn't work.");
    }
    setBusy(false);
  }

  if (!c || (!c.linked && !c.publicFiles && !note)) return null;
  return (
    <div className="ship-box" style={{ marginTop: 16 }}>
      {c.linked > 0 ? (
        <p><strong>{n(c.linked)} from older orders can still be opened by anyone with the link.</strong> Move them to private storage. Orders keep their photos.</p>
      ) : c.publicFiles > 0 ? (
        <p><strong>Orders now use private copies.</strong> The {n(c.publicFiles)} in the old public storage can go.</p>
      ) : (
        <p><strong>Nothing public is left in Vercel.</strong> Photos at Cloudinary have to be deleted in Cloudinary.</p>
      )}
      {!c.ready && <p>Private storage isn&rsquo;t connected yet.</p>}
      {c.linked > 0 && <button type="button" className="admin-btn admin-btn-dark" disabled={busy || !c.ready} onClick={() => run("move")}>{busy ? "Moving..." : "Move them"}</button>}
      {c.linked === 0 && c.publicFiles > 0 && <button type="button" className="admin-btn admin-btn-dark" disabled={busy || !c.ready} onClick={() => run("delete")}>{busy ? "Deleting..." : "Delete the public copies"}</button>}
      {note && <p role="status">{note}</p>}
    </div>
  );
}
