// Proves that no photo reaches a payment unless a current agreement covers that exact person.
//   npm run test:consent      (needs Node 22.15 or newer)
//
// Runs the site's real routes. Storage is in memory, Airtable and Stripe are stand-ins, and nothing here can reach the network.
// Every name is made up and every picture is a plain color.
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { resolve as join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FAKE = {
  "private-blob": `const w = globalThis.__w;
    const down = (p) => { if (w.down && p.includes(w.down)) throw new Error("storage is down"); };
    export async function put(p, body, o) { down(p); if (w.files.has(p) && !o.allowOverwrite) throw new Error("already exists"); w.files.set(p, Buffer.from(body)); w.log.push("put " + p); return { pathname: p }; }
    export async function get(p) { down(p); return w.files.has(p) ? { statusCode: 200, stream: new Blob([w.files.get(p)]).stream() } : null; }
    export async function del(list) { for (const p of [list].flat()) { w.files.delete(p); w.log.push("del " + p); } }
    export async function list({ prefix }) { return { blobs: [...w.files.keys()].filter((p) => p.startsWith(prefix)).map((pathname) => ({ pathname, uploadedAt: new Date() })), hasMore: false }; }`,
  "@/lib/stripe": `export const getStripe = () => ({ checkout: { sessions: { create: async (x) => { globalThis.__w.payments.push(x); return { url: "https://pay.test/" + globalThis.__w.payments.length }; } } } });`,
};
registerHooks({
  resolve(name, ctx, next) {
    if (FAKE[name]) return { url: `fake:${name}`, shortCircuit: true };
    if (name === "next/server") return next("next/server.js", ctx);
    const base = name.startsWith("@/") ? join(ROOT, name.slice(2)) : name.startsWith(".") && ctx.parentURL?.endsWith(".ts") ? fileURLToPath(new URL(name, ctx.parentURL)) : "";
    for (const f of base ? [`${base}.ts`, `${base}/index.ts`] : []) if (existsSync(f)) return { url: pathToFileURL(f).href, shortCircuit: true };
    return next(name, ctx);
  },
  load(url, ctx, next) {
    if (url.startsWith("fake:")) return { format: "module", source: FAKE[url.slice(5)], shortCircuit: true };
    if (!url.endsWith(".ts")) return next(url, ctx);
    return { format: "module", shortCircuit: true, source: ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText };
  },
});

const w = (globalThis.__w = { files: new Map(), rows: new Map(), payments: [], log: [], asked: 0, down: "" });
for (const k of Object.keys(process.env)) if (/^(RESEND|VERCEL|STRIPE|OPENAI|AIRTABLE|PHOTOS|NEXT_PUBLIC|FRIENDS)/.test(k)) delete process.env[k];
Object.assign(process.env, { ADMIN_SESSION_SECRET: "made-up-secret-for-tests-only", PHOTOS_STORE_ID: "store_test", AIRTABLE_API_KEY: "x", AIRTABLE_BASE_ID: "appTEST", NEXT_PUBLIC_SITE_URL: "https://site.test", FRIENDS_CODE: "TESTCODE", OPENAI_API_KEY: "x" });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url)), id = u.pathname.split("/")[4], ok = (d) => new Response(JSON.stringify(d), { headers: { "content-type": "application/json" } });
  if (u.host === "api.openai.com") { w.asked++; return ok({ output_text: '{"people":[]}', output: [] }); }
  if (u.host !== "api.airtable.com") throw new Error(`a test tried to reach ${u.host}`);
  const fields = init.body ? JSON.parse(init.body).fields : null;
  if (init.method === "POST") { const row = { id: `rec${String(w.rows.size).padStart(14, "0")}`, createdTime: new Date().toISOString(), fields }; w.rows.set(row.id, row); return ok(row); }
  if (init.method === "PATCH") { Object.assign(w.rows.get(id).fields, fields); return ok(w.rows.get(id)); }
  return id ? (w.rows.has(id) ? ok(w.rows.get(id)) : new Response("", { status: 404 })) : ok({ records: [...w.rows.values()] });
};
const quiet = console.error; console.error = (...a) => { if (!/storage is down/.test(a.join(" "))) quiet(...a); };

