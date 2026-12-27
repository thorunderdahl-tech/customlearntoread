import Link from "next/link";
import Image from "next/image";
import { DIGITAL_COPY, FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
import { Levels, NameAndLoves, Shop, type Plan } from "./HomeParts";
import "./home.css";

const productSchema = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Personalized Learn-to-Read Books",
  description:
    "Personalized learn-to-read books featuring your child by name and likeness. Made for beginning readers.",
  brand: { "@type": "Brand", name: "CustomLearnToRead" },
  offers: FOR_SALE.map((p) => ({
    "@type": "Offer",
    name: p.name,
    priceCurrency: "USD",
    price: (p.priceCents / 100).toFixed(2),
    availability: "https://schema.org/InStock",
  })),
};

const INSIDE = [
  { src: "maya-23-w", title: "Big, clear words", text: "chosen for their level." },
  { src: "maya-12-w", title: "26 story pages", text: "with one clear picture each." },
  { src: "maya-29-w", title: "Sound it out.", text: "Words from their own story." },
  { src: "maya-30-w", title: "Tricky words", text: "to learn by heart." },
  { src: "maya-front-c", title: "Their name", text: "on the cover, in the title." },
  { src: "maya-02-w", title: "Your message", text: "printed at the front." },
  { src: "maya-31-w", title: "Read it again,", text: "a little smoother." },
  { src: "maya-32-w", title: "Talk it over", text: "together." },
];

const PAGE_SIZE = { width: 760, height: 1175 };

