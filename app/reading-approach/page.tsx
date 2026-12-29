import Image from "next/image";
import Link from "next/link";
import { READ_ALONG } from "@/lib/products";

export const metadata = {
  title: "How we choose every word",
  description: "The four reading levels, how we check each word, and what's on the first and last pages of every book.",
};

// Every line here has to match what the word checker really does (lib/leveling.ts, lib/reading/phonics.ts) and what the book really prints.
const LEVELS = [
  { name: "Level 1", who: "Just starting to read", words: "1 to 4", sounds: "Short vowels, like cat and hop, and blends, like jump" },
  { name: "Level 2", who: "Sounding out short words", words: "3 to 6", sounds: "Adds sh, ch, th and ck, and words with a silent e, like cake" },
  { name: "Level 3", who: "Reading short sentences", words: "4 to 10", sounds: "Adds vowel teams, like rain and boat, and r sounds, like car" },
  { name: "Level 4", who: "Reading with confidence", words: "6 to 12", sounds: "Not limited to certain sounds" },
];

const cell = { textAlign: "left" as const, padding: "10px", borderBottom: "1px solid #eadccb", verticalAlign: "top" as const };

export default function ReadingApproachPage() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Our reading levels</p>
      <h1 className="painted">How we choose every <em>word</em></h1>
      <p>
        You pick the level. We write the story to fit it, then check every word before
        anything is drawn.
      </p>

      <h2>The four levels</h2>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.95rem", marginTop: 8 }}>
          <thead>
            <tr>
              <th style={cell}>Level</th>
              <th style={cell}>Words a page</th>
              <th style={cell}>Letter sounds</th>
            </tr>
          </thead>
          <tbody>
            {LEVELS.map((l) => (
              <tr key={l.name}>
                <td style={cell}><strong>{l.name}</strong><br />{l.who}</td>
                <td style={cell}>{l.words}</td>
                <td style={cell}>{l.sounds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>How we check a word</h2>
      <ul>
        <li><strong>Words to sound out.</strong> At Levels 1, 2 and 3, a word has to use only the letter sounds for that level.</li>
        <li><strong>Common words.</strong> Words like &ldquo;the&rdquo; and &ldquo;said&rdquo; don&apos;t follow the usual sounds, but it&apos;s hard to tell a story without them. Each level has a set list, and we don&apos;t go past it.</li>
        <li><strong>Names and favorite things.</strong> &ldquo;Dinosaur&rdquo; is hard to sound out, but it may be the reason your child opens the book. Page 2 lists words like these, to say together before you start.</li>
      </ul>

      <h2>The last two pages</h2>
      <ul>
        <li><strong>Words I can read.</strong> A list from the story. Each word is in the book at least twice.</li>
        <li><strong>I read it!</strong> Your child colors a star each time they read the book, then tells someone what happened in the story.</li>
      </ul>
      <div className="back-pages">
        {[["words", "Words I can read"], ["stars", "I read it!"]].map(([file, title]) => (
          <Image key={file} src={`/art/maya-${file}-w.webp`} width={760} height={1175} sizes="(max-width: 700px) 44vw, 220px" alt={`Sample page: ${title}`} />
        ))}
      </div>

      <details className="more">
        <summary>Why read it again?</summary>
      <p>
        Reading takes two skills: getting the words off the page, and understanding them.
        The last page has one step for each.
      </p>
      <ul>
        <li>
          <strong>Read it again.</strong> A national panel, set up at the request of Congress, found
          that reading aloud with a helper builds smoother reading. Reading the same book again
          is one way to do it. <a href="https://www.nichd.nih.gov/research/supported/nrp" target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>National Reading Panel</a>
        </li>
        <li>
          <strong>Tell someone what happened.</strong> Telling a story back in your own words is one
          of the ways the U.S. Department of Education&apos;s guide suggests to build understanding
          in kindergarten through third grade.{" "}
          <a href="https://ies.ed.gov/ncee/wwc/PracticeGuide/14" target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>See the guide</a>
        </li>
      </ul>
      <p>
        You&apos;re the helper. Sit with your child, help with the words they miss, and ask
        &ldquo;What happened next?&rdquo;
      </p>
      </details>

      <h2>The grown-up line</h2>
      <p>
        For ${READ_ALONG.priceCents / 100}, you can add a second, smaller line to each page right after you order, for a grown-up to read aloud.
        It has richer words and more of the story. It never changes the words your child reads.
      </p>

      <h2>What we don&apos;t promise</h2>
      <p>
        This is a storybook to practice with, not a reading program. Our books haven&apos;t been
        tested in a study.
      </p>

      <p style={{ marginTop: 28 }}>
        <Link className="button primary" href="/order">
          Create my book
        </Link>
      </p>
    </div>
  );
}
