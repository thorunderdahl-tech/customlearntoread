// The "a book for a kid who loves ___" pages at /for/<topic>. Ads and posts open these.
// `cover` is a key in lib/covers.ts. `one` is a real Level 1 page, `three` a real Level 3 page; scripts/check-reading-rules.mjs checks both.
export interface Topic {
  slug: string; label: string; loves: string; fan: string; cover: string;
  lead: string; ideas: string[]; one: string; three: string;
  headline?: string; // when "A <label> book starring your child" reads wrong
}

export const TOPICS: Topic[] = [
  { slug: "hockey", label: "Hockey", loves: "Hockey", fan: "hockey fan", cover: "hockey",
    lead: "They already know every player's number. Give them a book where the skater in the story is them.",
    ideas: ["The first time off the wall", "A lost puck and a long bench", "The night Grandpa came to the rink"],
    one: "Sam can spin.", three: "Sam got the puck and went fast." },
  { slug: "football", label: "Football", loves: "Football", fan: "football fan", cover: "football",
    lead: "Game day is already their favorite day. Now they can read about it, with their own name in the story.",
    ideas: ["The first catch in the back yard", "Game day at Grandma's house", "A fumble, and what they did next"],
    one: "Get it, Sam!", three: "Sam ran back and got the ball." },
  { slug: "soccer", label: "Soccer", loves: "Soccer", fan: "soccer fan", cover: "soccer",
    lead: "Saturday mornings, shin guards and orange slices. All of it can be in a book they read by themselves.",
    ideas: ["The first goal, or the one that almost went in", "Learning to pass to a new friend", "A game in the rain"],
    one: "Sam can run.", three: "Sam kicks the ball to Max." },
  { slug: "basketball", label: "Basketball", loves: "Basketball", fan: "basketball fan", cover: "basketball",
    lead: "If they shoot socks into the laundry basket, this is their book.",
    ideas: ["The shot that would not go in", "Playing with the big kids", "One more try before bed"],
    one: "Sam can jump.", three: "The ball hit the rim and fell in." },
  { slug: "baseball", label: "Baseball", loves: "Baseball", fan: "baseball fan", cover: "baseball",
    lead: "Tee ball, sunflower seeds and grass stains. Put your player on the cover and let them read the story.",
    ideas: ["The first hit off the tee", "A lost mitt on game day", "Catch with Dad after dinner"],
    one: "Sam hit it!", three: "Sam hit the ball and ran to first base." },
  { slug: "dinosaurs", label: "Dinosaurs", loves: "Dinosaurs", fan: "dinosaur kid", cover: "dinosaurs",
    lead: "They can say Pachycephalosaurus. Now give them a dinosaur story with words they can read by themselves.",
    ideas: ["An egg in the back yard", "A dinosaur who will not share", "A very big nap"],
    one: "It is big!", three: "The big egg had a crack in it." },
  { slug: "princesses", label: "Princesses", loves: "Princesses", fan: "princess", cover: "princesses",
    lead: "Your princess, in her own story. She solves the problem herself.",
    ideas: ["The crown that went missing", "A dragon with a bad cold", "A castle that needs one more friend"],
    one: "She can fix it.", three: "The crown fell in the wet green grass." },
  { slug: "space", label: "Space", loves: "Space", fan: "space kid", cover: "space",
    lead: "Countdown, moon boots and a rocket in the garage. They're the astronaut.",
    ideas: ["The moon is out of cheese", "A rocket made of boxes", "Home in time for dinner"],
    one: "Up, up, up!", three: "The ship shot up past a star." },
  { slug: "horses", label: "Horses", loves: "Horses", fan: "horse kid", cover: "horses",
    lead: "For the kid who gallops everywhere. Their name, their horse, and words they can read.",
    ideas: ["The horse who would not get up", "A first ride with someone they love", "A gate left open"],
    one: "Trot, trot, trot!", three: "Sam rode up the green hill." },
  { slug: "trucks", label: "Trucks", loves: "Trucks", fan: "truck kid", cover: "trucks",
    lead: "Diggers, dump trucks and a big pile of sand, with your child at the wheel.",
    ideas: ["A truck stuck in the mud", "The biggest hole in the back yard", "Two kids and one digger"],
    one: "Dig, Sam, dig!", three: "The truck got stuck in the sand." },
  { slug: "pets", label: "Pets", loves: "Pets", fan: "pet kid", cover: "pets",
    headline: "A book starring your child and their pet",
    lead: "The dog who steals socks. The cat who sleeps on their head. Put them both in a story your child can read.",
    ideas: ["The day the dog hid a shoe", "A new kitten who will not come out", "Bath time goes wrong"],
    one: "The pup can run.", three: "The pup hid my left sock." },
  { slug: "camping", label: "Camping", loves: "Camping", fan: "camping kid", cover: "camping",
    lead: "Tents, flashlights and one more marshmallow. A story about the trip they talk about all year.",
    ideas: ["A strange sound outside the tent", "The first fish, or the one that got away", "Rain on the roof, and a card game"],
    one: "Sam can camp.", three: "Sam slept in a big green tent." },
];
export const topicBySlug = (s: string) => TOPICS.find((t) => t.slug === s);

/** The place an ad was aimed at, like Minnesota. Only plain letters, so a link can't put anything else on the page. */
export function cleanPlace(v: unknown): string {
  const t = String(Array.isArray(v) ? v[0] : v ?? "").trim();
  return /^[A-Za-z][A-Za-z .'-]{1,23}$/.test(t) ? t : "";
}
