// The first screen of the order form, saved so a family can come back to it. Server only.
import { getOrderRecord, type AirtableOrder } from "@/lib/airtable";
import { signTag, verifyTag } from "@/lib/auth";
import { STARTED } from "@/lib/reminders";

/** What the browser and the reminder email hold: the row's id and our signature on it. */
export const startRef = async (id: string) => `${id}.${await signTag(id, "start")}`;

/** The saved first screen behind a reference. Null if it's forged, gone, or has already become an order. */
export async function findStarted(ref: unknown): Promise<AirtableOrder | null> {
  const [id, sig, extra] = typeof ref === "string" ? ref.split(".") : [];
  if (extra !== undefined || !/^rec[A-Za-z0-9]{14}$/.test(id || "") || !(await verifyTag(id, "start", sig))) return null;
  const row = await getOrderRecord(id);
  return row?.fields?.["Status"] === STARTED ? row : null;
}
