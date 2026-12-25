// Optional: something the family would like the story to help with. The words here are what parents see.
export const LESSONS: { label: string; ask: string }[] = [
  { label: "Making friends", ask: "Recess is hard right now" },
  { label: "Sharing", ask: "There's a new baby at home" },
  { label: "Not getting your way", ask: "Losing at games is hard" },
  { label: "Meeting new people", ask: "First day of swim class" },
  { label: "Getting ready for a change", ask: "New school in January" },
  { label: "Tryouts", ask: "Soccer tryouts this spring" },
  { label: "Trying again", ask: "Learning to ride a bike" },
  { label: "Something else", ask: "Tell us in a few words" },
];

/** What we save on the order: "Tryouts: soccer tryouts this spring". Empty when nothing was picked. */
export function lessonText(lesson?: string, note?: string): string {
  const l = (lesson || "").trim();
  const n = (note || "").trim();
  if (!l) return "";
  if (l === "Something else") return n;
  return n ? `${l}: ${n}` : l;
}