const { NextRequest } = await import("next/server.js");
const load = (p) => import(pathToFileURL(join(ROOT, p)).href);
const [photo, consent, look, checkout, resume, C, P, { signTag }] = await Promise.all(["app/api/photo/route.ts", "app/api/photo/consent/route.ts", "app/api/photo/look/route.ts", "app/api/checkout/route.ts", "app/api/resume/route.ts", "lib/photoConsent.ts", "lib/photoPeople.ts", "lib/auth.ts"].map(load));
const DAY = 864e5, now = Date.now, picture = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#7ab" } }).jpeg().toBuffer();
let ip = 0;
beforeEach(() => { w.files.clear(); w.rows.clear(); w.payments.length = w.log.length = w.asked = 0; w.down = ""; });

/** One browser, with its own cookies. */
class Browser {
  cookies = new Map();
  async go(route, method, url, body) {
    const form = body instanceof FormData;
    const req = new NextRequest(`https://site.test${url}`, { method, headers: { "x-forwarded-for": `10.0.${ip >> 8}.${ip++ & 255}`, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "), ...(body && !form ? { "content-type": "application/json" } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined });
    const res = await route[method](req);
    for (const c of res.cookies?.getAll?.() || []) this.cookies.set(c.name, c.value);
    return { status: res.status, to: res.headers.get("location"), ...(res.status < 300 || res.status >= 400 ? await res.json() : {}) };
  }
  sign(kind, name, o = {}) {
    const person = o.person || C.newId();
    return this.go(consent, "POST", "/api/photo/consent", kind === "things" ? { kind, version: C.CONSENT_VERSION, things: true, name: "Ana Ruiz", ...o } : { kind, version: C.CONSENT_VERSION, state: "MN", who: true, use: true, name: "Ana Ruiz", about: name, ...o, person }).then((r) => ({ ...r, person }));
  }
  upload(kind, person, agreement) {
    const f = new FormData(); f.append("file", new Blob([picture], { type: "image/jpeg" }), "p.jpg");
    return this.go(photo, "POST", `/api/photo?${new URLSearchParams({ of: kind, agreement: agreement || "", ...(person ? { person } : {}) })}`, f);
  }
  /** Signs for someone and sends their photos, the way the form does. */
  async add(kind, name, n = 1) {
    const s = await this.sign(kind, name); assert.equal(s.status, 200, s.error);
    const photos = [];
    for (let i = 0; i < n; i++) { const u = await this.upload(kind, kind === "things" ? "" : s.person, s.agreement); assert.equal(u.status, 200, u.error); photos.push(u.url); }
    return { kind, name, id: s.person, agreement: s.agreement, photos };
  }
  order({ child = { name: "Robin", photos: [] }, extras = [], things, ...more } = {}) {
    return this.go(checkout, "POST", "/api/checkout", { product: "paperback_single", parent_email: "ana@example.test", consent: true, theme_1: "sharks", hair: "brown",
      child_name: child.name, child_id: child.id, child_agreement: child.agreement, photos: child.photos, theme_photos: things?.photos || [], things_agreement: things?.agreement,
      extra_people: extras.map((p, i) => ({ slot: p.kind === "person2" ? 2 : 1, name: p.name, look: p.look || "", id: p.id, agreement: p.agreement, photos: p.photos })), ...more });
  }
}
const paid = (r, n = 1) => { assert.equal(r.status, 200, r.error); assert.equal(w.payments.length, n); };
/** Refused, no payment opened, no order saved, and the form is told whose photos. */
const refused = (r, kind, status = 409) => { assert.equal(r.status, status, r.error); assert.equal(r.sign, kind); assert.ok(r.error); assert.equal(w.payments.length, 0); assert.equal(w.rows.size, 0); };
const lastOrder = () => [...w.rows.values()].at(-1);
const photosKept = () => [...w.files.keys()].filter((k) => k.startsWith("customer-photos/")).length;
const resumeLink = async (b, id) => b.go(resume, "GET", `/api/resume?id=${id}&s=${await signTag(id, "resume")}`);
const change = (path, f) => { const d = JSON.parse(w.files.get(path)); f(d); w.files.set(path, Buffer.from(JSON.stringify(d))); };
const copyOf = (p) => [...w.files.keys()].find((k) => k.endsWith(`/${p.agreement}.json`));

// ---- what should work ----

test("child, two extra characters and things they love: all pass, in any order, and the signatures go on the order", async () => {
  const b = new Browser(), child = await b.add("child", "Robin", 3), joe = await b.add("person1", "Grandpa Joe", 2), sky = await b.add("person2", "Sky"), things = await b.add("things");
  paid(await b.order({ child, extras: [sky, joe], things }));
  const f = lastOrder().fields;
  for (const s of ["(Robin) signed by Ana Ruiz", "(Grandpa Joe) signed by", "(Sky) signed by", "(no people) signed by"]) assert.ok(f["Consent record"].includes(s), s);
  assert.equal(f["Reference photos"].split("\n").length, 3);
  assert.ok(f["Special details"].includes("Also in the story: Sky. Character photo 1\nAlso in the story: Grandpa Joe. Character photos 2 and 3"));
  assert.equal(w.payments[0].metadata.character_photos.split(" ").length, 3);
  const saved = JSON.parse(w.files.get(copyOf(joe)));
  assert.equal(saved.about, "Grandpa Joe"); assert.equal(saved.authority, C.AUTHORITY.person1); assert.deepEqual(saved.text, { ...C.PERSON_AGREEMENT });
});
test("capitals and spaces in a name don't matter", async () => {
  const b = new Browser(), child = await b.add("child", "Zoë May");
  paid(await b.order({ child: { ...child, name: "  zoë  MAY " } }));
});
test("a photo-free order pays with no agreement, and so does one with a described character", async () => {
  const b = new Browser();
  paid(await b.order({ extras: [{ name: "Grandpa Joe", look: "gray beard", photos: [] }] }));
  assert.ok(!lastOrder().fields["Consent record"]); assert.equal(w.files.size, 0);
});
test("the free code gets the same check", async () => {
  const b = new Browser(), child = await b.add("child", "Robin"), free = { friends_code: "TESTCODE", shipping_address: "1 Oak St\nLakeville, MN 55044" };
  refused(await b.order({ child: { ...child, name: "Sky" }, ...free }), "child");
  const r = await b.order({ child, ...free }); assert.equal(r.status, 200, r.error); assert.equal(lastOrder().fields.Status, "Paid");
});

// ---- the wrong person ----

for (const [kind, who] of [["child", "the child"], ["person1", "an extra character"]]) {
  const order = (b, p) => (kind === "child" ? b.order({ child: p }) : b.order({ extras: [p] }));
  test(`${who}: a new name needs a new agreement`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin");
    refused(await order(b, { ...p, name: "Sky" }), kind);
    refused(await order(b, { ...p, name: "Robin Lee" }), kind);
    paid(await order(b, p));
  });
  test(`${who}: removed and added again under the same name needs a new agreement`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin");
    refused(await order(b, { ...p, id: C.newId() }), kind);
    refused(await order(b, { ...p, id: undefined }), kind);
  });
  test(`${who}: signing for a new name doesn't bring the first person's photos along`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin"), again = await b.sign(kind, "Sky", { person: p.id });
    refused(await order(b, { ...p, name: "Sky", agreement: again.agreement }), kind);
  });
  test(`${who}: another browser can't use the agreement or the photos`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin"), stranger = new Browser(); await stranger.add("things");
    const r = await order(stranger, p); assert.equal(r.status, 400); assert.equal(w.payments.length, 0);
    refused(await order(stranger, { ...p, photos: (await stranger.add(kind, "Robin")).photos }), kind);
    assert.equal((await stranger.upload(kind, p.id, p.agreement)).status, 403);
    assert.equal((await new Browser().upload(kind, p.id, p.agreement)).status, 403);
  });
  test(`${who}: missing, made-up, expired and old-wording agreements are refused, at upload and at payment`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin");
    for (const agreement of [undefined, "", "nope", "../../x", C.newId(), { id: p.agreement }]) {
      refused(await order(b, { ...p, agreement }), kind);
      assert.equal((await b.upload(kind, p.id, typeof agreement === "string" ? agreement : "")).status, 403);
    }
    const signedAgo = (days) => change(copyOf(p), (c) => { c.at = new Date(now() - days * DAY).toISOString(); });
    signedAgo(29.9); assert.equal((await b.upload(kind, p.id, p.agreement)).status, 200);
    for (const days of [30.1, -1]) { signedAgo(days); refused(await order(b, p), kind); assert.equal((await b.upload(kind, p.id, p.agreement)).status, 403); }
    change(copyOf(p), (c) => { c.at = new Date().toISOString(); c.version = "2026-12-28"; });
    refused(await order(b, p), kind); assert.equal((await b.upload(kind, p.id, p.agreement)).status, 403);
  });
  test(`${who}: an agreement from before this change is asked for again, never filled in`, async () => {
    const b = new Browser(), p = await b.add(kind, "Robin");
    change(copyOf(p), (c) => { delete c.person; delete c.authority; if (kind === "child") delete c.about; });
    refused(await order(b, p), kind);
    const r = await b.sign(kind, "Robin", {}); assert.equal(r.status, 200);
    const old = await b.go(consent, "POST", "/api/photo/consent", { kind, version: C.CONSENT_VERSION, state: "MN", who: true, use: true, name: "Ana Ruiz", about: "Robin" });
    assert.equal(old.status, 400); assert.match(old.error, /reload/);
  });
}
test("swapped names, swapped agreements and swapped photos are refused", async () => {
  const b = new Browser(), a = await b.add("person1", "Joe"), c = await b.add("person2", "Sky"), child = await b.add("child", "Robin");
  refused(await b.order({ extras: [{ ...a, name: "Sky" }, { ...c, name: "Joe" }] }), "person1");
  refused(await b.order({ extras: [{ ...a, agreement: c.agreement }, { ...c, agreement: a.agreement }] }), "person1");
  refused(await b.order({ extras: [{ ...a, photos: c.photos }, { ...c, photos: a.photos }] }), "person1");
  refused(await b.order({ extras: [{ ...a, kind: "person2" }, { ...c, kind: "person1" }] }), "person2");
  refused(await b.order({ child: { ...child, photos: a.photos } }), "child");
  refused(await b.order({ child, extras: [{ ...a, id: child.id, agreement: child.agreement }] }), "person1");
});
test("one photo can't count twice, and one person can't fill both places", async () => {
  const b = new Browser(), a = await b.add("person1", "Joe");
  refused(await b.order({ extras: [{ ...a, photos: [...a.photos, ...a.photos] }] }), "person1");
  refused(await b.order({ extras: [a, a] }), "person1");
  const c = await b.add("person1", "Sky", 2);
  refused(await b.order({ extras: [{ ...c, photos: [c.photos[0]] }, { ...c, photos: [c.photos[1]] }] }), "person1");
});
test("photos signed as having no people in them can't be used as photos of a person", async () => {
  const b = new Browser(), things = await b.add("things"), child = await b.add("child", "Robin");
  refused(await b.order({ child: { ...child, photos: things.photos } }), "child");
  refused(await b.order({ things: { ...things, photos: child.photos } }), "things");
  refused(await b.order({ child: { ...child, agreement: things.agreement } }), "child");
});
test("one bad person stops the whole order", async () => {
  const b = new Browser(), child = await b.add("child", "Robin"), sky = await b.add("person1", "Sky");
  refused(await b.order({ child, extras: [{ ...sky, name: "Lee" }] }), "person1");
});
test("a second tab: signing for someone else there doesn't change what the first tab may send", async () => {
  const b = new Browser(), first = await b.add("person1", "Joe"), second = await b.add("person1", "Bob");
  refused(await b.order({ extras: [{ ...first, agreement: second.agreement }] }), "person1"); // the old code let this through
  refused(await b.order({ extras: [{ ...first, name: "Bob" }] }), "person1");
  paid(await b.order({ extras: [first] })); paid(await b.order({ extras: [second] }), 2);
});
test("the rules on who may sign are the same as before", async () => {
  const b = new Browser();
  for (const kind of ["child", "person1"]) for (const bad of [{ who: false }, { use: false }, { state: "IL" }, { state: "WA" }, { state: "" }, { name: "Ana" }, { version: "old" }, { about: "" }, { person: "1" }]) assert.equal((await b.sign(kind, "Robin", bad)).status, 400, JSON.stringify(bad));
  assert.equal((await b.sign("things", "", { things: false })).status, 400);
  assert.equal(w.files.size, 0);
  assert.equal(C.CONSENT_VERSION, "2026-12-29", "not one word of the agreements changed");
});
test("a signed copy that lost its authority, or came from a no-photo state, is refused", async () => {
  const b = new Browser(), p = await b.add("person1", "Joe");
  for (const f of [(c) => { c.authority = "someone"; }, (c) => { c.authority = C.AUTHORITY.person1; c.childState = "IL"; }]) { change(copyOf(p), f); refused(await b.order({ extras: [p] }), "person1"); }
});
test("a photo from another website is refused", async () => {
  const b = new Browser(), child = await b.add("child", "Robin"), r = await b.order({ child: { ...child, photos: ["https://example.test/x.jpg"] } });
  assert.equal(r.status, 400); assert.equal(w.payments.length, 0);
});
test("storage trouble: no payment, no photo, and nobody is told they didn't sign", async () => {
  const b = new Browser(), child = await b.add("child", "Robin"), kept = photosKept();
  w.down = "photo-consents/"; const r = await b.order({ child });
  assert.equal(r.status, 503); assert.equal(r.sign, undefined); assert.equal(w.payments.length, 0);
  w.down = "/photo-"; assert.equal((await b.upload("child", child.id, child.agreement)).status, 500); assert.equal(photosKept(), kept);
});
test("AI only reads a photo sent under a current agreement for the child", async () => {
  const b = new Browser(), child = await b.add("child", "Robin"), joe = await b.add("person1", "Joe"), things = await b.add("things");
  const read = (who, url) => who.go(look, "POST", "/api/photo/look", { url }).then((r) => r.status);
  assert.deepEqual([await read(b, joe.photos[0]), await read(b, things.photos[0]), await read(new Browser(), child.photos[0])], [403, 403, 400]); assert.equal(w.asked, 0);
  await read(b, child.photos[0]); assert.equal(w.asked, 1);
  change(copyOf(child), (c) => { c.at = new Date(now() - 31 * DAY).toISOString(); });
  assert.equal(await read(b, child.photos[0]), 403); assert.equal(w.asked, 1);
});

