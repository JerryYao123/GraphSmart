// Platform-neutral description of a picture, so web and mobile can draw the same scenes.
export type Pt = [number, number];
export interface View { xMin: number; xMax: number; yMin: number; yMax: number }

export type Shape =
  | { k: "line"; pts: Pt[]; c?: string; w?: number; dash?: boolean; fill?: string }
  | { k: "dot"; at: Pt; c: string; r?: number }
  | { k: "arrow"; from: Pt; to: Pt; c: string; label?: string }
  | { k: "text"; at: Pt; text: string; c?: string; size?: number }
  | { k: "segs"; segs: [number, number, number, number][]; c: string; w?: number };

export type Params = Record<string, number>;
export interface Param { key: string; label: string; min: number; max: number; value: number; step: number }
export interface Chart { title: string; view: View; shapes: Shape[] }
export interface Scene { shapes: Shape[]; stats?: [string, string][]; charts?: Chart[] }

export interface Preset {
  id: string;
  group: string;
  name: string;
  formula: string;
  about: string;
  params: Param[];
  view: View | ((p: Params) => View);
  /** Keep one unit the same length on both axes */
  equal?: boolean;
  /** Set to false for diagrams that shouldn't show a grid */
  grid?: boolean;
  /** Dragging changes the yaw and pitch parameters */
  rotate?: boolean;
  /** Seconds of animation, if the scene moves */
  duration?: (p: Params) => number;
  build: (p: Params, t: number, view: View) => Scene;
}

export const C = {
  blue: "#38bdf8", pink: "#f472b6", green: "#4ade80", amber: "#fbbf24",
  violet: "#a78bfa", red: "#fb7185", white: "#e2e8f0", dim: "#64748b",
};
export const palette = [C.blue, C.pink, C.green, C.amber, C.violet, C.red];

export const P = (key: string, label: string, min: number, max: number, value: number, step = 0.1): Param =>
  ({ key, label, min, max, value, step });

export const box = (xMin: number, xMax: number, yMin: number, yMax: number): View => ({ xMin, xMax, yMin, yMax });

export const fmt = (n: number, digits = 4) =>
  Number.isFinite(n) ? String(Number(n.toPrecision(digits))) : "—";

export const curve = (f: (x: number) => number, from: number, to: number, c: string = C.blue, n = 600): Shape => ({
  k: "line", c,
  pts: Array.from({ length: n + 1 }, (_, i): Pt => {
    const x = from + ((to - from) * i) / n;
    return [x, f(x)];
  }),
});

export const param = (f: (t: number) => Pt, from: number, to: number, c: string = C.blue, n = 600): Shape => ({
  k: "line", c,
  pts: Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n)),
});

export const circle = (x: number, y: number, r: number, c: string, fill?: string): Shape => ({
  k: "line", c, fill,
  pts: Array.from({ length: 65 }, (_, i): Pt => [x + r * Math.cos((i * Math.PI) / 32), y + r * Math.sin((i * Math.PI) / 32)]),
});

export const rect = (x: number, y: number, w: number, h: number, c: string, fill?: string): Shape =>
  ({ k: "line", c, fill, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]] });

export const seg = (from: Pt, to: Pt, c: string = C.dim, dash = false, w = 1.5): Shape =>
  ({ k: "line", pts: [from, to], c, dash, w });
