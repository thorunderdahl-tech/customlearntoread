import Link from "next/link";
import Image from "next/image";
import { DIGITAL_COPY, FOR_SALE, FUN_PACK, money, READ_ALONG, SHIPPING_NOTE } from "@/lib/products";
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
  { src: "maya-23-w", title: "Big, clear words", text: "Picked for their level." },
  { src: "maya-12-w", title: "28 story pages", text: "One clear picture on each." },
  { src: "maya-words-w", title: "Words I can read", text: "A list from their own story." },
  { src: "maya-stars-w", title: "Five stars to color", text: "Read it, then tell what happened." },
  { src: "charlotte-front-c", title: "Their name", text: "On the cover, in the title." },
  { src: "charlotte-page2-w", title: "Your message", text: "Printed at the front." },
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

      <section className="ap-sec ap-sun" id="inside">
        <h2>Look <em className="red">inside</em></h2>
        <p className="ap-line">A story they love, in words picked for their level.</p>
        <ul className="ap-shelf" tabIndex={0} aria-label="Sample pages. Scroll sideways to see more.">
          {INSIDE.map((p) => (
            <li key={p.src}>
              <h3>{p.title}</h3><p>{p.text}</p>
              <Image src={`/art/${p.src}.webp`} {...PAGE_SIZE} sizes="260px" alt={`Sample page: ${p.title} ${p.text}`} />
            </li>
          ))}
        </ul>
      </section>

      <section className="ap-sec" id="how">
        <h2>You tell us. <em>We make it.</em></h2>
        <ol className="ap-steps">
          <li><h3>Tell us about them</h3><p>Tell us what they love. Add a photo, or just describe them. No photo is OK.</p></li>
          <li><h3>We write and draw it</h3><p>A new story, in words picked for their level. We check every page.</p></li>
          <li><h3>It comes in the mail</h3><p>A real printed book, theirs to keep.</p></li>
        </ol>
      </section>

      <section className="ap-sec ap-sky" id="levels">
        <h2>Easy enough to feel <em className="red">proud</em></h2>
        <p className="ap-line">Four levels. Pick the one that fits today.</p>
        <Levels />
        <p className="ap-link"><Link href="/reading-approach">How we choose every word</Link></p>
      </section>

      <section className="ap-sec" id="formats">
        <h2>Pick their <em>book</em></h2>
        <p className="ap-line">Every one is made to order.</p>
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
        <h2>Questions? <em>Answers.</em></h2>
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
              Yes. Add the <Link href="/fun-pack">printable fun pack</Link> for {money(FUN_PACK.priceCents)}. It has a card with their name on it, so print that and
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
            <summary>Can the story help with something, like sharing or making friends?</summary>
            <p>
              Yes. Pick a lesson when you order, such as making friends, being brave, being kind,
              when things don&apos;t go your way, a big change, or trying again. It&apos;s optional and
              free. The story shows it through what your child does, without preaching.
            </p>
          </details>
          <details>
            <summary>Can my child sound out the words?</summary>
            <p>
              Most of them. At Levels 1, 2 and 3 we check every story word against the letter
              sounds for that level. Common words like &ldquo;the&rdquo; and &ldquo;said,&rdquo; names and
              favorite things can be harder. Page 2 lists the ones to say together first. Level 4
              isn&apos;t limited to certain letter sounds.{" "}
              <Link href="/reading-approach">How we choose every word &rarr;</Link>
            </p>
          </details>
          <details>
            <summary>Is this a reading program?</summary>
            <p>
              No. It&apos;s a storybook to practice with. Our books haven&apos;t been tested in a
              study, so we don&apos;t promise results. We do show you exactly{" "}
              <Link href="/reading-approach">how we choose the words</Link>.
            </p>
          </details>
          <details>
            <summary>What makes this different from other personalized books?</summary>
            <p>
              Most personalized books just insert your child&apos;s name into a
              generic story. We build the whole story around what your child
              actually loves &mdash; their dog, their grandpa, their soccer
              jersey number &mdash; and write it at the reading level
              you pick. Big text, simple words, a hero they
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
            <summary>How long is the book, and what are the last pages?</summary>
            <p>
              Every book is 32 pages: a title page, a dedication, 28 story pages, a list of words
              from the story, and a page with five stars. Your child colors a star each time they
              read the book, then tells someone what happened.
            </p>
          </details>
          <details>
            <summary>Do I have to send a photo?</summary>
            <p>
              No. You can describe your child instead: hair, eyes, skin tone, glasses, favorite
              outfit. We&apos;ll draw from your words. If you do add a photo, we fill those in for
              you, and you can change anything. A parent or guardian signs a short photo agreement first.
            </p>
          </details>
          <details>
            <summary>What is the grown-up line?</summary>
            <p>
              An extra you can add when you order, for ${READ_ALONG.priceCents / 100}. Each page gets a
              second, smaller line for a grown-up to read aloud, with richer words and more of the
              story. Your child still reads their own simple line.
            </p>
          </details>
          </div>
        </details>
      </section>
    </div>
  );
}
