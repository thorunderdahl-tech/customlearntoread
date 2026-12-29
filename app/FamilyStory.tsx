import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/** Our own story, the same words on every page that tells it. */
export default function FamilyStory({ title }: { title: ReactNode }) {
  return (
    <div className="hr-story">
      <Image src="/family.jpg" width={1600} height={1200} sizes="(max-width: 800px) 90vw, 520px" alt="Our family at the hockey rink" />
      <div>
        <h2>{title}</h2>
        <p>The books we brought home were technically right. He still didn&apos;t want them. So we made one about him and the things he loves.</p>
        <p>He read it. Then he read it again. Then he read it to anyone who walked through our door.</p>
        <Link href="/about">Read our story</Link>
      </div>
    </div>
  );
}
