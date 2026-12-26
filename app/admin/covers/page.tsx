import { isTestOrder, listOrders } from "@/lib/airtable";
import { cleanName } from "@/lib/covers";
import { COL, UNFINISHED, drawingRequest, emailOf, lovesOf, titleFor } from "@/lib/peek";
import Covers, { type Waiting } from "./Covers";
import "./covers.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Covers to send", robots: { index: false, follow: false } };

export default async function CoversPage({ searchParams }: { searchParams: { id?: string } }) {
  let waiting: Waiting[] = [], error = "";
  try {
    const all = (await listOrders()).filter((o) => !isTestOrder(o)), now = Date.now();
    waiting = all
      .filter((o) => {
        const age = now - new Date(o.createdTime).getTime(), mine = emailOf(o);
        return mine && UNFINISHED.has(String(o.fields["Status"] || "")) && !o.fields[COL.first] && age < 3 * 864e5 &&
          !all.some((x) => emailOf(x) === mine && (x.fields[COL.stop] || (x.id !== o.id && x.createdTime >= o.createdTime && x.fields["Status"] !== "Cancelled")));
      })
      .map((o) => ({
        id: o.id, child: cleanName(String(o.fields["Child name"] || "")), product: String(o.fields["Product"] || ""), loves: lovesOf(o.fields),
        when: new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(o.createdTime)),
        photos: String(o.fields["Reference photos"] || "").split(/\s+/).filter(Boolean), request: drawingRequest(o.fields), title: titleFor(lovesOf(o.fields)).map(([w]) => w).join(" "),
      }));
  } catch (e: any) {
    error = e?.message || "Couldn't load the orders.";
  }
  return <Covers waiting={waiting} open={searchParams.id || ""} error={error} live={process.env.VERCEL_ENV === "production"} />;
}
