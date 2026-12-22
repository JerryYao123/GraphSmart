import { compile } from "mathjs";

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
