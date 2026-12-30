import { getOrderRecord } from "@/lib/airtable";
import { printKey } from "@/lib/auth";
import { extrasFrom, SHIPPING_NOTE } from "@/lib/products";
import { getStripe } from "@/lib/stripe";
import { packLink } from "@/lib/wordCards";
import ClearDraft from "./ClearDraft";
import UpsellOffers from "./UpsellOffers";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Order received",
};

type Query = { rla?: string; pid?: string; oid?: string; addon?: string; ff?: string; dc?: string; session_id?: string };

/** The link to print the fun pack, only when this order really paid for one. The name and favorite things come from the order. */
async function packToPrint(q: Query): Promise<{ link: string; has: string }> {
  let has = "";
  try {
    let id = "", paidFor = "";
    if (q.session_id) {
      const s = await getStripe().checkout.sessions.retrieve(q.session_id);
      if (s.payment_status === "unpaid") return { link: "", has };
      id = s.metadata?.airtable_record_id || ""; has = paidFor = s.metadata?.add_ons || "";
    } else if (q.ff === "1" && q.oid) id = q.oid;
    if (!/^rec\w{14}$/.test(id)) return { link: "", has };
    const f = (await getOrderRecord(id))?.fields;
    if (!f) return { link: "", has };
    if (!q.session_id) paidFor = f.Status === "Paid" ? String(f["Add-ons"] || "") : "";
    if (!extrasFrom(paidFor).funPack) return { link: "", has };
    return { has, link: packLink(String(f["Child name"] || ""), ["Theme 1", "Theme 2", "Theme 3"].map((k) => f[k]).filter(Boolean).join(", "), { id, key: await printKey(id) }, "") };
  } catch (e: any) {
    console.error("fun pack link:", e?.message || e); // The email has it too.
    return { link: "", has };
  }
}

export default async function SuccessPage({ searchParams }: { searchParams: Query }) {
  const readAlong = searchParams?.rla === "1";
  const addonDone = searchParams?.addon === "done";
  const friendsOrder = searchParams?.ff === "1"; // friends & family code — no payment, no receipt email
  const { link: pack, has } = await packToPrint(searchParams || {});
  return (
    <div className="center-narrow">
      <ClearDraft />
      <p className="eyebrow">Order confirmed</p>
      <h1 className="painted">You&apos;re all <em>set!</em></h1>
      {friendsOrder ? (
        <p>
          Thanks so much. Your friends &amp; family code worked, so there&apos;s
          nothing to pay. We&apos;ve got everything we need and we&apos;ll get
          started on your book right away.
        </p>
      ) : (
        <p>
          Thanks so much. Your payment went through and we&apos;ve emailed you a
          receipt with all the details. We&apos;ll get started on your book right
          away.
        </p>
      )}
      {addonDone && (
        <p><strong>Your add-on is confirmed too.</strong> It&apos;s attached to this order.</p>
      )}
      {pack && <>
        <h2>Your fun pack is ready</h2>
        <p>A certificate, bookmarks, a reading path and a card to give now. The link is in your email too.</p>
        <p><a className="button primary" href={pack}>Open and print it</a></p>
      </>}
      {!addonDone && !friendsOrder && searchParams?.pid && (
        <UpsellOffers productId={searchParams.pid} orderId={searchParams?.oid || ""} has={has} />
      )}
      {readAlong && (
        <p>
          <strong>Grown-up line:</strong> added. Each page will have a second, smaller line for you
          to read aloud, next to your child&apos;s own line.
        </p>
      )}
      <h2>What happens next</h2>
      <p>
        {SHIPPING_NOTE}{" "}
        We&apos;ll email you when a printed book ships. If you asked to approve
        their character first, we&apos;ll email you a preview before we make the book,
        so allow extra time.
      </p>
      <h2>Need to change something?</h2>
      {friendsOrder ? (
        <p>
          Just reply to the email we sent you. We can fix names, spelling or your address any time before the book prints. To change the story or pictures, tell us right away.
        </p>
      ) : (
        <p>
          Just reply to your confirmation email. We read every reply. We can fix names, spelling or your address any time before the book prints. To change the story or pictures, tell us right away.
        </p>
      )}
      <p style={{ marginTop: 28 }}>
        <a className="button primary" href="/">
          Back to home
        </a>
      </p>
    </div>
  );
}
