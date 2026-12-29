import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FOR_SALE, SHIPPING_NOTE, SHIPS_WITHIN } from "@/lib/products";
import { Levels, Shop, StickyCreate, type Plan } from "../HomeParts";
import LovesHero from "./LovesHero";
import "../home.css";

const title = "They Hate Reading? Make Them the Star of What They Love";
const description = "A real printed book about the one thing your child can't stop talking about, starring them, in words they can read.";

// Only people with the link see this page: it isn't in the menu, the sitemap or search.
export const metadata: Metadata = {
  title, description,
  robots: { index: false, follow: true },
  openGraph: { title, description, type: "website", images: [{ url: "/og-books.png", width: 1200, height: 630 }] },
};

export default function HatesReading() {
  const plans: Record<string, Plan> = Object.fromEntries(
    FOR_SALE.map((p) => [p.id, { id: p.id, price: p.priceLabel, cents: p.priceCents }]),
  );
  return (
    <div className="ap">
      <LovesHero foot={`From ${plans.paperback_single.price}. 32 color pages. Free US shipping. Most arrive in about ${SHIPS_WITHIN}.`} />
      <StickyCreate from={plans.paperback_single.price} />

      <section className="ap-sec">
        <div className="hr-story">
          <Image src="/family.jpg" width={1600} height={1200} sizes="(max-width: 800px) 90vw, 520px" alt="Our family at the hockey rink" />
          <div>
            <h2>Our son didn&apos;t <em className="red">care</em></h2>
            <p>The books we brought home were technically right. He still didn&apos;t want them. So we made one about him and the things he loves.</p>
            <p>He read it. Then he read it again. Then he read it to anyone who walked through our door.</p>
            <Link href="/about">Read our story</Link>
          </div>
        </div>
      </section>

      <section className="ap-sec ap-gray" id="levels">
        <h2>Start with a page they can <em>read</em></h2>
        <Levels />
      </section>

      <section className="ap-sec ap-sky">
        <h2>When it comes in the <em className="red">mail</em></h2>
        <ol className="ap-steps">
          <li><h3>Don&apos;t say a word</h3><p>Just leave it on their pillow.</p></li>
          <li><h3>Say the tricky words first</h3><p>They&apos;re listed on page 2.</p></li>
          <li><h3>Let them read to the dog</h3><p>Dogs don&apos;t correct anybody. Then they color a star in the back.</p></li>
        </ol>
      </section>

      <section className="ap-sec">
        <div className="ap-trust">
          <div>
            <h3>Will it make them love reading?</h3>
            <p>We can&apos;t promise that. We can make a book about their favorite thing, in words that fit what they can read now. It&apos;s a storybook, not a reading program. If reading is really hard for them, talk with their teacher too.</p>
            <Link href="/reading-approach">How we choose every word</Link>
          </div>
          <div>
            <h3>If we make a mistake, we fix it</h3>
            <p>Damaged, misprinted or our mistake? Tell us within 30 days and we replace it free. Each book is personalized, so we can&apos;t take other returns or refunds.</p>
            <Link href="/guarantee">Guarantee and refunds</Link>
          </div>
        </div>
      </section>

      <section className="ap-sec ap-gray hr-shop" id="formats">
        <h2>Pick their <em>book</em></h2>
        <Shop plans={plans} />
        <p className="ap-small ap-ship">{SHIPPING_NOTE}</p>
      </section>

      <section className="ap-sec ap-faq" id="faq">
        <h2>Questions? <em>Answers.</em></h2>
        <div className="faq-list">
          <details>
            <summary>They&apos;re older, but they read easy words. Will it feel like a baby book?</summary>
            <p>You pick the level by what they can read, not by their age. We ask their age too, and we write the story and draw them to fit it.</p>
          </details>
          <details>
            <summary>What if they love a video game or a show?</summary>
            <p>We can&apos;t use characters, games, shows or teams that belong to someone else. Tell us what they like about it, such as building, battles or tiny monsters, and we&apos;ll write a new story about that.</p>
          </details>
          <details>
            <summary>What if they don&apos;t like it?</summary>
            <p>Each book is made for one child, so we can&apos;t take it back for that. If it comes damaged or misprinted, or we made a mistake, tell us within 30 days and we&apos;ll replace it free. See <Link href="/guarantee">guarantee and refunds</Link>.</p>
          </details>
          <details>
            <summary>Do I have to send a photo?</summary>
            <p>No. You can describe your child in words instead. If you do send photos, we use them only to make your book. <Link href="/photo-policy">Read our photo policy</Link>.</p>
          </details>
          <details>
            <summary>Do you use AI?</summary>
            <p>Yes. We use AI tools to help write each story and draw each picture, and we review every book before it prints.</p>
          </details>
        </div>
        <p className="ap-link"><Link href="/#faq">More questions</Link></p>
      </section>
    </div>
  );
}
