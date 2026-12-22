import { evaluate } from "mathjs";

export const trigFns = ["sin", "cos", "tan", "csc", "sec", "cot"] as const;
export type TrigFn = (typeof trigFns)[number];
export type AngleUnit = "rad" | "deg";
/** An exact value as it should be written. `value` is null when the function is undefined. */
export interface Exact { text: string; value: number | null }
export interface TrigQuestion { fn: TrigFn; degrees: number; unit: AngleUnit; answer: Exact }
export interface TrigOptions { fns: readonly TrigFn[]; unit: AngleUnit | "both"; wide: boolean }

export const unitCircleAngles = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];

// Every size a trig function can take at a multiple of 30° or 45°, in simplest form
const magnitudes: [string, number][] = [
  ["0", 0], ["1/2", 0.5], ["√2/2", Math.SQRT1_2], ["√3/2", Math.sqrt(3) / 2], ["1", 1],
  ["√3", Math.sqrt(3)], ["√3/3", Math.sqrt(3) / 3], ["2", 2], ["√2", Math.SQRT2], ["2√3/3", 2 / Math.sqrt(3)],
];
const tiny = (n: number) => Math.abs(n) < 1e-9;
const notDefined: Exact = { text: "undefined", value: null };

function exact(v: number): Exact {
  const match = magnitudes.find(([, size]) => tiny(Math.abs(v) - size));
  if (!match) throw new Error("Not a unit-circle angle");
  const [text, size] = match;
  return size === 0 ? { text, value: 0 } : { text: (v < 0 ? "−" : "") + text, value: Math.sign(v) * size };
}

/** Exact value of a trig function at a multiple of 30° or 45°. */
export function exactTrig(fn: TrigFn, degrees: number): Exact {
  const angle = (degrees * Math.PI) / 180, s = Math.sin(angle), c = Math.cos(angle);
  switch (fn) {
    case "sin": return exact(s);
    case "cos": return exact(c);
    case "tan": return tiny(c) ? notDefined : exact(s / c);
    case "cot": return tiny(s) ? notDefined : exact(c / s);
    case "sec": return tiny(c) ? notDefined : exact(1 / c);
    case "csc": return tiny(s) ? notDefined : exact(1 / s);
  }
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** 240 becomes "4π/3" or "240°". */
export function angleLabel(degrees: number, unit: AngleUnit): string {
  const sign = degrees < 0 ? "−" : "";
  if (unit === "deg") return `${sign}${Math.abs(degrees)}°`;
  if (degrees === 0) return "0";
  const shared = gcd(degrees, 180), top = Math.abs(degrees) / shared, bottom = 180 / shared;
  return `${sign}${top === 1 ? "" : top}π${bottom === 1 ? "" : `/${bottom}`}`;
}

export function trigQuestion(options: TrigOptions, previous?: TrigQuestion, random: () => number = Math.random): TrigQuestion {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  for (;;) {
    const degrees = pick(unitCircleAngles) + (options.wide ? pick([-360, 0, 0, 360]) : 0);
    const fn = pick(options.fns);
    if (previous && previous.fn === fn && previous.degrees === degrees) continue;
    const unit = options.unit === "both" ? pick(["rad", "deg"] as const) : options.unit;
    return { fn, degrees, unit, answer: exactTrig(fn, degrees) };
  }
}

const symbols = (s: string) => s.toLowerCase().replace(/[−–—]/g, "-").replace(/√|root/g, "sqrt");
const tidy = (s: string) => symbols(s).replace(/[\s()*·]/g, "").replace(/^\+/, "");
const undefinedWords = ["undefined", "undef", "und", "dne", "u"];

/** "unsimplified" means the value is right but isn't written in simplest form, such as 1/√3. */
export function checkTrigAnswer(input: string, expected: Exact): "correct" | "unsimplified" | "wrong" {
  const given = tidy(input);
  if (expected.value === null) return undefinedWords.includes(given) ? "correct" : "wrong";
  const accepted = [tidy(expected.text)];
  if (Math.abs(expected.value) === 0.5) {
    const sign = expected.value < 0 ? "-" : "";
    accepted.push(`${sign}0.5`, `${sign}.5`);
  }
  if (accepted.includes(given)) return "correct";
  try {
    const value = evaluate(symbols(input).replace(/sqrt\s*(\d+(\.\d+)?)/g, "sqrt($1)"));
    if (typeof value === "number" && tiny(value - expected.value)) return "unsimplified";
  } catch { /* not a number we can read, so it is simply wrong */ }
  return "wrong";
}

/** One sentence on where the answer comes from. */
export function trigReason(q: TrigQuestion): string {
  const rule = {
    sin: "sin is the y-coordinate", cos: "cos is the x-coordinate", tan: "tan = sin ÷ cos",
    cot: "cot = cos ÷ sin", sec: "sec = 1 ÷ cos", csc: "csc = 1 ÷ sin",
  }[q.fn];
  return `The point at ${angleLabel(q.degrees, q.unit)} is (${exactTrig("cos", q.degrees).text}, ${exactTrig("sin", q.degrees).text}), and ${rule}.`;
}

/** Finds unit-circle questions such as "cot(4pi/3)" or "sin 30°" in a sentence. */
export function trigMentions(text: string): TrigQuestion[] {
  const pattern = /\b(sin|cos|tan|csc|sec|cot)\s*\(?\s*([-−])?\s*(\d+)?\s*(π|pi)?\s*(?:\/\s*(\d+))?\s*(°|deg)?/gi;
  const found = new Map<string, TrigQuestion>();
  for (const [, name, minus, top, pi, bottom, degree] of text.matchAll(pattern)) {
    let degrees: number;
    if (pi) degrees = (Number(top ?? 1) * 180) / Number(bottom ?? 1);
    else if (degree && top && !bottom) degrees = Number(top);
    else if (top === "0" && !bottom) degrees = 0;
    else continue; // a bare number such as sin(30) would be radians, which is not a unit-circle angle
    if (minus) degrees = -degrees;
    if (!Number.isInteger(degrees) || (degrees % 30 && degrees % 45)) continue;
    const fn = name.toLowerCase() as TrigFn, unit: AngleUnit = pi || !degree ? "rad" : "deg";
    found.set(`${fn} ${degrees} ${unit}`, { fn, degrees, unit, answer: exactTrig(fn, degrees) });
  }
  return [...found.values()];
}

/** The same, written out: "cot(4π/3) = √3/3". */
export const trigFacts = (text: string) => trigMentions(text).map((q) => `${q.fn}(${angleLabel(q.degrees, q.unit)}) = ${q.answer.text}`);
