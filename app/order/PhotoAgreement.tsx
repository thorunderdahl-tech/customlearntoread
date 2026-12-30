"use client";

import { useEffect, useRef } from "react";
import { AGREEMENT, PERSON_AGREEMENT, personProblem, STATES, THINGS_AGREEMENT, thingsProblem, consentProblem, CONSENT_VERSION, takesPhotos } from "@/lib/photoConsent";

type Answers = { photo_state: string; photo_who: boolean; photo_use: boolean; photo_name: string };
type Things = { things_ok: boolean; things_name: string };

/** What still needs filling in, in plain words. Null means it is ready to sign. */
export const signProblem = (a: Answers) =>
  consentProblem({ version: CONSENT_VERSION, state: a.photo_state, who: a.photo_who, use: a.photo_use, name: a.photo_name });
export const signPersonProblem = (about: string, a: Answers) =>
  personProblem({ version: CONSENT_VERSION, about, state: a.photo_state, who: a.photo_who, use: a.photo_use, name: a.photo_name });
export const signThingsProblem = (a: Things) => thingsProblem({ version: CONSENT_VERSION, things: a.things_ok, name: a.things_name });

/** Stands where the photos will go. Tapping it opens the agreement, and no photo leaves the phone until that is signed and saved. */
export function PhotoStart({ label, note, onOpen, describe }: { label: string; note: string; onOpen: () => void; describe?: { child: string; onDescribe: () => void } }) {
  if (describe) return (
    <p className="look-note waiting" role="status">
      <span>We don&apos;t take photos of anyone who lives in Illinois or Washington, but we&apos;d love to make this book.{" "}
      <button type="button" className="linkish" onClick={describe.onDescribe}>Tell us how {describe.child} looks</button> and we&apos;ll draw from that.{" "}
      <button type="button" className="linkish" onClick={onOpen}>Wrong state?</button></span>
    </p>
  );
  return (
    <div className="photo-start">
      <button type="button" className="photo-add" aria-haspopup="dialog" onClick={onOpen}>
        <span aria-hidden="true">+</span>
        <span className="photo-add-text">{label}</span>
      </button>
      <p className="hint">{note}</p>
    </div>
  );
}

