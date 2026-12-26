import { NextRequest, NextResponse } from "next/server";
import { isFreeCode } from "@/lib/freeCode";
import { callerIp, tooMany } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Says whether a free code works, before the family fills in the order form. Checkout checks it again. */
export async function POST(req: NextRequest) {
  if (tooMany(`code:${callerIp(req.headers)}`, 12, 10 * 60 * 1000)) return NextResponse.json({ ok: false, error: "Too many tries. Please wait ten minutes." }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  return isFreeCode(b.code) ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: "That code didn't work. Check it and try again." }, { status: 404 });
}
