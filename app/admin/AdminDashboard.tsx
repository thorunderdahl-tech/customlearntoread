"use client";

import { useEffect, useMemo, useState } from "react";
import { FULFILLMENT_STATUSES, isTestOrder, type AirtableOrder } from "@/lib/airtable";
import { emailDrafts } from "@/lib/orderEmails";
import { cardsLink, MAX_WORDS, MIN_WORDS, wordLists } from "@/lib/wordCards";
import { extrasFrom, hasDigitalCopy } from "@/lib/products";
import OldPhotos from "./OldPhotos";

type Props = { initialOrders: AirtableOrder[]; loadError: string | null; deskUrl?: string };

function field(o: AirtableOrder, key: string): string {
  const v = o.fields?.[key];
  return v == null ? "" : String(v);
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function parseAmount(s: string): number {
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return isNaN(n) ? 0 : n;
}

function splitUrls(s: string): string[] {
  return s.split(/\s+/).map((x) => x.trim()).filter((x) => /^https?:\/\//.test(x));
}

const TO_DO = "Books in progress";
const DONE = new Set(["", "Started", "Pending payment", "Abandoned", "Delivered", "Cancelled"]);

const daysSince = (v: string) => Math.max(0, Math.floor((Date.now() - new Date(v).getTime()) / 86400000));
const ago = (n: number) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

/** The one thing each order is waiting for, in plain words. */
function nextStep(o: AirtableOrder): { text: string; yours: boolean } {
  const s = field(o, "Status");
  const shipped = field(o, "Shipped on");
  if (s === "Started") return { text: "Left after the first screen. No order yet.", yours: false };
  if (["Pending payment", "Abandoned"].includes(s)) return { text: "Left at the payment page. Not paid.", yours: false };
  if (s === "Paid") return { text: "New. The story comes next.", yours: false };
  if (s === "Ready for review") return { text: "Ready for your yes.", yours: true };
  if (s === "Needs attention") return { text: "Something needs a look.", yours: true };
  if (s === "Printing") return { text: "At the printer. Tap when it ships.", yours: false };
  if (s === "Shipped") return shipped && daysSince(shipped) >= 10 ? { text: "Did it arrive?", yours: true } : { text: `On the way${shipped ? ` since ${shipped}` : ""}.`, yours: false };
  return { text: "Being made.", yours: false };
}

export default function AdminDashboard({ initialOrders, loadError, deskUrl }: Props) {
  const [orders, setOrders] = useState<AirtableOrder[]>(initialOrders);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(TO_DO);
  const [selected, setSelected] = useState<AirtableOrder | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  // The morning email links straight to one order.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order");
    const o = id && initialOrders.find((x) => x.id === id);
    if (o) setSelected(o);
  }, [initialOrders]);

  function patch(id: string, fields: Record<string, any>) {
    setOrders((cur) => cur.map((x) => (x.id === id ? { ...x, fields: { ...x.fields, ...fields } } : x)));
    setSelected((cur) => (cur && cur.id === id ? { ...cur, fields: { ...cur.fields, ...fields } } : cur));
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === TO_DO ? DONE.has(field(o, "Status")) || isTestOrder(o) : statusFilter !== "All" && field(o, "Status") !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        field(o, "Child name"),
        field(o, "Parent name"),
        field(o, "Parent email"),
        field(o, "Product"),
        field(o, "Theme 1"),
        field(o, "Theme 2"),
        field(o, "Theme 3"),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [orders, query, statusFilter]);

  const stats = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let total = 0,
      paid = 0,
      production = 0,
      fulfilled = 0,
      revenue = 0,
      thisWeek = 0;
    for (const o of orders) {
      const s = field(o, "Status");
      if (s === "Started") continue; // left after the first screen
      total++;
      if (s === "Paid") paid++;
      if (s === "Designing" || s === "Printing") production++;
      if (s === "Shipped" || s === "Delivered") fulfilled++;
      if (s !== "Pending payment" && s !== "Cancelled") revenue += parseAmount(field(o, "Amount"));
      if (new Date(o.createdTime).getTime() >= weekAgo) thisWeek++;
    }
    return { total, paid, production, fulfilled, revenue, thisWeek };
  }, [orders]);

  async function changeStatus(o: AirtableOrder, status: string) {
    // Shipping also emails the family, so it goes through the order card.
    if (status === "Shipped") return setSelected(o);
    setSavingId(o.id);
    setRowError(null);
    const prev = field(o, "Status");
    // optimistic
    setOrders((cur) =>
      cur.map((x) => (x.id === o.id ? { ...x, fields: { ...x.fields, Status: status } } : x)),
    );
    try {
      const res = await fetch(`/api/admin/orders`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, status }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Update failed");
      }
    } catch (e: any) {
      // revert
      setOrders((cur) =>
        cur.map((x) => (x.id === o.id ? { ...x, fields: { ...x.fields, Status: prev } } : x)),
      );
      setRowError(`Couldn't update ${field(o, "Child name") || "order"}: ${e?.message || e}`);
    }
    setSavingId(null);
  }

  async function logout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    window.location.href = "/admin/login";
  }

  function exportCsv() {
    const cols = [
      "Date",
      "Status",
      "Product",
      "Amount",
      "Child name",
      "Age",
      "Reading level",
      "Pronouns",
      "Parent name",
      "Parent email",
      "Hair",
      "Eyes",
      "Skin tone",
      "Glasses / accessories",
      "Clothing",
      "Look notes",
      "Theme 1",
      "Theme 2",
      "Theme 3",
      "Lesson",
      "Special details",
      "Shipping address",
      "Other notes",
      "Reference photos",
      "Theme photos",
      "Character photos",
      "Stripe ID",
    ];
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [cols.map(esc).join(",")];
    for (const o of filtered) {
      const row = cols.map((c) => esc(c === "Date" ? fmtDate(o.createdTime) : field(o, c)));
      lines.push(row.join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customlearntoread-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="admin-wrap">
      <div className="admin-topbar">
        <div>
          <h1>Orders</h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {deskUrl && <a className="admin-btn admin-btn-dark" href={deskUrl} target="_blank" rel="noreferrer">Approve books</a>}
          <a className="admin-btn" href="/admin/marketing">Marketing</a>
          <button className="admin-btn" onClick={() => window.location.reload()}>
            Refresh
          </button>
        </div>
      </div>

      {loadError && <div className="admin-error">{loadError}</div>}
      {rowError && <div className="admin-error">{rowError}</div>}
      <OldPhotos />

      {statusFilter === TO_DO && (
        <div className="todo-list">
          {filtered.length === 0 && <p className="admin-empty">Nothing in progress. New orders show up here by themselves.</p>}
          {[...filtered].sort((a, b) => Number(nextStep(b).yours) - Number(nextStep(a).yours) || (a.createdTime < b.createdTime ? -1 : 1)).map((o) => {
            const step = nextStep(o);
            return (
              <button key={o.id} type="button" className={`todo-card${step.yours ? " yours" : ""}`} onClick={() => setSelected(o)}>
                <strong>{field(o, "Child name") || "No name"}{field(o, "Age") && `, ${field(o, "Age")}`}</strong>
                <span className="next">{step.text}</span>
                <span className="muted">{field(o, "Product")}{hasDigitalCopy(field(o, "Add-ons")) ? " + digital copy" : ""}{extrasFrom(field(o, "Add-ons")).coloringBook ? " + coloring book" : ""} · ordered {ago(daysSince(o.createdTime))}</span>
              </button>
            );
          })}
        </div>
      )}

      <details className="all-orders">
        <summary>All orders, totals and search</summary>
      <div className="admin-stats">
        <div className="stat-card">
          <div className="num">{stats.total}</div>
          <div className="lbl">Total orders</div>
        </div>
        <div className="stat-card">
          <div className="num">{stats.paid}</div>
          <div className="lbl">Paid · ready to start</div>
        </div>
        <div className="stat-card">
          <div className="num">{stats.production}</div>
          <div className="lbl">In production</div>
        </div>
        <div className="stat-card">
          <div className="num">{stats.fulfilled}</div>
          <div className="lbl">Shipped / delivered</div>
        </div>
        <div className="stat-card">
          <div className="num">{stats.thisWeek}</div>
          <div className="lbl">New this week</div>
        </div>
        <div className="stat-card">
          <div className="num">${stats.revenue.toFixed(2)}</div>
          <div className="lbl">Revenue (paid)</div>
        </div>
      </div>

      <div className="admin-toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search child, parent, email, theme…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value={TO_DO}>{TO_DO}</option>
          <option value="All">All orders</option>
          {FULFILLMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <span className="admin-btn" style={{ cursor: "default", background: "#faf6ee" }}>
          {filtered.length} shown
        </span>
      </div>

      <div className="admin-table-wrap">
        {filtered.length === 0 ? (
          <div className="admin-empty">No orders match.</div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Child</th>
                <th>Parent</th>
                <th>Product</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => {
                const status = field(o, "Status");
                return (
                  <tr key={o.id}>
                    <td className="muted" data-l="Date">{fmtDate(o.createdTime)}</td>
                    <td className="child">{field(o, "Child name") || "—"}</td>
                    <td>
                      <div>{field(o, "Parent name")}</div>
                      <div className="muted" style={{ fontSize: "0.82rem" }}>
                        {field(o, "Parent email")}
                      </div>
                    </td>
                    <td>{field(o, "Product")}</td>
                    <td>
                      <select
                        className="status-select"
                        data-s={status}
                        value={status || "Pending payment"}
                        disabled={savingId === o.id}
                        onChange={(e) => changeStatus(o, e.target.value)}
                      >
                        {FULFILLMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button className="admin-btn" onClick={() => setSelected(o)}>
                        View
                      </button>{" "}
                      <a
                        className="admin-btn"
                        href={`/admin/deliver?recordId=${o.id}&child=${encodeURIComponent(field(o, "Child name") || "")}&email=${encodeURIComponent(field(o, "Parent email") || "")}`}
                      >
                        Deliver
                      </a>{" "}
                      <a className="admin-btn" href={`/admin/create?recordId=${o.id}`}>
                        Create
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

        <p style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="admin-btn" onClick={exportCsv} disabled={!filtered.length}>Export CSV</button>
          <button className="admin-btn" onClick={logout}>Sign out</button>
        </p>
      </details>

      {selected && <OrderModal order={selected} onClose={() => setSelected(null)} onChange={(f) => patch(selected.id, f)} />}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  if (!v) return null;
  return (
    <div className="detail-row">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </div>
  );
}

/** Families who bought Go Fish cards need the word list from the back of the book. */
function CardsBox({ order, onChange }: { order: AirtableOrder; onChange: (f: Record<string, any>) => void }) {
  const saved = field(order, "Book words");
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (["", "Started", "Pending payment", "Abandoned", "Cancelled", "Delivered"].includes(field(order, "Status")) && !saved) return null;
  if (!extrasFrom(field(order, "Add-ons")).goFish) return null;
  const child = field(order, "Child name") || "My";
  const books = /set of 3/i.test(field(order, "Product")) ? 3 : 1;
  const lists = wordLists(text, books === 3);

  async function save() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: order.id, bookWords: text }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "That didn't save. Please try again.");
      onChange({ "Book words": j.words });
      setMsg("Saved. The link goes out with the shipping email.");
    } catch (e: any) {
      setMsg(e?.message || "That didn't save. Please try again.");
    }
    setBusy(false);
  }
  return (
    <div className="ship-box">
      <label>
        Go Fish cards: paste the words from the back of the book
        <textarea value={text} onChange={(e) => { setText(e.target.value); setMsg(""); }} rows={4} placeholder="far ice sister now play right" />
      </label>
      <p className="muted">
        {lists.length
          ? lists.map((l, i) => <span key={i}>{lists.length > 1 && `Book ${i + 1}: `}{l.length} words. <a href={cardsLink(child, l, { id: field(order, "Order id"), key: field(order, "Print key") }, "")} target="_blank" rel="noreferrer">Look at the cards</a>{" "}</span>)
          : `Between ${MIN_WORDS} and ${MAX_WORDS} words.`}
        {books === 3 && " Three books: leave an empty line between each list."}
      </p>
      {text.trim() !== saved.trim() && lists.length > 0 && <button className="admin-btn admin-btn-dark" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save the words"}</button>}
      {msg && <p role="status"><strong>{msg}</strong></p>}
    </div>
  );
}

/** Shipped and arrived: the two moments the family's email and photo clock depend on. */
function ShipBox({ order, onChange }: { order: AirtableOrder; onChange: (f: Record<string, any>) => void }) {
  const [tracking, setTracking] = useState(field(order, "Tracking link"));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const status = field(order, "Status");
  const child = field(order, "Child name") || "this";
  if ((/digital/i.test(field(order, "Product")) && !field(order, "Photos deleted on")) || ["", "Started", "Pending payment", "Abandoned", "Cancelled"].includes(status)) return null;
  const today = new Date().toISOString().slice(0, 10);

  async function send(url: string, method: string, body: object, fields: Record<string, any>, done: (j: any) => string) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "That didn't save. Please try again.");
      onChange(fields);
      setMsg(done(j));
    } catch (e: any) {
      setMsg(e?.message || "That didn't save. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="ship-box">
      {status === "Delivered" ? (
        <>
          <p>Arrived {field(order, "Delivered on") || "(no date saved)"}. {field(order, "Photos deleted on") ? `The site deleted its photos on ${field(order, "Photos deleted on")}.` : "The site deletes its photos two weeks after this date."}</p>
          {field(order, "Photos deleted on") && !field(order, "Other copies deleted on") && (
            <>
              <p>Now delete the other copies: the job folders on the Mac, the ChatGPT chats, the Claude chats, and any photos in email.</p>
              <button className="admin-btn admin-btn-dark" disabled={busy} onClick={() => send("/api/admin/orders", "PATCH", { id: order.id, otherCopiesDeleted: true }, { "Other copies deleted on": today }, () => "Saved. All copies are gone.")}>
                I deleted the other copies
              </button>
            </>
          )}
          {field(order, "Other copies deleted on") && <p>Other copies deleted {field(order, "Other copies deleted on")}.</p>}
        </>
      ) : status === "Shipped" ? (
        <>
          <p>Shipped {field(order, "Shipped on")}. Once it&rsquo;s in the family&rsquo;s hands, tap below. Their photos are deleted two weeks later.</p>
          <button className="admin-btn admin-btn-dark" disabled={busy} onClick={() => send("/api/admin/orders", "PATCH", { id: order.id, status: "Delivered" }, { Status: "Delivered", "Delivered on": field(order, "Delivered on") || today }, () => "Saved.")}>
            It arrived
          </button>
        </>
      ) : (
        <>
          {status !== "Printing" && (
            <button className="admin-btn" disabled={busy} onClick={() => send("/api/admin/orders", "PATCH", { id: order.id, status: "Printing" }, { Status: "Printing" }, () => "Saved.")}>
              It&rsquo;s at the printer
            </button>
          )}
          <label>
            Tracking link (optional)
            <input type="url" inputMode="url" placeholder="https://" value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </label>
          {extrasFrom(field(order, "Add-ons")).goFish && !field(order, "Book words") && <p><strong>No Go Fish cards yet.</strong> Paste the word list above first, so the link goes in this email.</p>}
          <button className="admin-btn admin-btn-dark" disabled={busy} onClick={() => send("/api/admin/ship", "POST", { id: order.id, tracking }, { Status: "Shipped", "Shipped on": field(order, "Shipped on") || today, "Tracking link": tracking, "Emails sent": field(order, "Emails sent") }, (j) => (j.emailed ? "Marked shipped, and the family has been emailed." : `Marked shipped. No email went out: ${j.why}`))}>
            It shipped: email {child}&rsquo;s family
          </button>
        </>
      )}
      {msg && <p role="status"><strong>{msg}</strong></p>}
    </div>
  );
}

/** Every email is already written. Read it, change what you like, and send it. */
function EmailBox({ order, onChange }: { order: AirtableOrder; onChange: (f: Record<string, any>) => void }) {
  const drafts = useMemo(() => emailDrafts(order.fields).filter((d) => d.kind !== "shipped"), [order.fields]);
  const [kind, setKind] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const to = field(order, "Parent email");
  const sent = field(order, "Emails sent");
  const pick = drafts.find((d) => d.kind === kind);
  if (!to) return null;

  function open(k: string) {
    const d = drafts.find((x) => x.kind === k);
    setKind(k);
    setMsg("");
    setSubject(d?.subject || "");
    setBody(d?.body || "");
  }
  async function send() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: order.id, subject, body, label: pick?.label }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "It didn't send. Please try again.");
      onChange({ "Emails sent": j.log });
      setKind("");
      setMsg(`Sent to ${to}.`);
    } catch (e: any) {
      setMsg(e?.message || "It didn't send. Please try again.");
    }
    setBusy(false);
  }
  return (
    <div className="ship-box">
      <label>
        Email {field(order, "Parent name") || "the family"}
        <select value={kind} onChange={(e) => open(e.target.value)}>
          <option value="">Pick an email. They&rsquo;re all written.</option>
          {drafts.map((d) => <option key={d.kind} value={d.kind}>{d.label}</option>)}
        </select>
      </label>
      {pick && (
        <>
          <p className="muted">{pick.when}. Goes to {to}.</p>
          <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
          <label>Message<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} /></label>
          <button className="admin-btn admin-btn-dark" disabled={busy} onClick={send}>{busy ? "Sending..." : "Send this email"}</button>
        </>
      )}
      {msg && <p role="status"><strong>{msg}</strong></p>}
      {sent && <p className="muted" style={{ whiteSpace: "pre-line" }}>Sent so far:{"\n"}{sent}</p>}
    </div>
  );
}

