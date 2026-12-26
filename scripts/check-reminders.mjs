// Proves who gets a "you forgot something" email, and when. Nothing is sent.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";

const dir = mkdtempSync(join(tmpdir(), "remind-"));
for (const n of ["products", "covers", "peek", "peekEmails"]) {
  const code = ts.transpileModule(readFileSync(`lib/${n}.ts`, "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
  writeFileSync(join(dir, `${n}.mjs`), code.replace(/"@\/lib\/(\w+)"/g, (_, x) => `"./${x}.mjs"`));
}
const load = (n) => import(pathToFileURL(join(dir, `${n}.mjs`)).href);
const { nextStep, daytime, couponSet, couponEnds, lastDay, drawingRequest, titleFor, paint } = await load("peek");
const { firstEmail, couponEmail } = await load("peekEmails");

const H = 36e5, D = 24 * H, now = Date.parse("2027-02-10T16:00:00Z"), ago = (ms) => new Date(now - ms).toISOString();
let n = 0;
const order = (age, f = {}) => ({ id: `rec${++n}`, createdTime: ago(age), fields: { Status: "Pending payment", "Parent email": "Mom@example.com", "Reference photos": "/api/photo/x/y", ...f } });
const step = (o, ...others) => nextStep(o, [o, ...others], now);

assert.equal(step(order(30 * 6e4)), null, "still deciding: leave them alone for an hour");
assert.equal(step(order(2 * H)), "ask", "ask us for a cover");
assert.equal(step(order(2 * H, { "Reference photos": "" })), "plain", "no photo, so no cover to draw");
assert.equal(step(order(5 * H, { "Cover asked": ago(3 * H) })), null, "waiting for us to approve a cover");
assert.equal(step(order(25 * H, { "Cover asked": ago(23 * H), Status: "Abandoned" })), "plain", "a day went by with no cover");
assert.equal(step(order(4 * D)), null, "too old to start");
for (const s of ["Paid", "Printing", "Delivered", "Cancelled"]) assert.equal(step(order(2 * H, { Status: s })), null, `${s}: nothing to finish`);
assert.equal(step(order(2 * H, { "Parent email": "" })), null, "no email");
assert.equal(step(order(4 * D, { "Recovery sent": ago(2 * D) })), null, "two days after the first: too soon");
assert.equal(step(order(4 * D, { "Recovery sent": ago(3 * D) })), "coupon", "three days after the first");
assert.equal(step(order(9 * D, { "Recovery sent": ago(8 * D) })), null, "too late for the coupon");
assert.equal(step(order(5 * D, { "Recovery sent": ago(4 * D), "Coupon sent": ago(D) })), null, "the coupon is the last one");
// They came back.
const bought = order(H, { Status: "Paid", "Parent email": "mom@example.com " });
assert.equal(step(order(4 * D, { "Recovery sent": ago(3 * D) }), bought), null, "bought on a second try: no coupon");
assert.equal(step(order(2 * H), bought), null, "bought on a second try: no reminder");
assert.equal(step(order(2 * H), order(40 * D, { Status: "Delivered" })), "ask", "an older book doesn't stop a new reminder");
const older = order(20 * H), newer = order(2 * H);
assert.equal(step(older, newer), null, "two tries: the older one stays quiet");
assert.equal(step(newer, older), "ask", "two tries: only the newer one counts");
assert.equal(step(order(2 * H), order(20 * D, { "Recovery sent": ago(19 * D) })), null, "reminded lately");
assert.equal(step(order(2 * H), order(90 * D, { "No reminders": "2026-11-12" })), null, "asked us to stop, on any order");
assert.equal(step(order(2 * H, { "No reminders": "x" })), null, "asked us to stop");

assert.equal(daytime(Date.parse("2027-02-10T13:59:00Z")), false, "7:59 in the morning");
assert.equal(daytime(Date.parse("2027-02-10T14:00:00Z")), true, "8 in the morning");
assert.equal(daytime(Date.parse("2027-02-11T01:00:00Z")), false, "7 at night");
assert.equal(daytime(Date.parse("2027-07-10T13:00:00Z")), true, "8 in the morning, summer time");

const p = couponSet("Single Paperback"), h = couponSet("Single Hardcover");
assert.deepEqual([p.set.id, p.cents, p.singles], ["paperback_set", 10900, 14700]);
assert.deepEqual([h.set.id, h.cents, h.singles], ["hardcover_set", 14900, 20700]);
assert.equal(couponSet("Hardcover Set of 3").set.id, "hardcover_set");
const end = couponEnds(now);
assert.equal(new Date(end).toISOString().slice(0, 16), "2027-02-18T05:59", "the end of the seventh day");
assert.equal(lastDay(end), "Wednesday, February 17");

const base = { child: "Max", product: "Single Paperback", button: "https://x.test/go?a=1&b=2", stop: "https://x.test/stop", cover: true };
const one = firstEmail(base), two = couponEmail({ ...base, exp: end, keep: "https://x.test/keep?a=1&b=2" });
assert.equal(one.subject, "You forgot something! Max's cover is ready");
assert.match(one.html, /cid:cover/); assert.match(one.html, /a=1&amp;b=2/); assert.doesNotMatch(one.html + one.text, /coupon|% off/i);
assert.doesNotMatch(firstEmail({ ...base, cover: false }).html, /cid:|drew/);
assert.match(two.html, /\$109/); assert.match(two.html, /\$147/); assert.match(two.html, /<a href="https:\/\/x\.test\/keep/); assert.match(two.html, /February 17/);
assert.doesNotMatch(couponEmail({ ...base, product: "Paperback Set of 3", exp: end, keep: "https://x.test/k" }).html, /one book/);
for (const m of [one, two]) { assert.match(m.html, /stop/); assert.doesNotMatch(firstEmail({ ...base, child: "<b>" }).html, /<b>/); }
assert.match(firstEmail({ ...base, child: "" }).subject, /Your child's cover/);

const ask = drawingRequest({ "Theme 1": "Dinosaurs", Age: "4", Hair: "curly" });
assert.match(ask, /dinosaur/); assert.match(ask, /4\.5 heads/); assert.match(ask, /Hair: curly/);
assert.deepEqual(titleFor("knitting"), [["Has", "red"], ["Fun", "yellow"]]);
assert.deepEqual(paint(" Rides  a Dino "), [["Rides", "red"], ["a Dino", "yellow"]]);
console.log("Reminders: all checks pass.");