export default function Home() {
  const plans: Record<string, Plan> = Object.fromEntries(
    FOR_SALE.map((p) => [p.id, { id: p.id, price: p.priceLabel, cents: p.priceCents }]),
  );
  return (
    <div className="ap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />

      <NameAndLoves />

      <section className="ap-sec ap-said" aria-label="What families say">
        <div className="ap-quotes">
          <figure>
            <blockquote>&ldquo;She loves it. They&apos;re amazing. Thank you!!!&rdquo;</blockquote>
            <figcaption>A dad in Minnesota, on his daughter&apos;s book</figcaption>
          </figure>
          <figure>
            <blockquote>&ldquo;The books are perfect, I can&apos;t wait to see my grandson open them up.&rdquo;</blockquote>
            <figcaption>A grandparent, on books for a grandson</figcaption>
          </figure>
        </div>
      </section>

      <section className="ap-sec ap-gray" id="inside">
        <h2>Look inside. <span>A story they love, in words they can read.</span></h2>
        <ul className="ap-shelf" tabIndex={0} aria-label="Sample pages. Scroll sideways to see more.">
          {INSIDE.map((p) => (
            <li key={p.src}>
              <p><b>{p.title}</b> {p.text}</p>
              <Image src={`/art/${p.src}.webp`} {...PAGE_SIZE} sizes="260px" alt={`Sample page: ${p.title} ${p.text}`} />
            </li>
          ))}
        </ul>
      </section>

      <section className="ap-sec" id="how">
        <h2>Order in minutes. <span>We do the rest.</span></h2>
        <ol className="ap-steps">
          <li><h3>Tell us about them</h3><p>Add a photo and what they love. Our form fills in how they look.</p></li>
          <li><h3>We write and draw it</h3><p>A new story, in words they can sound out. We check every page.</p></li>
          <li><h3>It comes in the mail</h3><p>A real printed book, theirs to keep.</p></li>
        </ol>
      </section>

      <section className="ap-sec ap-gray" id="levels">
        <h2>Four levels. <span>Easy enough to feel proud.</span></h2>
        <Levels />
        <p className="ap-link"><Link href="/reading-approach">How we choose every word</Link></p>
      </section>

      <section className="ap-sec" id="formats">
        <h2>Pick their book. <span>Every one is made to order.</span></h2>
        <Shop plans={plans} digital={DIGITAL_COPY.priceCents / 100} />
        <p className="ap-small ap-ship">{SHIPPING_NOTE}</p>
      </section>

      <section className="ap-sec ap-gray">
        <div className="ap-trust">
          <div>
            <h3>Made by a Minnesota family</h3>
            <p>Our son needed a book he actually wanted to read, so we made him one.</p>
            <Link href="/about">Read our story</Link>
          </div>
          <div>
            <h3>If it&apos;s not right, we fix it</h3>
            <p>A revision, a reprint, or a refund where that&apos;s the fair answer.</p>
            <Link href="/guarantee">Our love-it guarantee</Link>
          </div>
        </div>
      </section>

      <section className="ap-sec ap-faq" id="faq">
        <h2>Questions? <span>Answers.</span></h2>
        <div className="faq-list">
          <details>
            <summary>How long until I get my book?</summary>
            <p>
              {SHIPPING_NOTE} Requesting a preview of two illustrations extends
              production time. You get one free round of changes. We&apos;ll email you when a printed book ships.
            </p>
          </details>
          <details>
            <summary>What happens to my photos?</summary>
            <p>
              We use them only to make your book. We don&apos;t use them to train AI. We keep
              them until two weeks after it arrives, in case something needs fixing, then we delete our copies.
              We don&apos;t take photos of children in Illinois or Washington, so we draw those books from
              your description. <a href="/photo-policy">Read our photo policy</a>.
            </p>
          </details>
          <details>
            <summary>Do you use AI?</summary>
            <p>
              Yes. We use AI tools to help write each story and draw each picture, and we
              review every book before it prints. Every word is checked against your
              child&apos;s reading level.
            </p>
          </details>
          <details>
            <summary>It&apos;s a gift. Will I have something to hand over?</summary>
            <p>
              Yes. Print our free <Link href="/gift-card">gift card</Link> with their name on it and
              give them that while we make the book.
            </p>
          </details>
          <details>
            <summary>What if I don&apos;t know the reading level?</summary>
            <p>
              When in doubt, choose the easier level. Confidence matters most
              for a brand-new reader.
            </p>
          </details>
          <details>
            <summary>Can I see the pictures before you make the whole book?</summary>
            <p>
              Yes, if you&apos;d like. Check the box when you order and we&apos;ll email you two
              finished pictures first. It adds time, because we wait for your answer before
              making the rest.
            </p>
          </details>
          <details>
            <summary>Can I include a favorite sport, pet, or stuffed animal?</summary>
            <p>
              Yes. Favorite activities, pets, stuffed animals, family members,
              colors, and numbers are exactly what make the book exciting.
            </p>
          </details>
          <details>
            <summary>What if we don&apos;t love it?</summary>
            <p>
              Tell us what to fix and we&apos;ll work with you to make it
              right &mdash; a revision, a reprint, or a refund where that&apos;s
              the fair answer. We want kids excited about reading &mdash; not
              stuck with a book that doesn&apos;t feel right. See our{" "}
              <Link href="/guarantee">love-it guarantee</Link> for the details.
            </p>
          </details>
        </div>
        <details className="ap-more">
          <summary>More questions</summary>
          <div className="faq-list">
          <details>
            <summary>Can the story help with something, like sharing or tryouts?</summary>
            <p>
              Yes. Pick a lesson when you order, such as making friends, sharing, not getting
              your way, meeting new people, a big change, or tryouts. It&apos;s optional and
              free. The story shows it through what your child does, without preaching.
            </p>
          </details>
          <details>
            <summary>Is this decodable, or just &ldquo;leveled&rdquo;?</summary>
            <p>
              Decodable. Words are restricted to the phonics patterns taught
              by that level, plus a small, tracked set of high-frequency
              &ldquo;heart words.&rdquo; At Level 4, the decodable scaffolding
              gradually comes off &mdash; by design. Illustrations support
              meaning, but your child reads the words &mdash; not the picture.{" "}
              <Link href="/reading-approach">See how we choose every word &rarr;</Link>
            </p>
          </details>
          <details>
            <summary>What&apos;s your evidence it works?</summary>
            <p>
              We don&apos;t claim proven outcomes. We build on
              structured-literacy principles and publish our method &mdash;
              the skills matrix, the word-choice rules, even the practice words
              at the back of every book &mdash; so you can judge it yourself.
            </p>
          </details>
          <details>
            <summary>What makes this different from other personalized books?</summary>
            <p>
              Most personalized books just insert your child&apos;s name into a
              generic story. We build the whole story around what your child
              actually loves &mdash; their dog, their grandpa, their soccer
              jersey number &mdash; and write it at the reading level
              they&apos;re ready for. Big text, simple words, a hero they
              recognize as themselves.
            </p>
          </details>
          <details>
            <summary>What&apos;s the print quality?</summary>
            <p>
              Books are 5.5 by 8.5 inches, a comfortable size for small hands, with
              32 full-color pages. Paperbacks are professionally printed on thick
              matte paper. Hardcovers have the same pages in a hard case.
            </p>
          </details>
          <details>
            <summary>Can you use licensed characters?</summary>
            <p>
              No. We avoid trademarked characters, logos, and copyrighted
              worlds. We can create an original story inspired by a child&apos;s
              interests.
            </p>
          </details>
          <details>
            <summary>How long is the book, and what are the last pages for?</summary>
            <p>
              Every book is 32 pages: a title page, a dedication, 26 story pages and four
              practice pages. The practice pages use words and lines from your child&apos;s own
              story. They sound out a few words, learn the tricky ones, read a favorite part
              again, and talk about what happened.
            </p>
          </details>
          <details>
            <summary>Do I have to describe my child?</summary>
            <p>
              No. Add a photo and we fill in their hair, eyes, skin tone and clothes for you.
              Check it, change anything, and add details a photo can&apos;t show. If you&apos;d
              rather not send a photo, you can type a description instead.
            </p>
          </details>
          <details>
            <summary>What are Parent Read-Along Lines?</summary>
            <p>
              An optional feature you can turn on when you order &mdash; it&apos;s
              off by default and free. Each page gets a second line, smaller and in
              italics, for a grown-up to read aloud, with richer words and a fuller
              story. Your child still reads their own simple line at their level.
              It&apos;s a gentle way to support reading comprehension while they
              build their decoding skills. <Link href="/reading-approach">Learn how it works &rarr;</Link>
            </p>
          </details>
          </div>
        </details>
      </section>
    </div>
  );
}
