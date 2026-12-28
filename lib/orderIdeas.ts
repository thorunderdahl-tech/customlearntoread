// "What do they love?" on the order form. One book is about one thing, so a set of three asks for three.

export const IDEAS = ["Soccer", "Hockey", "Football", "Basketball", "Baseball", "Dance", "Gymnastics", "Dogs", "Cats", "Horses", "Dinosaurs", "Sharks", "Trucks", "Space", "Princesses", "Unicorns", "Superheroes", "Fishing"];

/** "Hockey, dogs and Grandma" is three things. */
export function splitLoves(t: string): string[] {
  return t.split(/,|;|\n|\s+(?:and|&)\s+/i).map((x) => x.trim().replace(/[.!]+$/, "")).filter(Boolean);
}

/** A friendly nudge toward one clear thing. It never stops anyone. */
export function topicNudge(t: string): "" | "which-sport" | "which-animal" | "several" {
  const one = t.trim();
  if (/^sports?$/i.test(one)) return "which-sport";
  if (/^(animals?|pets?)$/i.test(one)) return "which-animal";
  return /,|;/.test(one) && splitLoves(one).length > 1 ? "several" : "";
}
