// Sample covers that can carry any child's name. The picture is /public/art/cover-<key>.webp (no title on it);
// app/NameCover.tsx letters the title on top. `who` is the name shown until a parent types one.
// Each cover uses all three inks once: `name` is the ink for the child's name (blue if left out), and the title words take the other two.
export type Ink = "blue" | "red" | "yellow";
export interface CoverArt { key: string; label: string; loves: string; who: string; name?: Ink; title: [string, Ink][]; match: RegExp }

export const COVERS: CoverArt[] = [
  { key: "dinosaurs", label: "Dinosaurs", loves: "Dinosaurs", who: "Liam", title: [["Rides", "red"], ["a Dino", "yellow"]], match: /\bdino|t[- ]?rex|raptor|triceratops/i },
  { key: "trucks", label: "Trucks", loves: "Trucks", who: "Bo", name: "red", title: [["Digs", "blue"], ["In", "yellow"]], match: /truck|digger|construction|excavator|bulldozer/i },
  { key: "princesses", label: "Princesses", loves: "Princesses", who: "Emma", title: [["Hugs", "yellow"], ["a Dragon", "red"]], match: /princess|castle|dragon|fairy tale/i },
  { key: "soccer", label: "Soccer", loves: "Soccer", who: "Noah", name: "red", title: [["Kicks", "blue"], ["It", "yellow"]], match: /soccer/i },
  { key: "space", label: "Space", loves: "Space", who: "Kai", title: [["Blasts", "red"], ["Off", "yellow"]], match: /\bspace\b|rocket|astronaut|planets?\b|\bmoon\b/i },
  { key: "pets", label: "Pets", loves: "Pets", who: "Remy", name: "red", title: [["Finds", "yellow"], ["a Pup", "blue"]], match: /\bpets?\b|\bdogs?\b|pupp(y|ies)|\bcats?\b|kittens?|animals?/i },
  { key: "hockey", label: "Hockey", loves: "Hockey", who: "Charlotte", title: [["Skates", "red"], ["Back", "yellow"]], match: /hockey|skat(e|ing)/i },
  { key: "horses", label: "Horses", loves: "Horses", who: "June", name: "red", title: [["Meets", "blue"], ["Pip", "yellow"]], match: /horse|pony|ponies/i },
  { key: "baseball", label: "Baseball", loves: "Baseball", who: "Olivia", name: "red", title: [["Runs", "blue"], ["Home", "yellow"]], match: /baseball|softball|t-?ball|tee ball/i },
  { key: "basketball", label: "Basketball", loves: "Basketball", who: "Jay", title: [["Jumps", "yellow"], ["High", "red"]], match: /basketball|hoops/i },
  { key: "football", label: "Football", loves: "Football", who: "Eli", title: [["Goes", "red"], ["Long", "yellow"]], match: /football/i },
  { key: "camping", label: "Camping", loves: "Camping", who: "Finn", name: "red", title: [["Camps", "blue"], ["Out", "yellow"]], match: /camp(ing|fire)|\bs'?mores\b/i },
];

export const coverByKey = (key: string) => COVERS.find((c) => c.key === key);

/** The sample cover that fits what a parent typed, using the first thing they named that we have one for. */
export function coverFor(loves: string): CoverArt | undefined {
  for (const part of loves.split(/,|;|\n|\band\b/i)) {
    const hit = COVERS.find((c) => c.match.test(part));
    if (hit) return hit;
  }
  return undefined;
}

/** A first name as it can go on a cover: letters, spaces, hyphens and apostrophes only. */
export const cleanName = (s: string) => s.replace(/[^\p{L}\p{M}' -]/gu, "").replace(/^\s+/, "").slice(0, 14);

// The lettering, measured on a cover 900 wide and 1391 tall. The page and the gift card both use it.
export const COVER_SIZE = { w: 900, h: 1391 };
export const INK: Record<Ink, [fill: string, edge: string]> = { blue: ["#1f62ae", "#184f8f"], red: ["#cf3f32", "#a9332a"], yellow: ["#f6c021", "#b98a08"] };
export const NAME_BOX = { x: 352, width: 572, max: 232 };
export const LINE_BOX = { x: 450, width: 790, max: 134 };
export const nameY = (size: number) => 118 + size * 0.62;
export const lineY = (nameSize: number) => nameSize * 0.3 + 356;
export const fitSize = (widthAt100: number, box: { width: number; max: number }) => Math.min(box.max, widthAt100 ? (box.width / widthAt100) * 100 : box.max);
