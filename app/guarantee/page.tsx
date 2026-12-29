import Link from "next/link";

export const metadata = {
  title: "Our Guarantee & Returns",
  description:
    "Our happiness promise and return policy for personalized, made-to-order books.",
};

export default function GuaranteePage() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Our promise</p>
      <h1 className="painted">The <em className="red">love-it</em> guarantee</h1>
      <p>
        Every book is made from scratch for one child. If anything
        isn&apos;t right, we&apos;ll make it right. Here&apos;s exactly what that
        means.
      </p>

      <h2>If we make a mistake, we&apos;ll fix it</h2>
      <p>
        If your book arrives with a printing defect, shipping damage, or an error
        on our end (like a misspelled name, incorrect personalization, or a
        printing issue), let us know within 30 days.
      </p>
      <p>
        Email a photo of the issue to{" "}
        <a href="mailto:customlearntoread@gmail.com">customlearntoread@gmail.com</a>,
        and we&apos;ll replace your book at no cost.
      </p>

      <h2>If it doesn&apos;t feel quite right, reach out</h2>
      <p>
        Because every child is different, sometimes a story or reading level
        isn&apos;t exactly what you expected. If you contact us within 30 days,
        we&apos;ll work with you on a solution.
      </p>
      <ul>
        <li>
          <strong>Digital copies:</strong> We&apos;ll revise your book and send an
          updated copy.
        </li>
        <li>
          <strong>Printed books:</strong> We&apos;ll review the situation together
          and, when appropriate, offer a revision, a reprint, or a refund where that&apos;s the fair answer.
        </li>
      </ul>
      <p>
        We want this to be a book your child loves.
      </p>

      <h2>Want to see it first?</h2>
      <p>
        On the last step of your order, open &ldquo;Notes for us, or see two pictures first&rdquo; and check &ldquo;Show me two finished pictures first.&rdquo;
        We&apos;ll email you two pictures before we make the rest. You get one free
        round of changes, so tell us everything at once. After that, we finish
        and print the book. Fixing our own mistakes is always free and never
        counts as your round.
      </p>

      <h2>Why personalized books can&apos;t be returned</h2>
      <p>
        Every book is created exclusively for one child using their name,
        appearance, interests, and other personalized details. Because of that,
        personalized books can&apos;t be restocked or resold, so we can&apos;t
        accept returns or exchanges simply because you&apos;ve changed your mind.
      </p>
      <p>But if the mistake is ours, we&apos;ll always make it right.</p>

      <h2>Every book is truly one of a kind</h2>
      <p>
        Every illustration is made for your book with the help of AI tools, and
        we review each one. Small differences, such as slight color variations or how a detail of your child&apos;s look is drawn, are part of the process and aren&apos;t considered defects.
      </p>

      <h2>Your privacy matters</h2>
      <p>
        The information you provide is used only to create your book. Any photos
        you add are kept until two weeks after your book arrives, then we delete our copies within 30 days of the day it arrived. See our <Link href="/photo-policy">Photo Policy</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link> for more.
      </p>
    </div>
  );
}
