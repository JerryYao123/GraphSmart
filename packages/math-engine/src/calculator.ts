import { compile } from "mathjs";
import { realRoot } from "./index.ts";

type One = (x: number) => number;
// Whole and half turns should give exactly 0, not the 1e-16 that floating point leaves behind
const tidy = (n: number) => (Math.abs(n) < 1e-14 ? 0 : n);

function functions(degrees: boolean): Record<string, unknown> {
  const turn = degrees ? 180 : Math.PI;
  const toRadians: One = (x) => (degrees ? ((x % 360) * Math.PI) / 180 : x);
  const fromRadians: One = (x) => (x * turn) / Math.PI;
  const sin: One = (x) => tidy(Math.sin(toRadians(x))), cos: One = (x) => tidy(Math.cos(toRadians(x)));
  const over = (top: number, bottom: number) => (bottom === 0 ? NaN : top / bottom);
  return {
    sin, cos, tan: (x: number) => over(sin(x), cos(x)), sec: (x: number) => over(1, cos(x)), csc: (x: number) => over(1, sin(x)), cot: (x: number) => over(cos(x), sin(x)),
    asin: (x: number) => fromRadians(Math.asin(x)), acos: (x: number) => fromRadians(Math.acos(x)), atan: (x: number) => fromRadians(Math.atan(x)),
    asec: (x: number) => fromRadians(Math.acos(1 / x)), acsc: (x: number) => fromRadians(Math.asin(1 / x)), acot: (x: number) => fromRadians(Math.PI / 2 - Math.atan(x)),
    nthRoot: realRoot,
  };
}

/** Works out a sum such as "sin(30) + 2^3". Throws a readable reason if there is no answer. */
export function calculate(text: string, { degrees = false, ans = 0 }: { degrees?: boolean; ans?: number } = {}): number {
  if (!text.trim()) throw new Error("Type something to work out");
  if (/[=<>]/.test(text)) throw new Error("Leave out the = sign. The plotter draws equations.");
  let value: unknown;
  try {
    value = compile(text).evaluate({ ...functions(degrees), ans });
  } catch (e) {
    const letter = (e as Error).message.match(/^Undefined symbol (\w+)/)?.[1];
    throw new Error(letter ? `${letter} has no value here. The plotter can graph it.` : "That can’t be worked out");
  }
  if (typeof value === "object" && value && "im" in value) throw new Error("Not a real number");
  if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value)) throw new Error("Undefined");
  return value;
}

/** p/q for a number that is one, as long as q stays small enough to be meant. */
function fraction(n: number, largest: number): [number, number] | null {
  let [p0, q0, p1, q1] = [0, 1, 1, 0], rest = n;
  for (let i = 0; i < 20; i++) {
    const whole = Math.floor(rest);
    [p0, q0, p1, q1] = [p1, q1, whole * p1 + p0, whole * q1 + q0];
    if (q1 > largest) return null;
    if (Math.abs(n - p1 / q1) <= 1e-12 * Math.max(1, Math.abs(n))) return [p1, q1];
    rest = 1 / (rest - whole);
  }
  return null;
}

/** The exact form of a decimal, such as \frac{\sqrt{3}}{2} for 0.8660…, or null if it has no simple one. */
export function exactForm(value: number): string | null {
  const n = Math.abs(value), sign = value < 0 ? "-" : "";
  if (!n || n > 1e6 || n < 1e-4 || Number.isInteger(value)) return null;
  const over = (top: string, bottom: number) => (bottom === 1 ? sign + top : `${sign}\\frac{${top}}{${bottom}}`);
  const plain = fraction(n, 1000);
  if (plain) return over(String(plain[0]), plain[1]);
  const pi = fraction(n / Math.PI, 60);
  if (pi && pi[0] < 1000) return over(`${pi[0] === 1 ? "" : pi[0]}\\pi`, pi[1]);
  const square = fraction(n * n, 200);
  if (!square || square[0] > 1e5) return null;
  // √(p/q) = √(pq)/q, with any square factor moved outside the root
  let [outside, inside, bottom] = [1, square[0] * square[1], square[1]];
  for (let f = 2; f * f <= inside; f++) while (inside % (f * f) === 0) { inside /= f * f; outside *= f; }
  for (let f = Math.min(outside, bottom); f > 1; f--) if (outside % f === 0 && bottom % f === 0) { outside /= f; bottom /= f; }
  return over(`${outside === 1 ? "" : outside}\\sqrt{${inside}}`, bottom);
}

/** A result as LaTeX, to 12 figures, with very large and small numbers as powers of ten. */
export function writeNumber(value: number): string {
  const rounded = Number(value.toPrecision(12));
  if (rounded !== 0 && (Math.abs(rounded) >= 1e12 || Math.abs(rounded) < 1e-6)) {
    const [digits, power] = rounded.toExponential().split("e");
    return `${digits}\\times 10^{${Number(power)}}`;
  }
  return String(rounded);
}
