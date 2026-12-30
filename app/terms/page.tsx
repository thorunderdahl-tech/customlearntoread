import { SHIPPING_NOTE } from "@/lib/products";

export const metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Terms</p>
      <h1>Terms of Service</h1>
      <p className="hint">Last updated December 28, 2026.</p>
      <h2>The product</h2>
      <p>
        We create personalized beginning-reader books based on the details you
        provide. Each book is custom-made and not resold. We use AI tools to
        help write and illustrate each book, and we review every book before it
        prints.
      </p>
      <h2>Original stories and characters</h2>
      <p>
        We do not use trademarked characters, team logos, or copyrighted
        artwork. Stories and characters are original works inspired by the
        themes and details you submit.
      </p>
      <h2>Production and shipping</h2>
      <p>
        {SHIPPING_NOTE}
      </p>
      <h2>Subscriptions</h2>
      <p>
        The Quarterly Reading Club isn&apos;t open for new orders right now.
        When it is, it bills once per season (every three months)
        until canceled: $89 for your first season, then $69 each season after.
        Each season&apos;s shipment is a set of three personalized paperbacks.
        You can cancel any time by replying to your latest order email or by
        writing to us. Your next season&apos;s billing will be stopped. We
        don&apos;t refund a season once its books have gone into production.
      </p>
      <h2>Revisions and returns</h2>
      <p>
        Because every book is personalized, it can&apos;t be canceled, returned or refunded for a change of mind once we start making it. If it arrives damaged or misprinted, or we made a mistake, email us a photo within 30 days of the day it arrives and we&apos;ll replace it free. If we can&apos;t replace it, we&apos;ll refund you.
        If you ask to approve a preview of the character before we make the book, you
        get one free round of changes. Send everything in one reply. After that
        round we finish and print the book. Fixing our own mistakes is always
        free and never counts as your round.
        Full details are on our <a href="/guarantee">Guarantee and refunds</a> page.
      </p>
      <h2>Limitation of liability</h2>
      <p>
        We make no guarantee of specific reading outcomes. The books are
        designed to be confidence-building and fun; learning to read is
        ultimately the result of practice and the support of caring adults.
      </p>
      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the State of California, USA.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about these terms? Email{" "}
        <a href="mailto:customlearntoread@gmail.com">customlearntoread@gmail.com</a>.
      </p>
      <h2>Updates</h2>
      <p>
        We may update these terms occasionally. Material changes will be noted
        at the top of this page.
      </p>
    </div>
  );
}
