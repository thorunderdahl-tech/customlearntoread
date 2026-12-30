// Keeps the signed photo agreements. Server only.
//
// Each one is its own small file in the private photo store, under photo-consents/. They are our proof that a parent
// said yes, so photo deletion never touches them. If one can't be saved, the photo isn't taken.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { sessionSecret } from "@/lib/auth";
import { AGREEMENT, PERSON_AGREEMENT, THINGS_AGREEMENT, cleanAbout, cleanSignature, isPerson, CONSENT_VERSION, type ConsentInput, type ConsentKind, type SignedConsent } from "@/lib/photoConsent";
import { readJson, saveJson } from "@/lib/photoStore";

const PREFIX = "photo-consents/";
const COOKIE: Record<ConsentKind, string> = { child: "__Host-clr_agreed", things: "__Host-clr_agreed_things", person1: "__Host-clr_agreed_p1", person2: "__Host-clr_agreed_p2" };
const DAYS = 30;
const path = (owner: string, id: string) => `${PREFIX}${owner}/${id}.json`;
/** Each kind has its own mark, so a "no people" signature can't be passed off as a parent's. */
const mac = (body: string, kind: ConsentKind) => createHmac("sha256", sessionSecret()).update(`photo-consent:${kind === "child" ? "" : `${kind}:`}${body}`).digest();

export async function saveConsent(owner: string, c: ConsentInput, kind: ConsentKind): Promise<SignedConsent> {
  const signed: SignedConsent = { kind, id: randomUUID(), owner, at: new Date().toISOString(), version: CONSENT_VERSION, name: cleanSignature(c.name), childState: kind === "things" ? "" : String(c.state), ...(isPerson(kind) ? { about: cleanAbout(c.about) } : {}), text: kind === "child" ? AGREEMENT : kind === "things" ? THINGS_AGREEMENT : PERSON_AGREEMENT };
  await saveJson(path(owner, signed.id), signed);
  return signed;
}

/** Remembers, in this browser only, which agreement was signed. */
export function rememberConsent(res: NextResponse, c: SignedConsent): void {
  const kind = c.kind || "child";
  const body = `${c.owner}.${c.id}.${c.version}.${Date.now() + DAYS * 864e5}`;
  res.cookies.set(COOKIE[kind], `${body}.${mac(body, kind).toString("base64url")}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
}

/** The agreement this browser signed, if it is for these photos and today's wording. */
export function consentFrom(req: NextRequest, owner: string | null, kind: ConsentKind = "child"): { owner: string; id: string } | null {
  if (!sessionSecret() || !owner) return null;
  const [who, id, version, exp, sig, extra] = (req.cookies.get(COOKIE[kind])?.value || "").split(".");
  if (!sig || extra !== undefined || who !== owner || version !== CONSENT_VERSION || !/^[0-9a-f-]{36}$/.test(id) || !/^\d{13}$/.test(exp)) return null;
  const want = mac(`${who}.${id}.${version}.${exp}`, kind), given = Buffer.from(sig, "base64url");
  return given.length === want.length && timingSafeEqual(given, want) && Date.now() < Number(exp) ? { owner: who, id } : null;
}

export const readConsent = (c: { owner: string; id: string }) => readJson<SignedConsent>(path(c.owner, c.id));

/** Ties a signed agreement to an order. The signed copy itself is never changed. */
export async function linkConsent(c: SignedConsent, order: { orderId: string; email: string; child: string; photos: number }): Promise<void> {
  await saveJson(`${PREFIX}${c.owner}/${c.id}-order-${order.orderId.replace(/[^\w-]/g, "")}.json`, { ...order, at: new Date().toISOString(), consent: c });
}
