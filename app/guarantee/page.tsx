import Link from "next/link";

export const metadata = {
  title: "Guarantee and Refunds",
  description:
    "If we make a mistake, we fix it. What we replace, and why personalized books can't be returned.",
};

export default function GuaranteePage() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Guarantee and refunds</p>
      <h1 className="painted">If we make a mistake, <em className="red">we fix it</em></h1>
      <p>Every book is made from scratch for one child. We check every page before it prints.</p>

      <h2>We replace it free</h2>
      <p>
        If your book comes damaged or misprinted, or we got something wrong, like a
        misspelled name, tell us within 30 days of the day it arrives. Email a photo of the problem to{" "}
        <a href="mailto:customlearntoread@gmail.com">customlearntoread@gmail.com</a> and
        we&apos;ll send a new one at no cost. You don&apos;t need to send the first one back.
        If we can&apos;t replace it, we&apos;ll refund you.
      </p>
      <p>For a digital copy, we&apos;ll fix it and send it again.</p>

      <h2>No returns or refunds for other reasons</h2>
      <p>
        Because each book is personalized, we can&apos;t resell it. So once we start making your
        book, it can&apos;t be canceled, returned or refunded for a change of mind.
      </p>
      <p>
        If something else doesn&apos;t feel right, please write to us anyway. We read every email,
        and we&apos;ll do our best to help.
      </p>

      <h2>Want to see it first?</h2>
      <p>
        On the last step of your order, open &ldquo;Notes for us, or see two pictures first&rdquo; and check
        &ldquo;Show me two finished pictures first.&rdquo; We&apos;ll email you two pictures before we
        make the rest. You get one free round of changes, so tell us everything at once. After that,
        we finish and print the book. Fixing our own mistakes is always free and never counts as your round.
      </p>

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
