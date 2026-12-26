// The marketing plan. The words, dates and audiences live in Airtable (private), never in this code.
import { signTag, verifyTag } from "@/lib/auth";

const API = "https://api.airtable.com/v0";
export const KINDS = ["Post", "Video", "Email", "Etsy", "Creator"] as const;
export const STATUSES = ["Ready", "Approved", "Done", "Skipped"] as const;

export interface PlanItem {
  id: string; title: string; kind: string; date: string; status: string;
  headline: string; words: string; picture: string; link: string; notes: string; image?: string;
}
export interface AdGroup {
  id: string; name: string; page: string; picture: string; headline: string; words: string[];
  alsoType: string; months: string; fans: { place: string; type: string }[];
}

function cfg() {
  const key = process.env.AIRTABLE_API_KEY, base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) throw new Error("Airtable isn't configured.");
  return { base, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } };
}

async function all(table: string): Promise<{ id: string; fields: Record<string, any> }[]> {
  const { base, headers } = cfg();
  const out: { id: string; fields: Record<string, any> }[] = [];
  let offset = "";
  do {
    const res = await fetch(`${API}/${base}/${encodeURIComponent(table)}?pageSize=100${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`, { headers, cache: "no-store" });
    if (!res.ok) throw new Error(`Couldn't read "${table}" from Airtable (${res.status}).`);
    const d = await res.json();
    out.push(...d.records);
    offset = d.offset || "";
  } while (offset);
  return out;
}

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

export async function listPlan(): Promise<PlanItem[]> {
  const items = (await all("Marketing")).map((r) => ({
    id: r.id, title: s(r.fields.Title), kind: s(r.fields.Kind), date: s(r.fields.Date), status: s(r.fields.Status) || "Ready",
    headline: s(r.fields.Headline), words: s(r.fields.Words), picture: s(r.fields.Picture), link: s(r.fields.Link), notes: s(r.fields.Notes),
  }));
  return items.filter((i) => i.title).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
}

export async function listAdGroups(): Promise<AdGroup[]> {
  return (await all("Ad groups")).filter((r) => r.fields.Name).sort((a, b) => (a.fields.Order ?? 99) - (b.fields.Order ?? 99)).map((r) => ({
    id: r.id, name: s(r.fields.Name), page: s(r.fields.Page), picture: s(r.fields.Picture), headline: s(r.fields.Headline),
    words: s(r.fields.Words).split(/\n-{3,}\n/).map((w) => w.trim()).filter(Boolean),
    alsoType: s(r.fields["Also type"]), months: s(r.fields["Best months"]),
    fans: s(r.fields.Fans).split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((l) => l[0]).map(([place, type]) => ({ place, type: type || "" })),
  }));
}

export async function updatePlan(ids: string[], change: { status?: string; words?: string; headline?: string; date?: string }): Promise<void> {
  const { base, headers } = cfg();
  const fields: Record<string, string> = {};
  if (change.status !== undefined) fields.Status = change.status;
  if (change.words !== undefined) fields.Words = change.words;
  if (change.headline !== undefined) fields.Headline = change.headline;
  if (change.date !== undefined) fields.Date = change.date;
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://customlearntoread.com").replace(/\/$/, "");
  // A yes also saves the finished picture's address, so whatever posts it can pick it up.
  const known = change.status === "Approved" ? new Map((await listPlan()).map((i) => [i.id, i])) : null;
  for (const id of ids) {
    const item = known?.get(id);
    if (item?.kind === "Post" && item.headline) fields["Picture link"] = site + (await cardPath(change.headline ?? item.headline, item.picture));
    else delete fields["Picture link"];
    const res = await fetch(`${API}/${base}/Marketing/${id}`, { method: "PATCH", headers, body: JSON.stringify({ fields }) });
    if (!res.ok) throw new Error(`Airtable wouldn't save that (${res.status}).`);
  }
}

/** A picture for a post or ad. The link is signed so nobody else can put their own words on our picture. */
export async function cardPath(headline: string, picture: string): Promise<string> {
  const q = new URLSearchParams({ h: headline, p: picture || "maya" });
  q.set("t", await signTag(`${headline}|${picture || "maya"}`, "card"));
  return `/api/social/card?${q}`;
}
export const cardOk = (headline: string, picture: string, tag: string | null) => verifyTag(`${headline}|${picture}`, "card", tag);
