import Link from "next/link";
import Image from "next/image";
import { DIGITAL_COPY, FOR_SALE, SHIPPING_NOTE } from "@/lib/products";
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

// Finished sample books, one per reading level, made with invented children.
const LEVELS = [
  { n: 1, page: "pip-07", line: "Pip is big.", about: "1 to 4 words a page" },
  { n: 2, page: "bo-05", line: "Up with the sand!", about: "3 to 6 words a page" },
  { n: 3, page: "maya-17", line: "Maya gave the puck a soft tap.", about: "4 to 10 words a page" },
  { n: 4, page: "june-27", line: "June used it to make a batch of tiny pancakes.", about: "6 to 12 words a page" },
];

const INSIDE = [
  { src: "maya-front-c", title: "Their name on the cover" },
  { src: "maya-02-w", title: "Your message to them" },
  { src: "maya-12-w", title: "26 pages of story" },
  { src: "maya-23-w", title: "Big, clear words" },
  { src: "maya-28-w", title: "An ending they'll want again" },
  { src: "maya-29-w", title: "Practice: sound it out" },
  { src: "maya-30-w", title: "Practice: tricky words" },
  { src: "maya-31-w", title: "Practice: read it again" },
  { src: "maya-32-w", title: "Practice: talk it over" },
];

const LINES: Record<string, string> = {
  paperback_single: "One softcover book, made for your child.",
  paperback_set: "Three stories, same hero. $39.67 a book.",
  hardcover_single: "The same book in a hard cover. A good gift.",
  hardcover_set: "Three hardcovers. $53 a book.",
};

const PAGE_SIZE = { width: 760, height: 1175 };

