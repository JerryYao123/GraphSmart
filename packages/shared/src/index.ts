// Platform-neutral description of a picture, so web and mobile can draw the same scenes.
export type Pt = [number, number];
/** `ratio` is how much taller a unit is drawn across than up, once someone has stretched one axis. */
export interface View { xMin: number; xMax: number; yMin: number; yMax: number; ratio?: number }

export type Shape =
  /** `f` is the function a curve was sampled from, so a cursor on it can read exact values */
  | { k: "line"; pts: Pt[]; c?: string; w?: number; dash?: boolean; fill?: string; f?: (x: number) => number }
  | { k: "dot"; at: Pt; c: string; r?: number }
  | { k: "arrow"; from: Pt; to: Pt; c: string; label?: string }
  | { k: "text"; at: Pt; text: string; c?: string; size?: number }
  /** `trace` marks segments that form a curve a cursor can follow */
  | { k: "segs"; segs: [number, number, number, number][]; c: string; w?: number; trace?: boolean };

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
  blue: "#1f5fd6", pink: "#d6336c", green: "#15935a", amber: "#e08a00",
  violet: "#6b4fd8", red: "#d9402b", ink: "#141414", dim: "#b4b4ae",
};
export const palette = [C.blue, C.pink, C.green, C.amber, C.violet, C.red];

// What each colour used in a figure becomes on a dark background
const night: Record<string, string> = {
  [C.blue]: "#6aa1ff", [C.pink]: "#ff79a8", [C.green]: "#45d191", [C.amber]: "#ffb73d", [C.violet]: "#a994ff", [C.red]: "#ff7d6b",
  [C.ink]: "#ededf0", [C.dim]: "#6d6d76", "#ffffff": "#151518", "#f1f1ec": "#26262b", "#d6d6d0": "#4a4a52",
  "#3f3f3b": "#c9c9cf", "#7a7a7a": "#93939c", "#a3a3a3": "#6d6d76", "#737373": "#9d9da6",
};

/** The dark-mode version of a colour. Keeps any transparency, and turns pale tints into deep ones. */
export function nightColour(colour: string): string {
  const hsl = colour.match(/^hsl\((\S+) (\S+)% (\S+)%\)$/);
  if (hsl) return Number(hsl[3]) > 80 ? `hsl(${hsl[1]} 45% 20%)` : `hsl(${hsl[1]} ${hsl[2]}% 68%)`;
  const solid = colour.slice(0, 7);
  return night[solid] ? night[solid] + colour.slice(7) : colour;
}

export const P = (key: string, label: string, min: number, max: number, value: number, step = 0.1): Param =>
  ({ key, label, min, max, value, step });

export const box = (xMin: number, xMax: number, yMin: number, yMax: number): View => ({ xMin, xMax, yMin, yMax });

export const fmt = (n: number, digits = 4) =>
  Number.isFinite(n) ? String(Number(n.toPrecision(digits))) : "—";

export const curve = (f: (x: number) => number, from: number, to: number, c: string = C.blue, n = 600): Shape => ({
  k: "line", c, f,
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
