import { contour, type relation } from "@graphsmart/math-engine";
import { curve, param, type Shape, type View } from "@graphsmart/shared";

/** The shapes that draw one equation within the part of the plane being shown. */
export function draw(item: ReturnType<typeof relation>, v: View, color: string, w = 2.25): Shape[] {
  if (item.kind === "function") return [{ ...curve(item.fn, v.xMin, v.xMax, color, 1500), w } as Shape];
  if (item.kind === "polar") return [{ ...param((t) => { const r = item.r(t); return [r * Math.cos(t), r * Math.sin(t)]; }, 0, 12 * Math.PI, color, 4000), w } as Shape];
  const edge: Shape = { k: "segs", segs: contour(item.edge, v, 180), c: color, w, trace: true };
  if (item.kind === "implicit") return [edge];
  // Shade inequalities with a fine hatch of short horizontal strokes
  const n = 90, dx = (v.xMax - v.xMin) / n, dy = (v.yMax - v.yMin) / n;
  const segs: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = v.xMin + (i + 0.5) * dx, y = v.yMin + (j + 0.5) * dy;
      if (item.test(x, y)) segs.push([x - dx / 2, y, x + dx / 2, y]);
    }
  return [{ k: "segs", segs, c: `${color}30`, w: 3 }, edge];
}
