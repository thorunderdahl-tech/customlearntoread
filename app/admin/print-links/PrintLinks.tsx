"use client";

import { useEffect, useState } from "react";
import { upload } from "@vercel/blob/client";

type Row = { path: string; url: string; size: number; at: string };

/** 20 random letters and numbers, so nobody can guess a link. */
function secret() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(20)), (n) => abc[n % abc.length]).join("");
}
const slug = (s: string) => s.toLowerCase().replace(/\.pdf$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

/** A big PDF can come in pieces named "book.pdf.1of3", "book.pdf.2of3" and so on. They're joined back into the same file. */
function whole(files: File[]): { name: string; body: Blob }[] {
  const out: { name: string; body: Blob }[] = [];
  const sets = new Map<string, File[]>();
  for (const f of files) {
    const m = f.name.match(/^(.+\.pdf)\.(\d+)of(\d+)$/i);
    if (!m) out.push({ name: f.name, body: f });
    else {
      const set = sets.get(m[1]) || new Array<File>(Number(m[3]));
      set[Number(m[2]) - 1] = f;
      sets.set(m[1], set);
    }
  }
  sets.forEach((set, name) => {
    if (Array.from(set).every(Boolean)) out.push({ name, body: new Blob(set, { type: "application/pdf" }) });
  });
  return out;
}

export default function PrintLinks() {
  const [picked, setPicked] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = whole(picked);

  const load = () => fetch("/api/admin/print-links").then((r) => r.json()).then((d) => setRows(d.files || [])).catch(() => setNote("Couldn't load the list."));
  useEffect(() => { load(); }, []);

  async function send() {
    setBusy(true);
    try {
      for (const f of ready) {
        const head = await f.body.slice(0, 5).text();
        if (head !== "%PDF-") throw new Error(`${f.name} isn't a PDF.`);
        setNote(`Sending ${f.name}...`);
        await upload(`books/print-${slug(f.name)}-${secret()}.pdf`, f.body, { access: "public", handleUploadUrl: "/api/admin/blob", contentType: "application/pdf" });
      }
      setPicked([]);
      setNote("Done.");
    } catch (e) {
      setNote((e as Error).message);
    }
    setBusy(false);
    load();
  }

  async function remove(path: string) {
    const r = await fetch("/api/admin/print-links", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
    setNote(r.ok ? "Taken down. A copy can stay reachable for a little while." : "Couldn't take it down.");
    load();
  }

  return (
    <div className="pl-wrap">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <h1>Print links</h1>
      <p>A printer like RPI picks files up from a link. Add the PDFs here, copy each link into the order, and take them down after the book prints. Anyone who has a link can open that file.</p>
      <div className="pl-box">
        <label htmlFor="pl-files">Print files (PDF)</label>
        <input id="pl-files" type="file" multiple onChange={(e) => { const add = Array.from(e.target.files || []); setPicked((p) => [...p.filter((x) => !add.some((a) => a.name === x.name)), ...add]); }} />
        <ul>{ready.map((f) => <li key={f.name}>{f.name}, {mb(f.body.size)}</li>)}</ul>
        <button type="button" disabled={!ready.length || busy} onClick={send}>Make links</button>
        <p role="status">{note}</p>
      </div>
      {rows.map((r) => (
        <div className="pl-box" key={r.path}>
          <strong>{r.path.replace(/^books\/print-/, "").replace(/-[a-z0-9]{20}\.pdf$/, "")}</strong> <span>{mb(r.size)}, {new Date(r.at).toLocaleString()}</span>
          <a href={r.url} target="_blank" rel="noreferrer">{r.url}</a>
          <button type="button" onClick={() => navigator.clipboard.writeText(r.url).then(() => setNote("Copied."))}>Copy</button>{" "}
          <button type="button" onClick={() => remove(r.path)}>Take down</button>
        </div>
      ))}
    </div>
  );
}

const CSS = `
.pl-wrap { max-width: 860px; margin: 0 auto; padding: 32px 20px 64px; }
.pl-wrap h1 { margin: 0 0 8px; }
.pl-box { border: 1px solid #ddd; border-radius: 16px; padding: 20px; margin: 16px 0; background: #fff; }
.pl-box label { display: block; font-weight: 700; margin-bottom: 8px; }
.pl-box input { font-size: 16px; max-width: 100%; }
.pl-box a { display: block; word-break: break-all; margin: 10px 0; }
.pl-box button { border: 0; border-radius: 999px; padding: 11px 20px; font: inherit; font-weight: 700; background: #1a5fb4; color: #fff; cursor: pointer; }
.pl-box button:disabled { opacity: .5; }
`;
