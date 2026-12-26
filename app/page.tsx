import Link from "next/link";
import Image from "next/image";
import { CLUB_OPEN, FOR_SALE, PRODUCTS, SHIPPING_NOTE, productById } from "@/lib/products";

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

// Four finished sample books, one per reading level, made with invented children.
const LEVELS = [
  { n: 1, name: "Tiny Reader", book: "pip", title: "Pip and the Hat", page: "07", line: "Pip is big.", about: "One to four words on a page. Big text and lots of repetition." },
  { n: 2, name: "Beginner Reader", book: "bo", title: "Bo and the Sand Hill", page: "05", line: "Up with the sand!", about: "Three to six words on a page. Short action words they can sound out." },
  { n: 3, name: "Growing Reader", book: "maya", title: "Maya Skates Back", page: "17", line: "Maya gave the puck a soft tap.", about: "Four to ten words on a page, with a little talking." },
  { n: 4, name: "Confident Reader", book: "june", title: "June and the Silver Flash", page: "27", line: "June used it to make a batch of tiny pancakes.", about: "Six to twelve words on a page, and a richer story." },
];

const INSIDE = [
  { src: "maya-front-c", pages: "Outside", title: "The cover", text: "Your child on the front, with their name in the title and their reading level." },
  { src: "maya-01-w", pages: "Page 1", title: "Their title page", text: "The book's title, and a line that says who it was made for." },
  { src: "maya-02-w", pages: "Page 2", title: "A dedication", text: "Your gift message can go here. Below it is one thing to look for before you start." },
  { src: "maya-12-w", pages: "Pages 3 to 28", title: "The story", text: "26 painted pictures on clean white pages, with large, clear words underneath." },
  { src: "maya-29-w", pages: "Page 29", title: "Sound it out", text: "Words from the story that share a sound, with a short tip for you." },
  { src: "maya-30-w", pages: "Page 30", title: "Words by heart", text: "The few words with a tricky spelling, and which part is tricky." },
  { src: "maya-31-w", pages: "Page 31", title: "Read it again", text: "Two short lines from the story to read again and get smoother." },
  { src: "maya-32-w", pages: "Page 32", title: "Talk it over", text: "Questions to talk about together, once the reading is done." },
];

const PAGE_SIZE = { width: 760, height: 1175 };

