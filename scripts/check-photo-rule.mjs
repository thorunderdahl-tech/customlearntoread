// Proves the photo rules: who may send photos, and when photos go.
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
await load("lib/photoConsent.ts");
const { photoVerdicts, parsePhotoRef, photoLink, photoPath, photoKey, isPublicPhoto } = await load("lib/photos.ts");
const { cleanPeople } = await load("lib/photoLook.ts");
const { trackingLink } = await load("lib/shipped.ts");
await load("lib/products.ts");
const W = await load("lib/wordCards.ts");
const { emailDrafts, emailHtml, unfinished } = await load("lib/orderEmails.ts");
const C = await load("lib/photoConsent.ts");

const DAY = 864e5, now = Date.parse("2027-03-01T12:00:00Z"), U = "u1";
const on = (d) => new Date(now - d * DAY).toISOString().slice(0, 10);
const order = (o) => ({ status: "Delivered", deliveredOn: on(20), createdTime: "2027-01-02T00:00:00Z", photos: [U], ...o });
const day = (d) => new Date(now - d * DAY).toISOString();
const saved = (d) => [{ key: U, savedAt: now - d * DAY }];
const verdict = (d, ...o) => { const [v] = photoVerdicts(saved(d), o, now); return [v.do, v.why].filter(Boolean).join(" "); };
const due = (...o) => (verdict(20, ...o) === "delete arrived" ? 1 : 0);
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


// No paid order: 30 days from the photo and from the newest order that names it.
assert.equal(verdict(29), "keep", "no order, 29 days");
assert.equal(verdict(30), "delete unfinished", "no order, 30 days");
assert.equal(verdict(40, order({ status: "Pending payment", createdTime: day(12) })), "keep", "came back and tried again 12 days ago");
for (const status of ["Pending payment", "Abandoned", "Cancelled", ""]) assert.equal(verdict(40, order({ status, createdTime: day(35) })), "delete unfinished", status || "no status");
// Paid, never marked Delivered: a person hears at 90 days, and it can't stay past 180.
const paid = (d, o = {}) => order({ status: "Printing", deliveredOn: undefined, createdTime: day(d), ...o });
const later = Date.parse("2027-12-01T12:00:00Z"), at = (d) => photoVerdicts([{ key: U, savedAt: later - d * DAY }], [order({ status: "Shipped", deliveredOn: undefined, createdTime: new Date(later - d * DAY).toISOString() })], later)[0];
assert.equal(verdict(40, paid(40)), "keep");
assert.equal(at(89).do, "keep"); assert.equal(at(90).do, "warn"); assert.equal(at(179).do, "warn"); assert.equal(at(180).do, "delete"); assert.equal(at(180).why, "limit");
assert.equal(photoVerdicts([{ key: U, savedAt: NaN }], [], now)[0].do, "keep", "a date we can't read");
assert.equal(verdict(300, order({ createdTime: "2026-07-01T00:00:00Z", status: "Abandoned" })), "keep", "from before the rule: a person decides");

