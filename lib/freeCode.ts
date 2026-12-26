/** The friends & family code. No code works until FRIENDS_CODE is set. Spaces, dashes and capitals don't matter. */
const plain = (v: unknown) => String(v || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
export const enteredCode = plain;
export const isFreeCode = (v: unknown): boolean => { const want = plain(process.env.FRIENDS_CODE); return !!want && plain(v) === want; };
