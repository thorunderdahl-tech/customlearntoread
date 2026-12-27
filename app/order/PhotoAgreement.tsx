"use client";

import type { ReactNode } from "react";
import { AGREEMENT, STATES, takesPhotos } from "@/lib/photoConsent";

type Answers = { photo_state: string; photo_who: boolean; photo_use: boolean; photo_name: string };

/** Stands where the upload button will be. No photo leaves the phone until this is signed and saved. */
export default function PhotoAgreement({ child, state, update, onSign, busy, problem }: {
  child: string;
  state: Answers;
  update: (change: Partial<Answers>) => void;
  onSign: () => void;
  busy: boolean;
  problem: ReactNode;
}) {
  const blocked = state.photo_state !== "" && !takesPhotos(state.photo_state);
  return (
    <div className="photo-agree">
      <p className="photo-upload-label">Want to add photos of {child || "your child"}?</p>
      <label>
        What state does {child || "your child"} live in?
        <select value={state.photo_state} onChange={(e) => update({ photo_state: e.target.value })}>
          <option value="">Pick one</option>
          {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      {blocked && (
        <p className="look-note waiting" role="status">
          We don&apos;t take photos of children who live in Illinois or Washington. We&apos;d still love to make this book. Tell us how {child || "your child"} looks below, and we&apos;ll draw from that.
        </p>
      )}
      {state.photo_state !== "" && !blocked && (
        <>
          <label className="check-row">
            <input type="checkbox" checked={state.photo_who} onChange={(e) => update({ photo_who: e.target.checked })} />
            <span>{AGREEMENT.who}</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={state.photo_use} onChange={(e) => update({ photo_use: e.target.checked })} />
            <span>{AGREEMENT.use}</span>
          </label>
          <p className="hint">{AGREEMENT.keep} <a href="/photo-policy" target="_blank" rel="noopener">Photo policy</a></p>
          <label>
            Type your full name to sign
            <input type="text" value={state.photo_name} autoComplete="name" maxLength={80} onChange={(e) => update({ photo_name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onSign(); } }} />
            <span className="hint">{AGREEMENT.sign}</span>
          </label>
          {problem}
          <button type="button" className="button secondary" onClick={onSign} disabled={busy}>{busy ? "Saving..." : "Sign and add photos"}</button>
          <p className="hint">Not the parent? Ask them to sign this with you, or skip the photos and describe {child || "the child"} below.</p>
        </>
      )}
    </div>
  );
}