function OrderModal({ order, onClose, onChange }: { order: AirtableOrder; onClose: () => void; onChange: (f: Record<string, any>) => void }) {
  const refPhotos = splitUrls(field(order, "Reference photos"));
  const themePhotos = splitUrls(field(order, "Theme photos"));
  const characterPhotos = splitUrls(field(order, "Character photos"));
  return (
    <div className="order-modal-bg" onClick={onClose}>
      <div className="order-modal" onClick={(e) => e.stopPropagation()}>
        <div className="order-modal-head">
          <h2>{field(order, "Child name") || "Order"}</h2>
          <button className="order-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <p className="muted" style={{ margin: "0 0 14px" }}>{nextStep(order).text}</p>
        <CardsBox order={order} onChange={onChange} />
        <ShipBox order={order} onChange={onChange} />
        <EmailBox order={order} onChange={onChange} />

        <div className="detail-section">
          <h3>Order</h3>
          <div className="detail-grid">
            <Row k="Product" v={field(order, "Product")} />
            <Row k="Status" v={field(order, "Status")} />
            <Row k="Amount" v={field(order, "Amount")} />
            <Row k="Date" v={fmtDate(order.createdTime)} />
            <Row k="Add-ons" v={field(order, "Add-ons")} />
            <Row k="Approve the character first?" v={field(order, "Preview first")} />
            <Row k="Stripe ID" v={field(order, "Stripe ID")} />
          </div>
        </div>

        <div className="detail-section">
          <h3>Reader</h3>
          <div className="detail-grid">
            <Row k="Child name" v={field(order, "Child name")} />
            <Row k="Age" v={field(order, "Age")} />
            <Row k="Reading level" v={field(order, "Reading level")} />
            <Row k="Pronouns" v={field(order, "Pronouns")} />
            <Row k="Parent name" v={field(order, "Parent name")} />
            <Row k="Parent email" v={field(order, "Parent email")} />
          </div>
        </div>

        <div className="detail-section">
          <h3>Look</h3>
          <div className="detail-grid">
            <Row k="Hair" v={field(order, "Hair")} />
            <Row k="Eyes" v={field(order, "Eyes")} />
            <Row k="Skin tone" v={field(order, "Skin tone")} />
            <Row k="Glasses / accessories" v={field(order, "Glasses / accessories")} />
            <Row k="Clothing" v={field(order, "Clothing")} />
          </div>
          <Row k="Look notes" v={field(order, "Look notes")} />
          <Row k="Which one is the child" v={field(order, "Photo subject")} />
          <Row k="Photo agreement" v={field(order, "Consent record") || (field(order, "Reference photos") || field(order, "Theme photos") || field(order, "Character photos") ? "None on file. Get a signed yes before using these photos." : "")} />
        </div>

        <div className="detail-section">
          <h3>Story</h3>
          <div className="detail-grid">
            <Row k="Theme 1" v={field(order, "Theme 1")} />
            <Row k="Theme 2" v={field(order, "Theme 2")} />
            <Row k="Theme 3" v={field(order, "Theme 3")} />
          </div>
          <Row k="Lesson" v={field(order, "Lesson")} />
          <Row k="Special details" v={field(order, "Special details")} />
        </div>

        {(field(order, "Shipping address") || field(order, "Other notes")) && (
          <div className="detail-section">
            <h3>Shipping & notes</h3>
            <Row k="Shipping address" v={field(order, "Shipping address")} />
            <Row k="Other notes" v={field(order, "Other notes")} />
          </div>
        )}

        {(refPhotos.length > 0 || themePhotos.length > 0 || characterPhotos.length > 0) && (
          <div className="detail-section">
            <h3>Photos</h3>
            {refPhotos.length > 0 && (
              <>
                <span className="k" style={{ fontSize: "0.74rem", color: "#7a7164", fontWeight: 700 }}>
                  Reference
                </span>
                <div className="photo-grid" style={{ marginBottom: 12 }}>
                  {refPhotos.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noreferrer">
                      <img src={u} alt={`Reference ${i + 1}`} />
                    </a>
                  ))}
                </div>
              </>
            )}
            {themePhotos.length > 0 && (
              <>
                <span className="k" style={{ fontSize: "0.74rem", color: "#7a7164", fontWeight: 700 }}>
                  Theme
                </span>
                <div className="photo-grid">
                  {themePhotos.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noreferrer">
                      <img src={u} alt={`Theme ${i + 1}`} />
                    </a>
                  ))}
                </div>
              </>
            )}
            {characterPhotos.length > 0 && (
              <>
                <span className="k" style={{ fontSize: "0.74rem", color: "#7a7164", fontWeight: 700 }}>
                  Extra characters (see Special details for who is who)
                </span>
                <div className="photo-grid">
                  {characterPhotos.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noreferrer">
                      <img src={u} alt={`Extra character ${i + 1}`} />
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