export default function Home() {
  const sub = PRODUCTS.find((p) => p.cadence === "quarterly")!;
  const hardSet = productById("hardcover_set")!;
  const featuredOneTime = [
    productById("paperback_single")!,
    productById("paperback_set")!,
    productById("hardcover_single")!,
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">Personalized books, built on the science of reading</p>
          <h1>A book that stars your child &mdash; and teaches them to read.</h1>
          <p className="subhead">
            Most personalized books just put your child&apos;s name in the story.
            Ours does that too &mdash; their name, their look, the things they love
            &mdash; and it&apos;s built to actually teach reading, with every word
            chosen for their level.
          </p>
          <div className="cta-row">
            <Link className="button primary" href="/order">
              Create my book
            </Link>
            <a className="button secondary" href="#how">
              See how it works
            </a>
          </div>
          <ul className="hero-trust" aria-label="What you get">
            <li><span aria-hidden="true">&#128214;</span> 32 full-color pages</li>
            <li><span aria-hidden="true">&#128230;</span> Free US shipping</li>
            <li><span aria-hidden="true">&#8617;</span> Love-it guarantee</li>
          </ul>
        </div>

        <div className="hero-books-wrap">
          <div className="hero-books" aria-label="Sample personalized book covers">
            <Image
              className="hero-book hero-book-1"
              src="/samples/pip-front-c.webp"
              width={800}
              height={1236}
              alt="Sample book cover: Pip and the Hat (Reading Level 1)"
              priority
            />
            <Image
              className="hero-book hero-book-2"
              src="/samples/maya-front-c.webp"
              width={800}
              height={1236}
              alt="Sample book cover: Maya Skates Back (Reading Level 3)"
              priority
            />
            <Image
              className="hero-book hero-book-3"
              src="/samples/bo-front-c.webp"
              width={800}
              height={1236}
              alt="Sample book cover: Bo and the Sand Hill (Reading Level 2)"
              priority
            />
          </div>
          <p className="books-caption">
            Big text. Simple words. Their favorite thing.
          </p>
        </div>
      </section>

      <ul className="cred-row" aria-label="What makes us different">
        <li><span aria-hidden="true">&#10022;</span> Family-run in Minnesota</li>
        <li><span aria-hidden="true">&#10022;</span> Original stories &amp; art</li>
        <li><span aria-hidden="true">&#10022;</span> Built for confidence first</li>
        <li><span aria-hidden="true">&#10022;</span> Privacy-first with kids&apos; details</li>
      </ul>

      <section className="promise">
        <p className="eyebrow">More than a name on the cover</p>
        <h2>About them. For them. At their reading level.</h2>
        <p>
          Most personalized books just swap in your child&apos;s name. We build
          the whole story around what they love &mdash; their best friend,
          their dog, their soccer jersey number, the things only they care
          about &mdash; and write it at the level they&apos;re ready for.
        </p>
      </section>

      <section className="section origin-teaser muted">
        <div className="origin-teaser-card">
          <p className="eyebrow">Why we made this</p>
          <p className="teaser-body">
            We built this because our son needed a book he actually wanted to
            read. We turned it into a business so other kids could feel the
            same way about a story.
          </p>
          <Link className="button secondary" href="/about">
            Read our story &rarr;
          </Link>
        </div>
      </section>


      <section id="how" className="section">
        <div className="section-heading">
          <p className="eyebrow">How it works</p>
          <h2>Three simple steps</h2>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <div className="step-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
                <path d="M6 26 L6 6 L20 6 L26 12 L26 26 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                <path d="M20 6 L20 12 L26 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                <line x1="11" y1="17" x2="21" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                <line x1="11" y1="21" x2="21" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <h3>Tell us about your reader</h3>
            <p>
              Add a photo and we fill in how they look. You check it, then tell us
              their age and what they love.
            </p>
          </article>
          <article className="step-card">
            <div className="step-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 4 L18 12 L26 14 L18 16 L16 24 L14 16 L6 14 L14 12 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                <circle cx="24" cy="6" r="1.5" fill="currentColor"/>
                <circle cx="6" cy="22" r="1.5" fill="currentColor"/>
                <circle cx="26" cy="24" r="1" fill="currentColor"/>
              </svg>
            </div>
            <h3>We write a story they&apos;ll love</h3>
            <p>
              26 story pages at their reading level. We check every page
              before it prints.
            </p>
          </article>
          <article className="step-card">
            <div className="step-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 8 L16 6 L28 8 L28 26 L16 24 L4 26 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                <line x1="16" y1="6" x2="16" y2="24" stroke="currentColor" strokeWidth="2"/>
              </svg>
            </div>
            <h3>They read a book made for them</h3>
            <p>
              Four practice pages at the back help the words stick.
            </p>
          </article>
        </div>
      </section>

      <section id="inside" className="section peek-inside">
        <div className="section-heading">
          <p className="eyebrow">What&apos;s inside</p>
          <h2>32 pages, from hello to &ldquo;read it again.&rdquo;</h2>
          <p>
            This is a finished sample book, <em>Maya Skates Back</em>, at Level 3. Yours
            is laid out the same way, with your child in it.
          </p>
        </div>
        <ol className="inside-grid">
          {INSIDE.map((p) => (
            <li key={p.src} className="inside-item">
              <Image className="inside-page" src={`/samples/${p.src}.webp`} {...PAGE_SIZE} sizes="(max-width: 800px) 62vw, 270px" alt={`Sample page: ${p.title}`} />
              <p className="inside-num">{p.pages}</p>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </li>
          ))}
        </ol>
        <div style={{ textAlign: "center", marginTop: 32 }}>
          <Link className="button primary" href="/order">
            Create my book
          </Link>
          <p className="cta-microcopy">
            Takes a few minutes &middot; Every page checked before it prints &middot; Love-it guarantee
          </p>
        </div>
      </section>

      <section id="formats" className="section muted">
        <div className="section-heading">
          <p className="eyebrow">Book options</p>
          <h2>Choose the format that works for your family</h2>
          <p className="shipping-banner">
            <span aria-hidden="true">&#10004;</span> Free US shipping on every paperback &amp; hardcover order
          </p>
        </div>
        <div className="pricing-grid-3">
          {featuredOneTime.map((p) => (
            <article
              key={p.id}
              className={`price-card${p.popular ? " popular" : ""}${p.bestValue ? " best-value" : ""}`}
            >
              {p.popular && <p className="badge">Most popular</p>}
              {p.bestValue && <p className="badge badge-gold">Best value</p>}
              <h3>{p.name}</h3>
              <p className="price">{p.priceLabel}</p>
              {p.perBookLabel && <p className="per-book">{p.perBookLabel}</p>}
              {p.gift && <p className="gift-line"><span aria-hidden="true">&#127873;</span> {p.gift}</p>}
              <p>{p.blurb}</p>
              {p.includes && (
                <ul className="includes-list">
                  {p.includes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <Link className={`button ${p.bestValue ? "primary" : "secondary"} card-cta`} href="/order">
                Create my book
              </Link>
            </article>
          ))}
        </div>
        <p className="single-link">
          Looking for a gift?{" "}
          <Link href="/order">
            <strong>Hardcover Set of 3 &mdash; {hardSet.priceLabel}</strong>
          </Link>
        </p>
        <div style={{ textAlign: "center", marginTop: 28 }}>
          <Link className="button primary" href="/order">
            Create my book
          </Link>
        </div>
      </section>

      {CLUB_OPEN && (
      <section id="subscription" className="section">
        <div className="subscription-card">
          <div>
            <p className="eyebrow">Quarterly Reading Club</p>
            <h2>Three new books every season &mdash; always at your child&apos;s level.</h2>
            <p style={{ color: "var(--ink)", fontWeight: 600 }}>
              Each season brings a new set with fresh topics for whatever your child
              is into now. After every book you can tell us in one tap whether the
              level felt too easy, just right or too hard, and we use that for the
              next set.
            </p>
            <ul>
              <li>3 personalized paperbacks each season &mdash; 12 books a year</li>
              <li>Tell us how the last level felt, and we adjust the next one</li>
              <li>Fresh topics each season &mdash; new favorite things, new adventures</li>
              <li>Free shipping in the US &middot; cancel any time</li>
            </ul>
          </div>
          <div className="price-tag">
            <p className="big-price">{sub.priceLabel}</p>
            <p className="per">first season $89, then billed every season</p>
            <p className="per-book" style={{ marginBottom: 14 }}>{sub.perBookLabel}</p>
            <Link className="button primary" href="/order?plan=subscription_quarterly">
              Start the reading club
            </Link>
          </div>
        </div>
      </section>
      )}

      <section className="section reading-levels muted">
        <div className="section-heading">
          <p className="eyebrow">Reading level approach</p>
          <h2>Built for confidence first</h2>
          <p>Pick the level that matches your reader &mdash; or pick easier. Confidence comes before challenge.</p>
          <p style={{ fontSize: "0.95rem" }}>
            Every level is built on a structured, systematic phonics
            scope-and-sequence &mdash; decodable text, not picture-guessing.{" "}
            <Link href="/reading-approach">See how we choose every word &rarr;</Link>
          </p>
        </div>
        <div className="levels-grid">
          {LEVELS.map((l) => (
            <article className="level-card" key={l.n}>
              <Image className="level-page" src={`/samples/${l.book}-${l.page}-w.webp`} {...PAGE_SIZE} sizes="(max-width: 520px) 86vw, (max-width: 900px) 44vw, 270px" alt={`A page from ${l.title}: ${l.line}`} />
              <p className="level-tag">Level {l.n}</p>
              <h3>{l.name}</h3>
              <p className="sample">&ldquo;{l.line}&rdquo;</p>
              <p>{l.about}</p>
              <p className="level-from">From <em>{l.title}</em></p>
            </article>
          ))}
        </div>
        <div style={{ maxWidth: 720, margin: "32px auto 0", textAlign: "center" }}>
          <p className="eyebrow">Optional</p>
          <h3 style={{ margin: "0 0 8px" }}>Parent Read-Along Lines</h3>
          <p style={{ margin: "0 auto", maxWidth: 620 }}>
            Want to build vocabulary while they learn to sound out words? Add an
            optional grown-up read-aloud line to every page &mdash; richer language
            for you to read together, while your child reads their own simple line.
            Add it when you order for $12.{" "}
            <Link href="/reading-approach">How it works &rarr;</Link>
          </p>
        </div>
      </section>

      <section className="section testimonials">
        <div className="section-heading">
          <p className="eyebrow">From a family</p>
          <h2>The moment it clicks</h2>
        </div>
        <div className="quotes-grid">
          <figure className="quote-card">
            <blockquote>
              She loves it. They&apos;re amazing. Thank you!!!
            </blockquote>
            <figcaption>
              <span className="quote-name">A dad in Minnesota</span>
              <span className="quote-detail">on his daughter&apos;s custom book</span>
            </figcaption>
          </figure>
          {/*
            Two more quote cards go here once real family quotes are ready.
            Copy the figure block above and replace the blockquote + names.
            Saved templates (paste back in and fill the brackets):

            <figure className="quote-card">
              <blockquote>[Your second family quote goes here.]</blockquote>
              <figcaption>
                <span className="quote-name">Family name</span>
                <span className="quote-detail">on their child's book</span>
              </figcaption>
            </figure>

            <figure className="quote-card">
              <blockquote>[Your third family quote goes here.]</blockquote>
              <figcaption>
                <span className="quote-name">Family name</span>
                <span className="quote-detail">on their child's book</span>
              </figcaption>
            </figure>
          */}
        </div>
      </section>

      <section className="section guarantee muted">
        <div className="guarantee-card">
          <h3>Not in love with your book? We&apos;ll make it right.</h3>
          <p>
            Every book is custom-made, so if something&apos;s off &mdash; a
            name spelled wrong, a theme that didn&apos;t land, art that
            doesn&apos;t feel right &mdash; just reply to your order email.
            We&apos;ll work with you to make it right: a revision, a reprint,
            or a refund where that&apos;s the fair answer. We want kids excited
            about reading, not stuck with a book that doesn&apos;t feel right.
          </p>
        </div>
      </section>

      <section id="faq" className="section">
        <div className="section-heading">
          <p className="eyebrow">FAQ</p>
          <h2>Common questions</h2>
        </div>
        <div className="faq-list">
          <details>
            <summary>Can I include a favorite sport, pet, or stuffed animal?</summary>
            <p>
              Yes. Favorite activities, pets, stuffed animals, family members,
              colors, and numbers are exactly what make the book exciting.
            </p>
          </details>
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
            <summary>Can I see the pictures before you make the whole book?</summary>
            <p>
              Yes, if you&apos;d like. Check the box when you order and we&apos;ll email you two
              finished pictures first. It adds time, because we wait for your answer before
              making the rest.
            </p>
          </details>
          <details>
            <summary>What happens to my photos?</summary>
            <p>
              We use them only to make your book. We keep them until two weeks after it arrives,
              in case something needs fixing, and then we delete them.
            </p>
          </details>
          {CLUB_OPEN && (
          <details>
            <summary>How does the quarterly reading club work?</summary>
            <p>
              Each season we ship a set of three new personalized paperbacks
              featuring your child. After each book you can tell us how the level felt, and we match the next
              set to that. Your first season is $89 &mdash;
              the same as our one-time set of three &mdash; and every season after
              is $69. You can cancel any time from your receipt email.
            </p>
          </details>
          )}
          <details>
            <summary>What if I don&apos;t know the reading level?</summary>
            <p>
              When in doubt, choose the easier level. Confidence matters most
              for a brand-new reader.
            </p>
          </details>
          <details>
            <summary>What are Parent Read-Along Lines?</summary>
            <p>
              An optional feature you can turn on when you order &mdash; it&apos;s
              off by default. It adds $12 to your order. Each page gets a second line, smaller and in
              italics, for a grown-up to read aloud, with richer words and a fuller
              story. Your child still reads their own simple line at their level.
              It&apos;s a gentle way to support reading comprehension while they
              build their decoding skills. <Link href="/reading-approach">Learn how it works &rarr;</Link>
            </p>
          </details>
          <details>
            <summary>How long until I get my book?</summary>
            <p>
              {SHIPPING_NOTE} Requesting a preview of two illustrations extends
              production time. You get one free round of changes. We&apos;ll email you when a printed book ships.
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
      </section>
    </>
  );
}