export default function Home() {
  return (
    <div className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />

      <section className="hm-hero" id="top">
        <div className="hm-hero-copy">
          <h1>A book about your child, made for them to read</h1>
          <p>
            Personalized learn-to-read books. Send a photo and tell us what they love.
            We make a 32-page story in words they can sound out, and mail it to you.
          </p>
          <div className="hm-cta">
            <Link className="button hm-gold" href="/order">Create my book</Link>
            <span>From $49<br />Free US shipping</span>
          </div>
        </div>
        <div className="hm-shelf">
          <div className="hm-books">
            {[["pip", "Pip and the Hat, Level 1"], ["maya", "Maya Skates Back, Level 3"], ["bo", "Bo and the Sand Hill, Level 2"]].map(([b, alt]) => (
              <Image key={b} src={`/samples/${b}-front-c.webp`} width={800} height={1236} sizes="(max-width: 900px) 34vw, 240px" alt={`Sample book: ${alt}`} priority />
            ))}
          </div>
          <div className="hm-ledge" aria-hidden="true" />
        </div>
      </section>

      <section id="how" className="hm-sec">
        <h2>From your kid to their own book</h2>
        <ol className="hm-steps">
          <li>
            <div className="hm-visual hm-card" aria-hidden="true">
              <b>Maya</b>
              <span>Loves hockey</span>
              <span>Best friend, Mae</span>
              <span>Reads at Level 3</span>
            </div>
            <div><h3>1. Tell us about your child</h3>
            <p>Add a photo. Tell us what they love: hockey, dinosaurs, Grandma.</p></div>
          </li>
          <li>
            <div className="hm-visual"><Image src="/samples/maya-17-w.webp" {...PAGE_SIZE} sizes="(max-width: 800px) 130px, 340px" alt="A finished page: Maya gave the puck a soft tap." /></div>
            <div><h3>2. We write and draw it</h3>
            <p>A real story, written at their reading level. We check every page.</p></div>
          </li>
          <li>
            <div className="hm-visual hm-cover"><Image src="/samples/maya-front-c.webp" width={800} height={1236} sizes="(max-width: 800px) 130px, 340px" alt="The finished book: Maya Skates Back" /></div>
            <div><h3>3. It comes in the mail</h3>
            <p>A real book with their name on the front. Theirs to keep.</p></div>
          </li>
        </ol>
        <p className="hm-note">Maya is a made-up child from one of our sample books.</p>
      </section>

      <section id="inside" className="hm-sec hm-tint">
        <h2>Peek inside</h2>
        <p className="hm-lead">This is Maya Skates Back, a finished book. 26 pages of story, then four pages of quick practice.</p>
        <ul className="hm-strip" tabIndex={0} aria-label="Sample pages. Scroll sideways to see more.">
          {INSIDE.map((p) => (
            <li key={p.src}>
              <Image src={`/samples/${p.src}.webp`} {...PAGE_SIZE} sizes="260px" alt={`Sample page. ${p.title}`} />
              <p>{p.title}</p>
            </li>
          ))}
        </ul>
        <p className="hm-swipe" aria-hidden="true">Swipe to turn through it &rarr;</p>
      </section>

      <section id="levels" className="hm-sec">
        <h2>Not too hard. Not too easy.</h2>
        <p className="hm-lead">Pick from four reading levels. Not sure? We&apos;ll match their age.</p>
        <ul className="hm-levels">
          {LEVELS.map((l) => (
            <li key={l.n}>
              <Image src={`/samples/${l.page}-w.webp`} {...PAGE_SIZE} sizes="(max-width: 800px) 46vw, 270px" alt="" />
              <h3>Level {l.n}</h3>
              <p className="hm-line">{l.line}</p>
              <p>{l.about}</p>
            </li>
          ))}
        </ul>
        <p className="hm-more"><Link href="/reading-approach">How we choose every word</Link></p>
      </section>

      <section id="formats" className="hm-sec hm-tint">
        <h2>Pick their book</h2>
        <p className="hm-lead">All in full color. All made just for them. Free US shipping.</p>
        <ul className="hm-prices">
          {FOR_SALE.map((p) => (
            <li key={p.id} className={p.bestValue ? "best" : undefined}>
              {p.bestValue && <span className="hm-badge">Best value</span>}
              <h3>{p.name}</h3>
              <p className="hm-price">{p.priceLabel}</p>
              <p className="hm-what">{LINES[p.id] ?? p.blurb}</p>
              <Link className={`button ${p.bestValue ? "hm-gold" : "secondary"}`} href={`/order?plan=${p.id}`} aria-label={`Choose ${p.name}, ${p.priceLabel}`}>Choose</Link>
            </li>
          ))}
        </ul>
        <p className="hm-note">Add a digital copy to any order for ${DIGITAL_COPY.priceCents / 100}. {SHIPPING_NOTE}</p>
      </section>

      <section className="hm-sec hm-trust">
        <div>
          <h2>Made by a Minnesota family</h2>
          <p>Our son needed a book he actually wanted to read, so we made him one. Now we make them for other kids too.</p>
          <p><Link href="/about">Read our story</Link></p>
        </div>
        <figure>
          <blockquote>&ldquo;She loves it. They&apos;re amazing. Thank you!!!&rdquo;</blockquote>
          <figcaption>A dad in Minnesota, on his daughter&apos;s book</figcaption>
        </figure>
        <div>
          <h2>If it&apos;s not right, we fix it</h2>
          <p>A revision, a reprint, or a refund where that&apos;s the fair answer. Just reply to your order email.</p>
          <p><Link href="/guarantee">Our love-it guarantee</Link></p>
        </div>
      </section>

      <section id="faq" className="hm-sec hm-tint">
        <h2>Questions parents ask</h2>
        <div className="faq-list">
          <details>
            <summary>How long until I get my book?</summary>
            <p>
              {SHIPPING_NOTE} Requesting a preview of two illustrations extends
              production time. We&apos;ll email you when a printed book ships.
            </p>
          </details>
          <details>
            <summary>What happens to my photos?</summary>
            <p>
              We use them only to make your book. We keep them until two weeks after it arrives,
              in case something needs fixing, and then we delete them.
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
        <details className="hm-allfaq">
          <summary>More questions</summary>
          <div className="faq-list">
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

      <section className="hm-end">
        <h2>Ready to make them the hero?</h2>
        <Link className="button hm-gold" href="/order">Create my book</Link>
      </section>
    </div>
  );
}
