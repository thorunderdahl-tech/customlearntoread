"use client";

import { useEffect, useRef } from "react";
import { AGREEMENT, STATES, THINGS_AGREEMENT, thingsProblem, consentProblem, CONSENT_VERSION, takesPhotos } from "@/lib/photoConsent";

type Answers = { photo_state: string; photo_who: boolean; photo_use: boolean; photo_name: string };

/** Everything filled in? The photo button shows up then, and adding the first photo saves the signature. */
export const readyToSign = (a: Answers) =>
  consentProblem({ version: CONSENT_VERSION, state: a.photo_state, who: a.photo_who, use: a.photo_use, name: a.photo_name }) === null;

/** Stands where the upload button will be. The button appears once this is filled in, and no photo leaves the phone until it is saved. */
export default function PhotoAgreement({ child, state, update, onFiles, onWhy, onDescribe, busy, problem }: {
  child: string;
  state: Answers;
  update: (change: Partial<Answers>) => void;
  onFiles: (files: FileList | null) => void;
  onWhy: () => void;
  onDescribe: () => void;
  busy: boolean;
  problem: React.ReactNode;
}) {
  const them = child || "your child";
  const blocked = state.photo_state !== "" && !takesPhotos(state.photo_state);
  const ready = readyToSign(state);
  return (
    <div className="photo-agree">
      <label>
        What state does {them} live in?
        <select value={state.photo_state} onChange={(e) => update({ photo_state: e.target.value })}>
          <option value="">Pick one</option>
          {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      {blocked && (
        <p className="look-note waiting" role="status">
          <span>We don&apos;t take photos of children who live in Illinois or Washington, but we&apos;d love to make this book.{" "}
          <button type="button" className="linkish" onClick={onDescribe}>Tell us how {them} looks</button> and we&apos;ll draw from that.</span>
        </p>
      )}
      {state.photo_state !== "" && !blocked && (
        <>
          <div className="agree-item">
            <label className="check-row">
              <input type="checkbox" checked={state.photo_who} onChange={(e) => update({ photo_who: e.target.checked })} />
              <span>{AGREEMENT.who}</span>
            </label>
            <p className="fine">{AGREEMENT.where} <button type="button" className="linkish" onClick={onWhy}>Why we ask</button></p>
          </div>
          <div className="agree-item">
            <label className="check-row">
              <input type="checkbox" checked={state.photo_use} onChange={(e) => update({ photo_use: e.target.checked })} />
              <span>{AGREEMENT.use}</span>
            </label>
            <p className="fine">{AGREEMENT.promise} <button type="button" className="linkish" onClick={onWhy}>How this works</button></p>
          </div>
          <label className="signature">
            Signature
            <input type="text" value={state.photo_name} autoComplete="name" maxLength={80} placeholder="Type your full name" aria-describedby="sign-note" onChange={(e) => update({ photo_name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
          </label>
          <p className="fine" id="sign-note">{AGREEMENT.sign} <button type="button" className="linkish" onClick={onWhy}>Read all of it</button></p>
          {problem}
          <div aria-live="polite">
            {ready ? (
              <label className="photo-add">
                <input type="file" accept="image/*" multiple className="visually-hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} disabled={busy} />
                <span aria-hidden="true">{busy ? "..." : "+"}</span>
                <span className="photo-add-text">{busy ? "Saving..." : `Add a photo of ${them}`}</span>
              </label>
            ) : (
              <p className="photo-soon">Your photo button shows up here once both boxes are checked and you&apos;ve signed.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

type Things = { things_ok: boolean; things_name: string };
export const readyForThings = (a: Things) => thingsProblem({ version: CONSENT_VERSION, things: a.things_ok, name: a.things_name }) === null;

/** Signed before photos of a pet, a toy or a place. The photo button shows up below it once it's filled in. */
export function ThingsAgreement({ state, update, problem }: { state: Things; update: (change: Partial<Things>) => void; problem: React.ReactNode }) {
  return (
    <div className="photo-agree">
      <div className="agree-item">
        <label className="check-row">
          <input type="checkbox" checked={state.things_ok} onChange={(e) => update({ things_ok: e.target.checked })} />
          <span>{THINGS_AGREEMENT.things}</span>
        </label>
        <p className="fine">{THINGS_AGREEMENT.use} <a href="/photo-policy" target="_blank" rel="noopener">Photo policy</a></p>
      </div>
      <label className="signature">
        Signature
        <input type="text" value={state.things_name} autoComplete="name" maxLength={80} placeholder="Type your full name" aria-describedby="things-note" onChange={(e) => update({ things_name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
      </label>
      <p className="fine" id="things-note">{THINGS_AGREEMENT.sign}{!readyForThings(state) && " Your photo button shows up here next."}</p>
      {problem}
    </div>
  );
}

/** The pop-out behind "Why we ask": plain words first, then the exact agreement. */
export function PhotoInfo({ onClose }: { onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); before?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Your photos, and why we ask">
      <div className="modal-card photo-info" onClick={(e) => e.stopPropagation()}>
        <button ref={close} type="button" className="modal-close" onClick={onClose} aria-label="Close">&times;</button>
        <h3>Your photos, and why we ask</h3>
        <p>Photos are optional. You can always describe your child instead.</p>
        <h4>Why is there an agreement?</h4>
        <p>It&apos;s a photo of your child, so you should know where it goes. Privacy laws also differ from state to state, and some have special rules for software that looks at faces. Rather than a different form for each state, we use one careful form for everyone who sends photos. For children in Illinois and Washington, we skip photos and draw from your words.</p>
        <h4>Who can say yes?</h4>
        <p>A parent or legal guardian. If you&apos;re a grandparent, aunt or friend, ask them to sign this part with you, even if you took the picture. Please skip school and studio portraits unless the photographer said yes. The photographer usually owns those.</p>
        <h4>What is &ldquo;face data&rdquo;?</h4>
        <p>To draw your child, AI services look at the face in the photo, and that can create data about it while they work. We don&apos;t measure faces, use facial recognition or try to identify anyone.</p>
        <h4>Who sees the photos?</h4>
        <p>We do, and so do the AI services and the storage company that help us make your book. They&apos;re kept in private storage. We don&apos;t sell them, post them, use them in ads or use them to train AI.</p>
        <h4>When are they deleted?</h4>
        <p>We keep them for two weeks after your book arrives, in case something needs fixing. Then we delete our copies, and we finish within 30 days of the day it arrived. The exact times are below.</p>
        <details className="more">
          <summary>The exact words you&apos;re signing</summary>
          <ol>{Object.values(AGREEMENT).map((t) => <li key={t}>{t}</li>)}</ol>
        </details>
        <p><a href="/photo-policy" target="_blank" rel="noopener">Read the full photo policy</a></p>
        <button type="button" className="button primary" onClick={onClose}>Got it</button>
      </div>
    </div>
  );
}
