import { NextRequest, NextResponse } from "next/server";
import { getOrderRecord, updateOrderRecord, FULFILLMENT_STATUSES } from "@/lib/airtable";

export const runtime = "nodejs";

// Update a single order's fulfillment status. (Auth enforced by middleware.)
// Body: { id: string, status: string }, or { id, otherCopiesDeleted: true } once the copies outside this site are gone.
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = body?.id;
    const status = body?.status;
    if (!id) {
      return NextResponse.json({ error: "Missing order id" }, { status: 400 });
    }
    if (body?.otherCopiesDeleted === true) {
      const on = new Date().toISOString().slice(0, 10);
      await updateOrderRecord(id, { "Other copies deleted on": on });
      // A missing column is dropped quietly by updateOrderRecord. This is a record we rely on, so check it.
      if ((await getOrderRecord(id))?.fields?.["Other copies deleted on"] !== on) throw new Error('That didn\'t save. The Orders table needs a column named "Other copies deleted on".');
      return NextResponse.json({ ok: true, on });
    }
    if (typeof body?.bookWords === "string") {
      const words = body.bookWords.trim().slice(0, 2000);
      await updateOrderRecord(id, { "Book words": words });
      // A missing column is dropped quietly, and the family would never get their cards. So check.
      if (String((await getOrderRecord(id))?.fields?.["Book words"] || "").trim() !== words) throw new Error('That didn\'t save. The Orders table needs a text column named "Book words".');
      return NextResponse.json({ ok: true, words });
    }
    if (!status || !FULFILLMENT_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    // "Delivered" means it is in the family's hands. The date starts the two-week photo clock,
    // so it is set once, and cleared if the order turns out not to have arrived.
    const fields: Record<string, any> = { Status: status };
    const arrived = (await getOrderRecord(id))?.fields?.["Delivered on"];
    if (status === "Delivered" && !arrived) fields["Delivered on"] = new Date().toISOString().slice(0, 10);
    if (status !== "Delivered" && arrived) fields["Delivered on"] = null;
    await updateOrderRecord(id, fields);
    return NextResponse.json({ ok: true, status });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Update failed" },
      { status: 500 },
    );
  }
}