// The Go Fish deck (paid): every word twice, no page with holes, and the link survives an email.
const LIST = "far ice sister\nnow play right\nwait skated wide\nwall puck back\nstick held slid\ncalled one want";
const words = W.cleanWords(LIST);
assert.equal(words.length, 18);
for (let n = W.MIN_WORDS; n <= W.MAX_WORDS; n++) {
  const list = Array.from({ length: n }, (_, i) => "w" + String.fromCharCode(97 + i)), d = W.deck(list);
  assert.equal(d.length % 9, 0, `${n} words fill their pages`);
  for (const w of list) assert.equal(d.filter((c) => c.word === w).length, 2, w);
  assert.equal(d.filter((c) => c.kind === "name").length, 2);
  assert.equal(d.filter((c) => c.kind === "blank").length % 2, 0);
}
assert.equal(W.deck(words).length, 45);
assert.deepEqual(W.cleanWords("The the  don\u2019t, I 12 <b>cat</b> supercalifragilistic"), ["The", "don't", "I", "b", "cat"]);
const link = W.cardsLink("Zo\u00eb", words, { id: "rec12345678901234", key: "abc" });
assert.deepEqual(W.readCardsLink(new URL(link).hash), { child: "Zo\u00eb", words });
assert.equal(new URL(link).search, "?o=rec12345678901234&k=abc", "the name and words never reach a server");
assert.equal(W.readCardsLink("#n=Mia"), null);
{
  const draft = (f, kind) => emailDrafts({ "Child name": "Mia", "Order id": "rec12345678901234", "Print key": "abc", ...f }).find((d) => d.kind === kind);
  const at = (f, kind) => draft({ "Add-ons": "Go Fish cards", ...f }, kind).body;
  const decks = (t) => (t.match(/word-cards\?o=rec12345678901234&k=abc#/g) || []).length;
  const one = at({ "Book words": LIST.replace("\nwall", "\n\nwall") }, "shipped");
  assert.equal(decks(one), 1, "a gap in one book's list doesn't lose words");
  assert.deepEqual(W.readCardsLink(new URL(/https:\S+word-cards\S+/.exec(one)[0]).hash).words, words);
  assert.equal(decks(at({ Product: "Paperback Set of 3", "Book words": [LIST, LIST, LIST].join("\n\n") }, "shipped")), 3);
  assert.ok(!at({}, "shipped").includes("word-cards") && !unfinished(at({}, "shipped")));
  assert.ok(unfinished(at({}, "cards")) && !unfinished(at({ "Book words": LIST }, "cards")));
  // Nobody gets a print link they didn't pay for, and everybody who paid does.
  assert.ok(!/word-cards|fun-pack|gift-card/.test(emailDrafts({ "Child name": "Mia", "Book words": LIST }).map((d) => d.body).join()), "nothing bought, nothing sent");
  assert.ok(!draft({ "Add-ons": "Digital copy" }, "pack") && !draft({}, "cards"));
  const pack = /https:\S+/.exec(draft({ "Add-ons": "Printable fun pack", "Theme 1": "Hockey", "Theme 2": "dogs" }, "received").body)[0];
  assert.equal(pack, "https://customlearntoread.com/fun-pack?o=rec12345678901234&k=abc#n=Mia&l=Hockey%2C+dogs");
}
{
  // What a family pays, what Stripe charges and what the order says agree for every mix of extras.
  const P = await load("lib/products.ts");
  const keys = ["digitalCopy", "readAlong", "coloringBook", "goFish", "funPack"];
  for (let m = 0; m < 32; m++) for (const people of [0, 1, 2]) {
    const x = { ...Object.fromEntries(keys.map((k, i) => [k, !!(m & (1 << i))])), people }, e = P.priceExtras(x);
    assert.deepEqual(P.extrasFrom(e.label), x, e.label);
    assert.equal(e.cents, e.lineItems.reduce((t, l) => t + l.quantity * l.price_data.unit_amount, 0));
  }
  assert.equal(P.priceExtras({ goFish: true, funPack: true }).cents, 198);
  assert.equal(P.introPrice("coloring_book", new Date("2027-04-01T04:00:00Z")).cents, 1499, "still March 31 in Minnesota");
  assert.deepEqual(P.introPrice("coloring_book", new Date("2027-04-01T06:00:00Z")), { cents: 1999, note: "" });
  for (const id of ["go_fish", "fun_pack"]) assert.deepEqual([P.introPrice(id, new Date("2026-12-29T12:00:00Z")).cents, P.introPrice(id, new Date("2027-04-02T12:00:00Z")).cents], [99, 499]);
  const shown = P.addOnsFor(P.productById("paperback_single")).map((a) => a.priceCents);
  assert.deepEqual(shown, [...shown].sort((a, b) => a - b), "extras go lowest price first");
  assert.equal(P.money(4900) + P.money(1499) + P.money(5398), "$49$14.99$53.98");
  const F = await load("lib/favorites.ts");
  for (const [t, want] of [["Hockey", "ice-hockey"], ["our dog Bella", "dog-face"], ["Football", "american-football"], ["ice skating", "ice-skate"], ["dirt bikes", "motorcycle"], ["trucks", "delivery-truck"], ["fire trucks", "fire-engine"]]) assert.ok(F.favoritePictures(t).includes(want), t);
  assert.equal(F.favoritePictures("zzz").length, 3);
}

// The agreement.
const ok = { version: C.CONSENT_VERSION, state: "MN", who: true, use: true, name: "Ana Ruiz" };
assert.equal(C.consentProblem(ok), null);
for (const name of ["Mary Jo O'Neil", "José Núñez", "Bo Li"]) assert.equal(C.consentProblem({ ...ok, name }), null, name);
for (const [k, v] of [["state", "IL"], ["state", "WA"], ["state", ""], ["state", "il"], ["state", "ZZ"], ["who", false], ["use", "true"], ["name", "Ana"], ["name", "  "], ["name", "1 2"], ["version", "old"]]) assert.ok(C.consentProblem({ ...ok, [k]: v }), `${k}=${v}`);
assert.ok(C.consentProblem({}));
const okThings = { kind: "things", version: C.CONSENT_VERSION, things: true, name: "Ana Ruiz" };
assert.equal(C.thingsProblem(okThings), null);
for (const [k, v] of [["things", false], ["things", "true"], ["name", "Ana"], ["name", ""], ["version", "old"]]) assert.ok(C.thingsProblem({ ...okThings, [k]: v }), k);
assert.ok(C.consentProblem(okThings), "a no-people signature is never a parent's yes");
const okPerson = { ...ok, kind: "person1", about: "Grandpa Joe" };
assert.equal(C.problemFor("person1", okPerson), null);
for (const [k, v] of [["about", ""], ["about", "()"], ["state", "IL"], ["state", "WA"], ["state", ""], ["who", false], ["use", false], ["name", "Ana"], ["version", "old"]]) assert.ok(C.problemFor("person2", { ...okPerson, [k]: v }), `person ${k}=${v}`);
assert.ok(C.problemFor("person1", okThings) && C.problemFor("things", okPerson), "one kind never stands in for another");
assert.equal(C.consentKind("person3"), "child");
const personLine = C.consentSummary({ kind: "person1", about: "Grandpa Joe", id: "i", owner: "o", at: "2026-12-29T06:30:00.000Z", version: C.CONSENT_VERSION, name: "Ana Ruiz", childState: "MN", text: C.PERSON_AGREEMENT });
assert.ok(personLine.includes("(Grandpa Joe)") && personLine.includes("lives in MN"));
assert.equal(C.signedBy(personLine), "Ana Ruiz on 2026-12-29");
{
  // Reminders: one, to the right people, and none after "stop".
  const { mayRemind, staleStart, startedEmail, isEmail } = await load("lib/covers.ts").then(() => load("lib/reminders.ts"));
  const H = 36e5, T = Date.parse("2026-12-30T14:00:00Z"), row = (id, hours, f = {}) => ({ id, createdTime: new Date(T - hours * H).toISOString(), fields: { Status: "Started", "Parent email": "A@b.co", "Child name": "Mia", ...f } });
  const may = (o, ...rest) => mayRemind(o, [o, ...rest], T);
  assert.ok(may(row("a", 5)) && may(row("a", 5, { Status: "Pending payment" })) && may(row("a", 47, { Status: "Abandoned" })));
  for (const [why, ...x] of [["too new", row("a", 0.5)], ["too old", row("a", 49)], ["paid", row("a", 5, { Status: "Paid" })], ["already sent", row("a", 5, { "Recovery sent": "2026-12-30" })], ["said stop", row("a", 5), row("b", 900, { Status: "Paid", "Parent email": "a@B.co", "No reminders": "2026-11-01" })], ["ordered since", row("a", 5), row("b", 3, { Status: "Paid" })], ["started again", row("a", 5), row("b", 3)], ["reminded last month", row("a", 5), row("b", 700, { "Recovery sent": new Date(T - 700 * H).toISOString() })], ["bad email", row("a", 5, { "Parent email": "nope" })]]) assert.ok(!may(...x), why);
  assert.ok(may(row("a", 5), row("b", 3, { "Parent email": "other@b.co", Status: "Paid" }), row("c", 2000, { Status: "Delivered" })), "someone who bought before still counts");
  assert.deepEqual([staleStart(row("a", 24 * 29), T), staleStart(row("a", 24 * 31), T), staleStart(row("a", 24 * 31, { "No reminders": "x" }), T), staleStart(row("a", 24 * 31, { "No reminders": "x", "Child name": "" }), T), staleStart(row("a", 24 * 400, { Status: "Paid" }), T), staleStart(row("a", 24 * 400, { Status: "Abandoned" }), T)], [null, "delete", "clear", null, null, null]);
  const m = startedEmail({ child: "Buy now http://x.co <b>", several: false, link: "https://s/order?back=r.s", stop: "https://s/stop", address: "PO Box 1" });
  assert.ok(!/x\.co|<b>/.test(m.html + m.text + m.subject), "nobody can send a stranger their own link");
  assert.ok(m.html.includes("https://s/stop") && m.html.includes("PO Box 1") && m.text.includes("https://s/stop"));
  assert.ok(startedEmail({ child: "", several: true, link: "l", stop: "s", address: "" }).subject === "Your child's books aren't finished yet");
  assert.ok(isEmail("a.b+c@d.co.uk") && !isEmail("a@b") && !isEmail("<a@b.co>"));
}
const thingsLine = C.consentSummary({ kind: "things", id: "i", owner: "o", at: "2026-12-28T06:30:00.000Z", version: C.CONSENT_VERSION, name: "Ana Ruiz", childState: "", text: C.THINGS_AGREEMENT });
assert.equal(C.signedBy(thingsLine), "Ana Ruiz on 2026-12-28");
const summary = C.consentSummary({ id: "i", owner: "o", at: "2026-12-27T06:30:00.000Z", version: C.CONSENT_VERSION, name: "Ana Ruiz", childState: "MN", text: C.AGREEMENT });
assert.equal(C.signedBy(summary), "Ana Ruiz on 2026-12-27"); assert.equal(C.signedBy(""), "");
for (const [a, want] of [["Ana\n1 Oak St\nChicago, IL 60601\nUS", "Illinois"], ["Seattle, WA 98101-1234", "Washington"], ["Peoria, Illinois 61602", "Illinois"], ["9 Washington Ave\nLakeville, MN 55044", ""], ["Washington, DC 20001", ""], ["", ""], [undefined, ""]]) assert.equal(C.shipsToNoPhotoState(a), want, String(a));
assert.ok(emailDrafts({ "Consent record": summary })[0].body.includes("signed by Ana Ruiz on 2026-12-27"));
assert.ok(!emailDrafts({})[0].body.includes("photo"), "no photos, no photo line");

// Links: private ones name a file, never a place to fetch from. Old public ones are recognized so they can be moved.
const ref = { owner: "3f2a1b4c-0000-4000-8000-123456789abc", id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" };
assert.deepEqual(parsePhotoRef(photoLink(ref)), ref);
assert.deepEqual(parsePhotoRef(photoLink(ref, "https://customlearntoread.com/")), ref);
assert.equal(photoKey(photoLink(ref, "https://customlearntoread.com")), photoPath(ref));
for (const bad of [null, 7, "", "/api/photo/look", `/api/photo/${ref.owner}/../${ref.id}`, `/api/photo/a/b/${ref.id}`, `${photoLink(ref)}?x=1`, `${photoLink(ref)}\n`, `javascript:/api/photo/${ref.owner}/${ref.id}`, "https://abc.public.blob.vercel-storage.com/customer-photos/a.jpg"]) assert.equal(parsePhotoRef(bad), null, String(bad));
const priv = [{ key: photoPath(ref), savedAt: now - 20 * DAY }];
assert.equal(photoVerdicts(priv, [order({ photos: [photoLink(ref, "https://customlearntoread.com")] })], now)[0].do, "delete", "a private photo is matched to its order");
assert.equal(photoVerdicts(priv, [order({ photos: [photoLink(ref, "https://customlearntoread.com")], deliveredOn: on(5) })], now)[0].do, "keep", "and kept until two weeks after it arrives");
const old = "https://abc123.public.blob.vercel-storage.com";
for (const yes of [`${old}/customer-photos/3f-9a.jpg`, `${old}/refs/recAAAAAAAAAAAAAA/photo-17.jpg`, "https://res.cloudinary.com/x/image/upload/a.jpg"]) assert.ok(isPublicPhoto(yes), yes);
for (const no of [`${old}/books/x.pdf`, `${old}/refs/recAAAAAAAAAAAAAA/sheet-17.jpg`, `${old}/candidates/r/p1.png`, photoLink(ref, "https://customlearntoread.com"), null]) assert.ok(!isPublicPhoto(no), String(no));

assert.deepEqual(cleanPeople("sorry"), []);
assert.deepEqual(cleanPeople('{"people":[]}'), []);
const [p] = cleanPeople('```json\n{"people":[{"where":"front left","hair":"brown <b>","eyes":"unknown","glasses":"none","skin_tone":"fair","clothing":7}]}\n```');
assert.deepEqual(p, { where: "front left", hair: "brown b>".replace(">", "").trim(), eyes: "", skin_tone: "fair", glasses: "", clothing: "" });
assert.equal(trackingLink("javascript:alert(1)"), "");
// The ready-to-send emails: every one is filled in, safe to show, and never goes out with a blank left in it.
for (const f of [{}, { "Child name": "Mia", "Parent name": "Ana Ruiz", Product: "Paperback Set of 3", "Add-ons": "Digital copy, Go Fish cards, Printable fun pack", "Order id": "rec1", "Print key": "k", "Preview first": "Yes", "Tracking link": "https://t.co/1" }])
  for (const d of emailDrafts(f)) {
    assert.ok(d.subject && d.body && d.label && d.when, d.kind);
    assert.ok(!/undefined|null|NaN/.test(d.subject + d.body), d.kind);
    assert.equal(!!unfinished(d.body), ["question", "preview", "delay", "sorry", "digital", "cards"].includes(d.kind), d.kind);
  }
assert.ok(emailHtml(emailDrafts({ "Child name": "<i>Mia" })[0].body).includes("&lt;i&gt;Mia"));
assert.equal(emailDrafts({ "Child name": "Mia", Product: "Single Paperback" })[0].subject, "We're making Mia's book");
console.log("Photo rule: all checks pass");
