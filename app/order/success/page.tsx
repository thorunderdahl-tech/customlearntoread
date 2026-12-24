import { SHIPS_WITHIN } from "@/lib/products";
import ClearDraft from "./ClearDraft";
import UpsellOffers from "./UpsellOffers";

export const metadata = {
  title: "Order received | CustomLearnToRead",
};

export default function SuccessPage({
  searchParams,
}: {
  searchParams: { rla?: string; pid?: string; oid?: string; addon?: string; ff?: string };
}) {
  const readAlong = searchParams?.rla === "1";
  const addonDone = searchParams?.addon === "done";
  const friendsOrder = searchParams?.ff === "1"; // friends & family code — no payment, no receipt email
  return (
    <div className="center-narrow">
      <ClearDraft />
      <p className="eyebrow">Order confirmed</p>
      <h1>You&apos;re all set.</h1>
      {friendsOrder ? (
        <p>
          Thanks so much — your friends &amp; family code worked, so there&apos;s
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
        <p><strong>Your add-on is confirmed too</strong> — it&apos;s attached to this order.</p>
      )}
      {!addonDone && !friendsOrder && searchParams?.pid && (
        <UpsellOffers productId={searchParams.pid} orderId={searchParams?.oid || ""} />
      )}
      {readAlong && (
        <p>
          <strong>Parent Read-Along Lines:</strong> added. Each page will include
          a small grown-up read-aloud line alongside your child&apos;s own line,
          with a short note inside explaining how to read it together.
        </p>
      )}
      <h2>What happens next</h2>
      <p>
        Printed books usually ship within {SHIPS_WITHIN} of your order, and then
        travel by mail. Digital PDFs are emailed within about 5 business days.
        We&apos;ll email you when a printed book ships. If you asked to see two
        finished pictures first, we&apos;ll email those before we make the rest,
        so allow extra time.
      </p>
      <h2>Need to change something?</h2>
      {friendsOrder ? (
        <p>
          Email us at the address on our contact page — we can update names,
          spelling, themes, or shipping info before printing begins.
        </p>
      ) : (
        <p>
          Just reply to your confirmation email — we read every reply and can
          update names, spelling, themes, or shipping info before printing
          begins.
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
