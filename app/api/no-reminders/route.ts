import { NextRequest, NextResponse } from "next/server";
import { getOrderRecord, updateOrderRecord } from "@/lib/airtable";
import { verifyTag } from "@/lib/auth";
import { NO_REMINDERS } from "@/lib/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const page = (head: string, body: string, status = 200) =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Reminders</title></head><body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1b1d22;background:#edf4fc"><main style="max-width:440px;margin:12vh auto;background:#fff;border-radius:16px;padding:32px 26px"><h1 style="font-size:26px;line-height:1.2;margin:0 0 12px">${head}</h1>${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  );
const allowed = async (req: NextRequest) => {
  const id = req.nextUrl.searchParams.get("id") || "";
  return /^rec[A-Za-z0-9]{14}$/.test(id) && (await verifyTag(id, "no-reminders", req.nextUrl.searchParams.get("s"))) ? id : "";
};
const lost = () => page("This link didn't work", `<p style="font-size:17px;line-height:1.5;margin:0">Reply to the email and we'll take you off by hand.</p>`, 404);

// Opening the link only shows a button, because some mail programs open every link by themselves.
export async function GET(req: NextRequest) {
  if (!(await allowed(req))) return lost();
  return page("Stop the reminders?", `<p style="font-size:17px;line-height:1.5;margin:0 0 20px">We won't email you about unfinished orders again.</p><form method="post"><button style="font:inherit;font-weight:700;font-size:17px;background:#1a5fb4;color:#fff;border:0;border-radius:999px;padding:14px 24px">Stop reminders</button></form>`);
}
export async function POST(req: NextRequest) {
  const id = await allowed(req);
  if (!id) return lost();
  try {
    await updateOrderRecord(id, { [NO_REMINDERS]: new Date().toISOString().slice(0, 10) });
    if (!(await getOrderRecord(id))?.fields[NO_REMINDERS]) throw new Error("not saved");
  } catch (e: any) {
    console.error("no-reminders failed", id, e?.message || e);
    return page("That didn't save", `<p style="font-size:17px;line-height:1.5;margin:0">Please try again, or reply to the email and we'll do it by hand.</p>`, 500);
  }
  return page("Done", `<p style="font-size:17px;line-height:1.5;margin:0">You won't get any more reminders from us.</p>`);
}
