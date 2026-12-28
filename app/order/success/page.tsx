import { SHIPPING_NOTE } from "@/lib/products";
import ClearDraft from "./ClearDraft";
import UpsellOffers from "./UpsellOffers";

export const metadata = {
  title: "Order received",
};

export default function SuccessPage({
  searchParams,
}: {
  searchParams: { rla?: string; pid?: string; oid?: string; addon?: string; ff?: string; dc?: string; card?: string };
}) {
  const readAlong = searchParams?.rla === "1";
  const addonDone = searchParams?.addon === "done";
  const friendsOrder = searchParams?.ff === "1"; // friends & family code — no payment, no receipt email
  // First thing on the page if they asked for the card on the order form, further down if not.
  const giftCard = (
    <>
      <h2>{searchParams?.card === "1" ? "Your card is ready" : "Is it a gift?"}</h2>
      <p>
        Print a card with their name on it, so you have something to hand over while we make the book.
      </p>
      <p><a className="button secondary" href="/gift-card">{searchParams?.card === "1" ? "Open and print the card" : "Make the gift card"}</a></p>
    </>
  );
  return (
    <div className="center-narrow">
      <ClearDraft />
      <p className="eyebrow">Order confirmed</p>
      <h1 className="painted">You&apos;re all <em>set!</em></h1>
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
      {searchParams?.card === "1" && giftCard}
      {!addonDone && !friendsOrder && searchParams?.pid && (
        <UpsellOffers productId={searchParams.pid} orderId={searchParams?.oid || ""} hasCopy={searchParams?.dc === "1"} />
      )}
      {readAlong && (
        <p>
          <strong>Grown-up line:</strong> added. Each page will have a second, smaller line for you
          to read aloud, next to your child&apos;s own line.
        </p>
      )}
      {searchParams?.card !== "1" && giftCard}
      <h2>What happens next</h2>
      <p>
        {SHIPPING_NOTE}{" "}
        We&apos;ll email you when a printed book ships. If you asked to see two
        finished pictures first, we&apos;ll email those before we make the rest,
        so allow extra time.
      </p>
      <p>
        When the book ships, that email also has your free{" "}
        <a href="/word-cards">Go Fish cards to print</a>, made from the words in the story.
      </p>
      <h2>Need to change something?</h2>
      {friendsOrder ? (
        <p>
          Just reply to the email we sent you. We can update names,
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