// ---- the "finish your order" link ----

async function unfinished() {
  const b = new Browser(), child = await b.add("child", "Robin", 2), joe = { ...(await b.add("person1", "Grandpa Joe", 2)), look: "gray beard" }, things = await b.add("things");
  paid(await b.order({ child, extras: [joe], things, special_details: "Our dog is Bella." })); w.payments.length = 0;
  return { child, joe, row: lastOrder() };
}
const mustSignAgain = async (id) => { const r = await resumeLink(new Browser(), id); assert.equal(r.to, "https://site.test/order?photos=again"); assert.equal(w.payments.length, 0); };
test("resume link: opens in another browser when nothing changed", async () => {
  const { row } = await unfinished(), r = await resumeLink(new Browser(), row.id);
  assert.equal(r.to, "https://pay.test/1"); assert.equal(w.payments[0].metadata.photos.split(" ").length, 2);
});
for (const [what, f] of [
  ["the child was renamed", (x) => { x["Child name"] = "Sky"; }],
  ["the extra character was renamed", (x) => { x["Special details"] = x["Special details"].replace("Grandpa Joe", "Uncle Bob"); }],
  ["another character was written in", (x) => { x["Special details"] += "\nAlso in the story: Uncle Bob"; }],
  ["photos moved from one person to another", (x) => { [x["Reference photos"], x["Character photos"]] = [x["Character photos"], x["Reference photos"]]; }],
  ["a photo was added", (x) => { x["Reference photos"] += `\nhttps://site.test/api/photo/moved/${C.newId()}`; }],
]) test(`resume link: refused when ${what}`, async () => { const { row } = await unfinished(); f(row.fields); await mustSignAgain(row.id); });
test("resume link: refused when an agreement expired, the wording changed, or storage is down", async () => {
  const { row, joe } = await unfinished();
  change(copyOf(joe), (c) => { c.at = new Date(now() - 31 * DAY).toISOString(); }); await mustSignAgain(row.id);
  change(copyOf(joe), (c) => { c.at = new Date().toISOString(); c.version = "2026-12-28"; }); await mustSignAgain(row.id);
  change(copyOf(joe), (c) => { c.version = C.CONSENT_VERSION; }); w.down = "photo-consents/"; await mustSignAgain(row.id);
  w.down = ""; assert.equal((await resumeLink(new Browser(), row.id)).to, "https://pay.test/1");
});
test("resume link: an order from before this change has to sign again", async () => {
  const { row } = await unfinished(); w.files.delete(`photo-consents/orders/${row.id}.json`); await mustSignAgain(row.id);
});
test("resume link: an order with no photos still works", async () => {
  await new Browser().order({ extras: [{ name: "Joe", photos: [] }] }); w.payments.length = 0;
  assert.equal((await resumeLink(new Browser(), lastOrder().id)).to, "https://pay.test/1");
});

