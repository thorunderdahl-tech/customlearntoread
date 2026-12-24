// Proves the photo rule: nothing goes until two weeks after the book arrives.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";

const dir = mkdtempSync(join(tmpdir(), "photo-"));
async function load(file) {
  const out = join(dir, file.replace(/\W/g, "_") + ".mjs");
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
  writeFileSync(out, code.replace(/"@\/lib\/(\w+)"/g, (_, n) => `"./lib_${n}_ts.mjs"`));
  return import(pathToFileURL(out).href);
}
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_AbC123_secret";
const { photosDue, isStoredPhoto } = await load("lib/photos.ts");
const { cleanPeople } = await load("lib/photoLook.ts");
const { trackingLink } = await load("lib/shipped.ts");
await load("lib/products.ts");
const { emailDrafts, emailHtml, unfinished } = await load("lib/orderEmails.ts");

const DAY = 864e5, now = Date.parse("2027-03-01T12:00:00Z"), U = "u1";
const on = (d) => new Date(now - d * DAY).toISOString().slice(0, 10);
const order = (o) => ({ status: "Delivered", deliveredOn: on(20), createdTime: "2027-01-02T00:00:00Z", photos: [U], ...o });
const due = (...o) => photosDue([U], o, now).length;
assert.equal(due(order({})), 1, "arrived 20 days ago");
assert.equal(due(order({ deliveredOn: on(13) })), 0, "arrived 13 days ago");
assert.equal(due(order({ deliveredOn: on(14) })), 0, "arrived exactly 14 days ago: wait out the full day");
assert.equal(due(order({ status: "Shipped", deliveredOn: undefined })), 0, "shipped only");
assert.equal(due(order({ deliveredOn: undefined })), 0, "delivered with no date");
assert.equal(due(order({ deliveredOn: "soon" })), 0, "date we can't read");
assert.equal(due(order({}), order({ status: "Printing", deliveredOn: undefined })), 0, "another book still uses it");
assert.equal(due(order({ status: "Pending payment" })), 0, "never paid");
assert.equal(due(), 0, "no order at all");
assert.equal(due(order({ createdTime: "2026-07-01T00:00:00Z" })), 0, "ordered before the rule");
assert.equal(due(order({}), order({ status: "Abandoned" })), 1, "an unpaid copy of the same order doesn't hold it");

const host = "https://abc123.public.blob.vercel-storage.com";
assert.ok(isStoredPhoto(`${host}/customer-photos/3f-9a.jpg`));
for (const bad of [`${host}/books/x.jpg`, "https://evil.public.blob.vercel-storage.com/customer-photos/a.jpg", `${host}/customer-photos/../books/a.jpg`, "http://169.254.169.254/", null]) assert.ok(!isStoredPhoto(bad), String(bad));

assert.deepEqual(cleanPeople("sorry"), []);
assert.deepEqual(cleanPeople('{"people":[]}'), []);
const [p] = cleanPeople('```json\n{"people":[{"where":"front left","hair":"brown <b>","eyes":"unknown","glasses":"none","skin_tone":"fair","clothing":7}]}\n```');
assert.deepEqual(p, { where: "front left", hair: "brown b>".replace(">", "").trim(), eyes: "", skin_tone: "fair", glasses: "", clothing: "" });
assert.equal(trackingLink("javascript:alert(1)"), "");
// The ready-to-send emails: every one is filled in, safe to show, and never goes out with a blank left in it.
for (const f of [{}, { "Child name": "Mia", "Parent name": "Ana Ruiz", Product: "Paperback Set of 3", "Add-ons": "Digital copy", "Preview first": "Yes", "Tracking link": "https://t.co/1" }])
  for (const d of emailDrafts(f)) {
    assert.ok(d.subject && d.body && d.label && d.when, d.kind);
    assert.ok(!/undefined|null|NaN/.test(d.subject + d.body), d.kind);
    assert.equal(!!unfinished(d.body), ["question", "preview", "delay", "sorry", "digital"].includes(d.kind), d.kind);
  }
assert.ok(emailHtml(emailDrafts({ "Child name": "<i>Mia" })[0].body).includes("&lt;i&gt;Mia"));
assert.equal(emailDrafts({ "Child name": "Mia", Product: "Single Paperback" })[0].subject, "We're making Mia's book");
console.log("Photo rule: all checks pass");
