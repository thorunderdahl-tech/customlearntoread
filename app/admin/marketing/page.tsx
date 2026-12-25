import { listAdGroups, listPlan, cardPath, type AdGroup, type PlanItem } from "@/lib/marketing";
import { isTestOrder, listOrders } from "@/lib/airtable";
import MarketingClient from "./MarketingClient";
import "./marketing.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Marketing", robots: { index: false, follow: false } };

export default async function MarketingPage() {
  let plan: PlanItem[] = [], ads: AdGroup[] = [], error = "";
  const from: Record<string, number> = {};
  try {
    [plan, ads] = await Promise.all([listPlan(), listAdGroups()]);
    plan = await Promise.all(plan.map(async (i) => (i.kind === "Post" && i.headline ? { ...i, image: await cardPath(i.headline, i.picture) } : i)));
    for (const o of await listOrders()) {
      if (isTestOrder(o) || !o.fields["Stripe ID"]) continue;
      const k = String(o.fields["Came from"] || "").trim();
      if (k) from[k] = (from[k] || 0) + 1;
    }
  } catch (e: any) {
    error = e?.message || "Couldn't load the plan.";
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  return <MarketingClient plan={plan} ads={ads} from={from} today={today} error={error} />;
}