// ---- the form ----

const signedFor = (name, photos = ["a", "b"]) => ({ ...P.nobodyYet(), photo_for: name, photo_state: "MN", photo_who: true, photo_use: true, photo_name: "Ana Ruiz", agreed: C.CONSENT_VERSION, signed: C.newId(), photos });
test("form: a new name takes the photos off and clears every answer. The same name keeps them", () => {
  const p = signedFor("Robin"), q = P.settle(p, "Sky");
  assert.equal(P.settle(p, " ROBIN "), p);
  assert.deepEqual([q.photos, q.signed, q.agreed, q.photo_who, q.photo_use, q.photo_name, q.photo_state, q.came_off], [[], "", "", false, false, "", "", 2]);
  assert.notEqual(q.photo_id, p.photo_id);
  const back = P.settle({ ...q, name: "Robin" }, "Robin"); assert.deepEqual([back.signed, back.photos.length], ["", 0], "changing it back doesn't bring the agreement back");
  const half = { ...P.nobodyYet(), photo_for: "Robin", photo_who: true, photo_use: true }; assert.equal(P.settle(half, "Sky").photo_who, false, "boxes checked for one person don't count for the next");
});
test("form: a saved draft keeps photos only with a new-style signature for that same name", () => {
  const is = (u) => typeof u === "string", p = signedFor("Robin");
  assert.deepEqual(P.restore(p, "Robin", is), p);
  for (const [d, name] of [[p, "Sky"], [{ ...p, signed: undefined }, "Robin"], [{ ...p, photo_id: undefined }, "Robin"], [{ ...p, photo_for: undefined }, "Robin"], [{ ...p, agreed: "2026-12-28" }, "Robin"]]) { const r = P.restore(d, name, is); assert.deepEqual([r.photos, r.signed, r.came_off], [[], "", 2]); }
  assert.equal(P.restore({ photo_for: "Robin", photo_state: "IL" }, "Robin", is).photo_state, "IL");
  assert.equal(P.restore(null, "", is).came_off, 0);
});
test("photos that come off are left where they are, not deleted", async () => {
  const b = new Browser(), child = await b.add("child", "Robin", 2);
  refused(await b.order({ child: { ...child, name: "Sky" } }), "child");
  assert.equal(photosKept(), 2); assert.ok(!w.log.some((l) => l.startsWith("del")));
});
