import { compile, parse } from "mathjs";
import type { View } from "@graphsmart/shared";

export type Fn = (x: number) => number;

/** Turns "y = x^2" or "sin(x)" into a function. Throws if the expression is invalid. */
export function parseEquation(input: string): Fn {
  const body = input.trim().replace(/^(y|f\(x\))\s*=/i, "");
  if (!body.trim()) throw new Error("Enter an equation");
  const code = compile(body);
  const fn: Fn = (x) => {
    const y = code.evaluate({ x });
    return typeof y === "number" ? y : NaN;
  };
  fn(1); // surfaces unknown symbols immediately
  return fn;
}

export function sample(fn: Fn, min: number, max: number, count: number) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = min + ((max - min) * i) / count;
    return { x, y: fn(x) };
  });
}

/** A rounded grid spacing (1, 2 or 5 times a power of ten). */
export function niceStep(span: number, lines = 8): number {
  const raw = span / lines;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit < 1.5 ? 1 : unit < 3.5 ? 2 : unit < 7.5 ? 5 : 10) * power;
}

export type Field = (x: number, y: number) => number;

/** Zero contour of f(x, y), found with marching squares. */
export function contour(f: Field, v: View, n = 140, level = 0): [number, number, number, number][] {
  const dx = (v.xMax - v.xMin) / n, dy = (v.yMax - v.yMin) / n;
  const values = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => f(v.xMin + i * dx, v.yMin + j * dy) - level));
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const hits: [number, number][] = [];
      corners.forEach(([ai, aj], e) => {
        const [bi, bj] = corners[(e + 1) % 4];
        const a = values[ai][aj], b = values[bi][bj];
        if (!Number.isFinite(a) || !Number.isFinite(b) || a > 0 === b > 0) return;
        const s = a / (a - b);
        hits.push([v.xMin + (ai + (bi - ai) * s) * dx, v.yMin + (aj + (bj - aj) * s) * dy]);
      });
      for (let h = 0; h + 1 < hits.length; h += 2) out.push([...hits[h], ...hits[h + 1]]);
    }
  }
  return out;
}

/** The nth root of a number, real wherever one exists: the cube root of -8 is -2. */
export const realRoot = (a: number, n = 2) => (a < 0 ? (n % 2 ? -((-a) ** (1 / n)) : NaN) : a ** (1 / n));

const known = new Set(["x", "y", "r", "theta", "pi", "e", "i"]);
const sliderName = /^([a-z]|alpha|beta|gamma|delta|omega|lambda|mu)(_\w+)?$/i;

/** Letters in an equation that should become sliders, such as a in "y = a*x". */
export function sliderNames(input: string): string[] {
  const names = new Set<string>();
  for (const side of input.split(/<=|>=|<|>|=/)) {
    try {
      parse(side).traverse((node, path, parent) => {
        const symbol = node as { isSymbolNode?: boolean; name?: string };
        const isCall = (parent as { isFunctionNode?: boolean } | null)?.isFunctionNode && path === "fn";
        if (symbol.isSymbolNode && !isCall && sliderName.test(symbol.name!) && !known.has(symbol.name!)) names.add(symbol.name!);
      });
    } catch { /* the plotter reports the error */ }
  }
  return [...names].sort();
}

/** Accepts y = f(x), r = f(theta), any equation in x and y, or an inequality. */
export function relation(input: string, params: Record<string, number> = {}) {
  const text = input.trim().replace(/θ/g, "theta").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/π/g, "pi");
  if (!text) throw new Error("Enter an equation");
  const evaluator = (source: string) => {
    const code = compile(source);
    let works = false;
    return (scope: Record<string, number>) => {
      try {
        const value = code.evaluate({ nthRoot: realRoot, ...params, ...scope });
        works = true;
        return typeof value === "number" ? value : NaN;
      } catch (e) {
        // Once it has worked, a failure only means this point is outside the domain
        if (works) return NaN;
        throw new Error((e as Error).message.replace(/^Undefined (symbol|function) (\w+)$/, "“$2” isn’t something I know"));
      }
    };
  };

  const polar = text.match(/^r\s*=(.*)$/);
  if (polar) {
    const r = evaluator(polar[1]);
    r({ theta: 1 });
    return { kind: "polar" as const, r: (theta: number) => r({ theta }) };
  }

  const parts = text.split(/(<=|>=|<|>|=)/);
  if (parts.length > 3) throw new Error("Use only one = or inequality sign");
  const [left, op, right] = parts.length === 3 ? parts : ["y", "=", text.replace(/^f\(x\)\s*=/, "")];

  if (left.trim() === "y" || left.replace(/\s/g, "") === "f(x)") {
    if (!/\by\b/.test(right)) {
      const f = evaluator(right);
      f({ x: 1 });
      const fn: Fn = (x) => f({ x });
      return op === "=" ? { kind: "function" as const, fn } : { kind: "region" as const, test: (x: number, y: number) => compare(y - fn(x), op), edge: (x: number, y: number) => y - fn(x) };
    }
  }
  const l = evaluator(left), r = evaluator(right);
  const edge: Field = (x, y) => l({ x, y }) - r({ x, y });
  edge(1, 1);
  return op === "=" ? { kind: "implicit" as const, edge } : { kind: "region" as const, test: (x: number, y: number) => compare(edge(x, y), op), edge };
}

/** What a row such as "3a + 1" comes to. Null for anything with x, y or an equals sign, which is drawn instead. */
export function constant(input: string, params: Record<string, number> = {}): number | null {
  if (!input.trim() || /[=<>]|\b(x|y|r|theta)\b/.test(input)) return null;
  const value = compile(input).evaluate({ nthRoot: realRoot, ...params });
  return typeof value === "number" ? value : NaN;
}

/** For equations that come from a link or an AI answer: true only if it is plain maths that can be drawn as it stands. */
export function drawable(input: string): boolean {
  if (input.split(/[<>=≤≥]+/).some((side) => !side.trim())) return false;
  if (input.length > 120 || !/^[\w\s+\-*/^().,=<>≤≥πθ]+$/.test(input) || /import|unit|eval|parse|config|simplify|derivative/i.test(input)) return false;
  try {
    relation(input);
    return !sliderNames(input).length;
  } catch {
    return false;
  }
}

const compare = (d: number, op: string) => (op === "<" ? d < 0 : op === "<=" ? d <= 0 : op === ">" ? d > 0 : d >= 0);
