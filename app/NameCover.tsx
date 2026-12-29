"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { COVER_SIZE, INK, LINE_BOX, NAME_BOX, fitSize, lineY, nameY, type CoverArt } from "@/lib/covers";

/** A sample cover with any name on it, in the same lettering as the printed books. */
export default function NameCover({ cover, name, priority = false, sizes, level }: { cover: CoverArt; name: string; priority?: boolean; sizes: string; level?: 0 | 1 | 2 | 3 | 4 }) {
  const top = useRef<SVGTextElement>(null);
  const line = useRef<SVGTextElement>(null);
  const shown = name.trim() || cover.who;
  const title = cover.title.map(([word]) => word).join(" ");
  useEffect(() => {
    let on = true;
    const measure = (el: SVGTextElement, box: { width: number; max: number }) => {
      el.setAttribute("font-size", "100");
      const size = fitSize(el.getComputedTextLength(), box);
      el.setAttribute("font-size", String(size));
      return size;
    };
    const fit = () => {
      if (!on || !top.current || !line.current) return;
      const size = measure(top.current, NAME_BOX);
      top.current.setAttribute("y", String(nameY(size)));
      measure(line.current, LINE_BOX);
      line.current.setAttribute("y", String(lineY(size)));
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => { on = false; };
  }, [shown, title]);
  return (
    <span className="name-cover">
      <Image key={cover.key} src={`/art/cover-${cover.key}.webp`} width={COVER_SIZE.w} height={COVER_SIZE.h} priority={priority} sizes={sizes} alt="" />
      <svg viewBox={`0 0 ${COVER_SIZE.w} ${COVER_SIZE.h}`} role="img" aria-label={`Sample cover: ${shown} ${title}`}>
        {/* The picture has its own level badge. On an order, show the level they picked, or none if they are not sure. */}
        {level === 0 && <rect x="680" y="65" width="162" height="162" fill="#fff" />}
        {!!level && <image href={`/art/level-${level}.webp`} x="686" y="71" width="150" height="150" />}
        <text ref={top} x={NAME_BOX.x} y={nameY(NAME_BOX.max)} fontSize={NAME_BOX.max} textAnchor="middle" fill={INK[cover.name ?? "blue"][0]} stroke={INK[cover.name ?? "blue"][1]}>{shown}</text>
        <text ref={line} x={LINE_BOX.x} y={lineY(NAME_BOX.max)} fontSize={LINE_BOX.max} textAnchor="middle">
          {cover.title.map(([word, ink], i) => <tspan key={word} fill={INK[ink][0]} stroke={INK[ink][1]}>{i > 0 && " "}{word}</tspan>)}
        </text>
      </svg>
    </span>
  );
}