function PopOut({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    card.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !card.current) return;
      const all = [...card.current.querySelectorAll<HTMLElement>("button, a[href], input, select, summary")].filter((x) => x.offsetParent !== null);
      const first = all[0], last = all[all.length - 1], on = document.activeElement;
      if (e.shiftKey && (on === first || on === card.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && on === last) { e.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = scroll; before?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={card} className="modal-card photo-agree" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="agree-head">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">&times;</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SignAndPick({ name, onName, ready, onMissing, onFiles, busy, note, problem }: {
  name: string; onName: (v: string) => void; ready: boolean; onMissing: () => void; onFiles: (files: FileList | null) => void; busy: boolean; note: string; problem: React.ReactNode;
}) {
  return (
    <>
      <label className="signature">
        Signature
        <input type="text" value={name} autoComplete="name" maxLength={80} placeholder="Type your full name" aria-describedby="sign-note" onChange={(e) => onName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
      </label>
      <p className="fine" id="sign-note">{note}</p>
      {problem}
      {ready ? (
        <label className={`button primary sign-pick${busy ? " busy" : ""}`}>
          <input type="file" accept="image/*" multiple className="visually-hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} disabled={busy} />
          {busy ? "Saving..." : "I agree. Choose photos"}
        </label>
      ) : (
        <button type="button" className="button primary sign-pick" onClick={onMissing}>I agree. Choose photos</button>
      )}
    </>
  );
}

/** The pop-out a parent signs before adding photos of their child, or of someone else in the story (`person`).
 * Every word that is saved with the signature is on it. */
export default function PhotoAgreement({ child, person = false, state, update, onFiles, onMissing, onDescribe, onClose, busy, problem }: {
  child: string;
  person?: boolean;
  state: Answers;
  update: (change: Partial<Answers>) => void;
  onFiles: (files: FileList | null) => void;
  onMissing: () => void;
  onDescribe: () => void;
  onClose: () => void;
  busy: boolean;
  problem: React.ReactNode;
}) {
  const them = child || "your child", words = person ? PERSON_AGREEMENT : AGREEMENT;
  const missing = person ? signPersonProblem(child, state) : signProblem(state);
  const blocked = state.photo_state !== "" && !takesPhotos(state.photo_state);
  return (
    <PopOut title={`Before you add photos of ${them}`} onClose={onClose}>
      <label>
        What state does {them} live in?
        <select value={state.photo_state} onChange={(e) => update({ photo_state: e.target.value })}>
          <option value="">Pick one</option>
          {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      {blocked ? (
        <>
          <p role="status">We don&apos;t take photos of anyone who lives in Illinois or Washington, but we&apos;d love to make this book. Tell us how {them} looks, and we&apos;ll draw from that.</p>
          <button type="button" className="button primary sign-pick" onClick={onDescribe}>Describe {them} instead</button>
        </>
      ) : (
        <>
          <div className="agree-item">
            <label className="check-row">
              <input type="checkbox" checked={state.photo_who} onChange={(e) => update({ photo_who: e.target.checked })} />
              <span>{words.who}</span>
            </label>
            <p className="fine">{words.where}</p>
          </div>
          <div className="agree-item">
            <label className="check-row">
              <input type="checkbox" checked={state.photo_use} onChange={(e) => update({ photo_use: e.target.checked })} />
              <span>{words.use}</span>
            </label>
            <p className="fine">{words.promise}</p>
          </div>
          <p className="fine"><b>How long photos are kept.</b> {words.keep}</p>
          <SignAndPick name={state.photo_name} onName={(photo_name) => update({ photo_name })} ready={missing === null} onMissing={onMissing} onFiles={onFiles} busy={busy} note={words.sign} problem={problem} />
          <details className="more">
            <summary>Why we ask</summary>
            <p>It&apos;s a photo of {person ? "a real person" : "your child"}, so you should know where it goes. Some states also have special rules for software that looks at faces, so we use one careful form for everyone.</p>
            {person ? <p><b>Who can sign?</b> If {them} is a grown-up, ask them first. If {them} is a child who isn&apos;t yours, such as a cousin or a friend, their parent or guardian needs to sign this with you. You can always describe them instead.</p> : <p><b>Who can sign?</b> A parent or legal guardian. If you&apos;re a grandparent, aunt or friend, ask them to sign this with you, even if you took the picture. Please skip school and studio portraits unless the photographer said yes.</p>}
            <p><b>What is face data?</b> To draw {person ? "someone" : "your child"}, AI services look at the face in the photo, and that can create data about it while they work. We don&apos;t measure faces, use facial recognition or try to identify anyone.</p>
            <p><a href="/photo-policy" target="_blank" rel="noopener">Read the full photo policy</a></p>
          </details>
        </>
      )}
    </PopOut>
  );
}

/** The short one for photos of a pet, a toy or a place. */
export function ThingsAgreement({ state, update, onFiles, onMissing, onClose, busy, problem }: { state: Things; update: (change: Partial<Things>) => void; onFiles: (files: FileList | null) => void; onMissing: () => void; onClose: () => void; busy: boolean; problem: React.ReactNode }) {
  return (
    <PopOut title="Before you add these photos" onClose={onClose}>
      <div className="agree-item">
        <label className="check-row">
          <input type="checkbox" checked={state.things_ok} onChange={(e) => update({ things_ok: e.target.checked })} />
          <span>{THINGS_AGREEMENT.things}</span>
        </label>
        <p className="fine">{THINGS_AGREEMENT.use}</p>
      </div>
      <p className="fine"><b>How long photos are kept.</b> {THINGS_AGREEMENT.keep}</p>
      <SignAndPick name={state.things_name} onName={(things_name) => update({ things_name })} ready={signThingsProblem(state) === null} onMissing={onMissing} onFiles={onFiles} busy={busy} note={THINGS_AGREEMENT.sign} problem={problem} />
      <p><a href="/photo-policy" target="_blank" rel="noopener">Read the full photo policy</a></p>
    </PopOut>
  );
}
