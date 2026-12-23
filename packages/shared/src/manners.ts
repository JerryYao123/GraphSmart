import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";

/** Finds swearing and slurs, including ones disguised with symbols, repeats or gaps. */
// Ordinary words the library would otherwise take offence at
const innocent = new RegExp(["analy", "analem", "analge", "analec", "annal", "analog", "butanal", "assort", "assona", "assyri", "cockpit", "cockscomb", "cocksure", "cumin", "cummerbund", "rappel", "rapeseed", "retardant", "booby trap", "booby prize", "pussycat", "pussyfoot", "vandyke", "van dyke", "feckless", "platanus", "pandanus", "sex cell", "chink in the armo"].join("|"), "g");
let matcher: RegExpMatcher | undefined;

// Slurs missing from the library, in ROT13 so that nobody reading the code has to see them
const more = "fcvp jrgonpx tbbx cnxv ornare pbba enturnq gbjryurnq ubzb yrfob furznyr ovngpu qhzonff"
  .replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)).split(" ");
const missed = new RegExp(`(^|[^a-z])(${more.join("|")})s?(?![a-z])`);
const fine = /\bhomo (sapiens?|erectus|habilis|naledi)\b|\bmaine coons?\b|\bspic and span\b/g;
const swaps: Record<string, string> = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", $: "s" };

export function isRude(text: string): boolean {
  matcher ??= new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
  const plain = text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  // "f u c k" and "f.u-ck"
  const joined = plain.replace(/(^|\s)((?:[^\s]\s+){2,}[^\s])(?=\s|$)/g, (_, before, run) => before + run.replace(/\s/g, "")).replace(/(?<=[a-z0-9@$!])[._*~|/\\-]+(?=[a-z0-9@$!])/g, "");
  const letters = (s: string) => s.replace(/[01345@$]|!(?=[a-z])/g, (c) => swaps[c]);
  return [plain, joined].some((t) => matcher!.hasMatch(t.replace(innocent, " ")) || missed.test(letters(t).replace(fine, " ")))
    || /f+u+c+k|f+a+g{2,}o+t|n+i+g{2,}e+r/.test(letters(plain).replace(/[^a-z]/g, "").replace(/snigger/g, ""));
}

const lookalikes: Record<string, string> = { ɴ: "n", п: "n", η: "n", ո: "n", "🅽": "n", "🅝": "n", ɢ: "g", ɡ: "g", ց: "g", "🅶": "g", "🅖": "g", ʀ: "r", г: "r", я: "r", "🆁": "r", "🅡": "r", а: "a", е: "e", о: "o", і: "i", ı: "i", у: "y", х: "x", с: "c", р: "p", ѕ: "s" };

/** Lowercase, with accents, lookalike letters and digits standing in for letters undone. */
const unmask = (text: string) => Array.from(text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase(), (c) => lookalikes[c] ?? c).join("").split(/\s+/).map((w) => {
  // Digits stand in for letters only among other letters, so "n19" is left alone
  if (w.length > 1 && w.replace(/[^a-z]/g, "").length < 2) return w;
  const read = w.replace(/[01345@$]|!(?=[a-z])/g, (c) => swaps[c]);
  return w.length > 2 ? read.replace(/[69]/g, "g") : read;
}).join(" ");

/** The words in a message, written so that "HEY", "heyyy", "h3y" and "yeh" all come out the same. A burst of one emoji is one word. */
function wordKeys(text: string): string[] {
  return (unmask(text).match(/[\p{L}\p{N}']+|\p{Extended_Pictographic}[^\p{L}\p{N}\s]*/gu) ?? []).flatMap((w) => {
    if (/\p{N}/u.test(w)) return [w];
    const once = w.replace(/(.)\1+/gu, "$1"), glued = /^(.{3,}?)\1{2,}$/u.exec(once); // "spamspamspam"
    const key = Array.from(glued ? glued[1] : once).sort().join("");
    return glued ? [key, key, key] : [key];
  });
}

/** Whether someone's latest messages, oldest first, end in one word over and over: more than twice, and most of what they said. */
export function isSpam(messages: string[]): boolean {
  let words: string[] = [];
  return messages.toReversed().some((m) => {
    words = [...wordKeys(m), ...words];
    const counts = new Map<string, number>();
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    const top = Math.max(0, ...counts.values());
    return top > 2 && top > words.length / 2;
  });
}

/**
 * Spots the n-word and attempts to hint at it: "ngr", "n g r", "n.g", "n*gga", or just two of the letters in order.
 * Only whole words or loose letters count, since "going" and "green" have the same pairs inside. "rn", "gn", "rng" and "grr" mean other things.
 */
export function isNWord(text: string): boolean {
  const plain = unmask(text);
  const words = plain.split(/\s+/).map((w) => w.replace(/[^a-z]/g, "")).filter(Boolean);
  const loose = words.map((w) => (w.length === 1 ? w : " ")).join("");
  return words.some((w) => /^(n+g+r*|n+r+|g+r|n+i*g{2,}[aeiou]*[hrsz]*|n+i+g+[sz]?|n+g+(a+h?|e+r+)[sz]?)$/.test(w))
    || /n+g|g+r|n+r|n+i+g/.test(loose)
    || /n+i+g{2,}e+r/.test(plain.replace(/[^a-z]/g, "").replace(/snigger/g, "")) || /n+i+g{2,}a/.test(words.join(" "));
}

/** What someone says instead. */
export const confessions = [
  "I am very disappointed in my actions.",
  "I would like to apologize to my grandma.",
  "I said a bad word and now I have to sit in the corner.",
  "My mom is going to hear about what I just typed.",
  "I tried to be edgy and it did not work.",
  "Please forgive me. My vocabulary is still under construction.",
  "I am washing my keyboard out with soap.",
  "I have let down my team, my family and my spelling teacher.",
  "I typed something naughty and I deserve no dessert.",
  "I am putting myself in time-out.",
];
