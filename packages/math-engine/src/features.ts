import type { Pt, View } from "@graphsmart/shared";
import type { Fn, relation } from "./index.ts";

/** `of` lists which of the given curves the point belongs to. */
export interface Feature { at: Pt; label: string; of: number[] }

const steps = 600;
// A curve that crosses this often is too zoomed out for its points to be told apart
const most = 40;

function bisect(f: Fn, a: number, b: number): number {
  let fa = f(a);
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (fm === 0) return m;
    if (fa > 0 === fm > 0) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}

/** Where f crosses zero between a and b. Jumps such as the asymptotes of tan(x) don't count. */
export function crossings(f: Fn, a: number, b: number): number[] {
  const out: number[] = [];
  let x0 = a, y0 = f(a);
  if (y0 === 0) out.push(a);
  for (let i = 1; i <= steps; i++) {
    const x = a + ((b - a) * i) / steps, y = f(x);
    if (y === 0) out.push(x);
    else if (Number.isFinite(y0) && Number.isFinite(y) && y0 !== 0 && y0 > 0 !== y > 0) {
      const root = bisect(f, x0, x);
      if (Math.abs(f(root)) <= 1e-6 * Math.max(Math.abs(y0), Math.abs(y))) out.push(root);
    }
    x0 = x;
    y0 = y;
  }
  return out.length > most ? [] : out;
}

function turns(f: Fn, v: View): Omit<Feature, "of">[] {
  const h = (v.xMax - v.xMin) / steps, out: Omit<Feature, "of">[] = [];
  let before = f(v.xMin - h), here = f(v.xMin);
  for (let i = 1; i <= steps + 1; i++) {
    const x = v.xMin + (i - 1) * h, after = f(x + h);
    const up = here > before && here >= after, down = here < before && here <= after;
    if ((up && Number.isFinite(before + after)) || (down && Number.isFinite(before + after))) {
      let a = x - h, b = x + h;
      for (let j = 0; j < 70; j++) {
        const p = a + (b - a) / 3, q = b - (b - a) / 3;
        if (f(p) < f(q) === up) a = p; else b = q;
      }
      const top = (a + b) / 2, near = h * 1e-4;
      // On either side of a real peak the curve is level with it. At a jump it isn't.
      if (Math.abs(f(top + near) - f(top - near)) < (v.yMax - v.yMin) * 1e-3 && Math.abs(f(top) - f(top + near)) < (v.yMax - v.yMin) * 1e-3)
        out.push({ at: [top, f(top)], label: up ? "Maximum" : "Minimum" });
    }
    before = here;
    here = after;
  }
  return out.length > most ? [] : out;
}

/** The points worth stopping at: intercepts, peaks, valleys and places where two curves meet. */
export function features(items: ReturnType<typeof relation>[], v: View): Feature[] {
  const found: Feature[] = [];
  const add = (label: string, x: number, y: number, ...of: number[]) => {
    const clean = (n: number, span: number) => (Math.abs(n) < span * 1e-7 ? 0 : n);
    const at: Pt = [clean(x, v.xMax - v.xMin), clean(y, v.yMax - v.yMin)];
    if (!Number.isFinite(at[0] + at[1]) || at[1] < v.yMin || at[1] > v.yMax || at[0] < v.xMin || at[0] > v.xMax) return;
    const taken = found.find((p) => Math.abs(p.at[0] - at[0]) < (v.xMax - v.xMin) * 1e-4 && Math.abs(p.at[1] - at[1]) < (v.yMax - v.yMin) * 1e-4);
    if (!taken) return found.push({ at, label, of });
    taken.of.push(...of);
    // The lowest point of a curve can also be where it crosses an axis
    if (!taken.label.toLowerCase().includes(label.toLowerCase())) taken.label += `, ${label.toLowerCase()}`;
  };

  items.forEach((a, i) => {
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (a.kind === "polar" || b.kind === "polar") continue;
      const curve = a.kind === "function" ? a : b.kind === "function" ? b : null, other = curve === a ? b : a;
      if (!curve || curve.kind !== "function") continue;
      const gap: Fn = other.kind === "function" ? (x) => curve.fn(x) - other.fn(x) : (x) => other.edge(x, curve.fn(x));
      for (const x of crossings(gap, v.xMin, v.xMax)) add("Intersection", x, curve.fn(x), i, j);
    }
  });
  items.forEach((item, i) => {
    if (item.kind === "polar") return;
    if (item.kind === "function") {
      const peaks = turns(item.fn, v);
      for (const x of crossings(item.fn, v.xMin, v.xMax)) add("x-intercept", x, 0, i);
      for (const { at } of peaks) if (Math.abs(at[1]) < (v.yMax - v.yMin) * 1e-9) add("x-intercept", at[0], 0, i);
      if (v.xMin <= 0 && v.xMax >= 0) add("y-intercept", 0, item.fn(0), i);
      for (const { at, label } of peaks) add(label, at[0], at[1], i);
    } else {
      for (const x of crossings((x) => item.edge(x, 0), v.xMin, v.xMax)) add("x-intercept", x, 0, i);
      for (const y of crossings((y) => item.edge(0, y), v.yMin, v.yMax)) add("y-intercept", 0, y, i);
    }
  });
  return found;
}
