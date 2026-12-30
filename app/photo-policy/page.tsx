import { AGREEMENT, PERSON_AGREEMENT, THINGS_AGREEMENT, CONSENT_VERSION } from "@/lib/photoConsent";

export const metadata = { title: "Photo and Face Data Policy" };

export default function PhotoPolicy() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Photos</p>
      <h1>Photo and Face Data Policy</h1>
      <p className="hint">Last updated December 29, 2026.</p>
      <p>
        Photos are optional. If you add them, a parent or legal guardian signs our
        photo agreement first. This page says what we do with the photos and when
        we delete them.
      </p>

      <h2>Who can send photos</h2>
      <p>
        You must be 18 or older and the parent or legal guardian of the child in
        the photos. Please crop out everyone else. If someone else does show, they
        (or their parent) have to say yes first.
      </p>
      <p>
        <strong>Not the parent?</strong> A grandparent, aunt or friend can order the book,
        but a parent or guardian needs to sign for the photos. That&apos;s true even if
        you took the picture yourself. Please don&apos;t send school or studio portraits
        unless the photographer said yes, because the photographer usually owns them.
      </p>
      <p>
        <strong>Illinois and Washington:</strong> we don&apos;t accept photos of
        anyone who lives in Illinois or Washington, or photos sent from either
        state. We&apos;re happy to make those books from a written description. If
        we learn that a photo came from there, we delete it.
      </p>

      <p>
        <strong>Someone else in the story:</strong> if you add a second or third
        character, you can send up to two photos of each one. You sign a separate
        agreement for each person. It has to be you, a child whose parent or legal
        guardian you are, or an adult who gave you permission to agree for them. For
        anyone else&apos;s child, please describe them, or have their parent sign.
      </p>

      <p>
        <strong>Pets, toys and places:</strong> you can add photos of things your
        child loves too. Those can&apos;t have people in them, and you need to have
        taken them or have permission to use them.
      </p>

      <h2>What we collect</h2>
      <p>
        The photos you add, and a written description of how your child looks,
        such as hair, eyes, skin tone and clothes. The same goes for anyone else you add to the story. The AI services we use look at
        the faces in the photos to describe and draw them, so they may
        create data about a face while they work. We don&apos;t measure faces, and
        we don&apos;t use facial recognition or try to identify anyone.
      </p>

      <h2>Why we collect it</h2>
      <p>
        Only to describe and draw your child, and anyone else you add, for the book you ordered, and to fix
        or reprint that book. We don&apos;t sell or rent photos or face data. We
        don&apos;t use them for ads or marketing, and we don&apos;t use them to
        train AI.
      </p>

      <h2>Who receives it</h2>
      <p>
        The AI services that help us describe and draw your child, and the company
        that stores our files. They may use the photos only to do that work. We
        don&apos;t share photos with anyone else unless the law requires it.
      </p>

      <h2>When we delete it</h2>
      <ul>
        <li><strong>After your book arrives:</strong> we keep photos for two weeks in case something needs fixing. Then we delete our copies, and we finish within 30 days of the day it arrived.</li>
        <li><strong>If you don&apos;t finish your order:</strong> we delete them about 30 days after you sent them.</li>
        <li><strong>If a book is never marked as arrived:</strong> we delete them no later than about 180 days after you ordered.</li>
        <li><strong>If you take a photo off the order form before you order:</strong> we delete it right away.</li>
        <li><strong>If you ask us to:</strong> we delete them within 7 days. If your book isn&apos;t drawn yet, we&apos;ll need a description to finish it.</li>
      </ul>
      <p>
        AI services may keep a copy for up to 30 more days after we delete ours, or
        longer if the law or a safety review requires it. The drawings, the written
        description and the finished book stay with your order so we can reprint it.
        We also keep your signed agreement as a record that you said yes.
      </p>

      <h2>How we protect it</h2>
      <p>
        Photos sent through our order form go into private storage. A link to one
        opens only in the browser that sent it, or for us when we&apos;re signed in.
        Location details are removed when it uploads. If photos are ever exposed,
        we&apos;ll tell you.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask to see your photos, ask us to delete them, or take back your
        permission at any time. Email{" "}
        <a href="mailto:customlearntoread@gmail.com">customlearntoread@gmail.com</a>.
        You can always skip photos and describe your child instead.
      </p>

      <h2>The agreement you sign</h2>
      <p className="hint">Version {CONSENT_VERSION}</p>
      <ol>
        <li>{AGREEMENT.who}</li>
        <li>{AGREEMENT.where}</li>
        <li>{AGREEMENT.use}</li>
        <li>{AGREEMENT.promise}</li>
        <li>{AGREEMENT.keep}</li>
        <li>{AGREEMENT.sign}</li>
      </ol>
      <p>For photos of someone else in the story, you sign this for each person:</p>
      <ol>{Object.values(PERSON_AGREEMENT).map((t) => <li key={t}>{t}</li>)}</ol>
      <p>For photos of a pet, a toy or a place, you sign this instead:</p>
      <ol>{Object.values(THINGS_AGREEMENT).map((t) => <li key={t}>{t}</li>)}</ol>
    </div>
  );
}
