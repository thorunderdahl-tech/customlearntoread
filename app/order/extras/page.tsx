import { mayPrint } from "@/lib/auth";
import { getOrderRecord } from "@/lib/airtable";
import { productByName } from "@/lib/products";
import UpsellOffers from "../success/UpsellOffers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add to your order", robots: { index: false, follow: false } };

const NOT_PAID = ["Pending payment", "Abandoned", "Cancelled", "Canceled", "Refunded"];

/** Extras for an order that's already paid. The link is in the order email, and only that order's key opens it. */
export default async function ExtrasPage({ searchParams }: { searchParams: { o?: string; k?: string } }) {
  let order: Awaited<ReturnType<typeof getOrderRecord>> | null = null;
  if (/^rec\w{14}$/.test(searchParams?.o || "") && (await mayPrint(searchParams))) {
    try { order = await getOrderRecord(searchParams.o!); } catch (e: any) { console.error("extras page:", e?.message || e); }
  }
  const f = order?.fields;
  const product = f && !NOT_PAID.includes(String(f.Status || "")) ? productByName(String(f.Product || "")) : undefined;
  const child = String(f?.["Child name"] || "").trim();
  return (
    <div className="center-narrow">
      {order && product ? <>
        <h1 className="painted">Add to {child ? `${child}'s` : "your"} <em>order</em></h1>
        <UpsellOffers productId={product.id} orderId={order.id} has={String(f?.["Add-ons"] || "")} printed={/printing|shipped|delivered/i.test(String(f?.Status || "")) || !!f?.["Shipped on"]} />
      </> : <>
        <h1 className="painted">This link isn&apos;t <em>working</em></h1>
        <p>Please open it straight from your order email. If it still doesn&apos;t work, reply to that email and we&apos;ll help.</p>
      </>}
    </div>
  );
}
