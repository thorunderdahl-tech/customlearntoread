// One small file a day that says what the photo clean-up did. Server only. The morning email reads it, so a
// clean-up that failed, or never ran, can't go unnoticed.
import { readJson, saveJson } from "@/lib/photoStore";
import type { Why } from "@/lib/photos";

export type PhotoLog = {
  at: string;
  /** Names of files in our own store. Never a picture, a child's name or an address. */
  deleted: { photo: string; why: Why; orders: string[] }[];
  failed: { photo: string; why: Why; orders: string[] }[];
  /** Due as "unfinished", but Stripe shows a payment or couldn't be asked. */
  held: { photo: string; orders: string[]; reason: string }[];
  /** Paid 90 days ago or more and still not marked Delivered. */
  waiting: string[];
  problems: string[];
};
const path = (day: string) => `photo-log/${day}.json`;
export const readLog = (day: string) => readJson<PhotoLog>(path(day));

/** A second run on the same day adds to the first. */
export async function saveLog(log: PhotoLog): Promise<void> {
  const day = log.at.slice(0, 10);
  const before = await readLog(day);
  await saveJson(path(day), before ? { ...log, deleted: [...before.deleted, ...log.deleted] } : log, true);
}
