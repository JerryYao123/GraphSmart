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
