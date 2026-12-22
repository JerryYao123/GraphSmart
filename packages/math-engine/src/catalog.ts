import { C, P, box, circle, curve, fmt, palette, param, rect, seg, type Params, type Preset, type Pt, type Shape, type View } from "@graphsmart/shared";
import { contour } from "./index.ts";

const E = "Elementary", M = "Middle school", H = "Algebra & trig", PC = "Pre-calculus", K = "Calculus", B = "Beyond calculus";
const { PI, sin, cos, sqrt, abs, exp, log } = Math;
const std = box(-10, 10, -10, 10);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

/** A preset for a single y = f(x) curve. */
const fx = (id: string, group: string, name: string, formula: string, about: string, params: Preset["params"],
  f: (x: number, p: Params) => number, view: View = std, stats?: (p: Params) => [string, string][]): Preset => ({
  id, group, name, formula, about, params, view,
  build: (p, _t, v) => ({ shapes: [curve((x) => f(x, p), v.xMin, v.xMax, C.blue, 1200)], stats: stats?.(p) }),
});

function surface(id: string, name: string, formula: string, about: string, f: (x: number, y: number, a: number) => number): Preset {
  return {
    id, group: B, name, formula, about, grid: false, equal: true, rotate: true,
    params: [P("a", "Height", 0.2, 2, 1), P("yaw", "Turn", -180, 180, 35, 1), P("pitch", "Tilt", 5, 90, 28, 1)],
    view: box(-4.6, 4.6, -3.8, 3.8),
    build: (p) => {
      const n = 30, yaw = (p.yaw * PI) / 180, pitch = (p.pitch * PI) / 180;
      const project = (i: number, j: number) => {
        const x = -3 + (6 * i) / n, y = -3 + (6 * j) / n, z = p.a * f(x, y, p.a);
        const rx = x * cos(yaw) - y * sin(yaw), ry = x * sin(yaw) + y * cos(yaw);
        return { at: [rx, ry * sin(pitch) + z * cos(pitch)] as Pt, depth: ry * cos(pitch) - z * sin(pitch), z };
      };
      const faces = range(n).flatMap((i) => range(n).map((j) => {
        const q = [project(i, j), project(i + 1, j), project(i + 1, j + 1), project(i, j + 1)];
        return { q, depth: q.reduce((s, v) => s + v.depth, 0), z: q.reduce((s, v) => s + v.z, 0) / (4 * p.a) };
      })).sort((a, b) => b.depth - a.depth);
      return {
        shapes: faces.map(({ q, z }): Shape => {
          const hue = 260 - Math.max(-1, Math.min(1, z / 1.6)) * 110;
          return { k: "line", pts: [...q.map((v) => v.at), q[0].at], w: 0.6, c: `hsl(${hue} 90% 70%)`, fill: `hsl(${hue} 65% 25%)` };
        }),
      };
    },
  };
}

export const mathPresets: Preset[] = [
  // Elementary
  {
    id: "number-line", group: E, name: "Number line addition", formula: "a + b = c", about: "Jump along the line to add or subtract.",
    params: [P("a", "Start", -10, 10, 3, 1), P("b", "Jump", -10, 10, 5, 1)], view: box(-21, 21, -6, 8), grid: false,
    build: ({ a, b }) => ({
      shapes: [
        seg([-20, 0], [20, 0], C.white),
        ...range(41).flatMap((i): Shape[] => [seg([i - 20, -0.3], [i - 20, 0.3], C.white), { k: "text", at: [i - 20, -1.2], text: i % 5 ? "" : String(i - 20) }]),
        param((s) => [a + b * s, abs(b) * 0.4 * sin(PI * s)], 0, 1, C.amber),
        { k: "dot", at: [a, 0], c: C.blue, r: 7 }, { k: "dot", at: [a + b, 0], c: C.pink, r: 7 },
      ],
      stats: [["Sum", `${a} + ${b < 0 ? `(${b})` : b} = ${a + b}`]],
    }),
  },
  {
    id: "area-model", group: E, name: "Multiplication area", formula: "a × b", about: "A rectangle made of unit squares.",
    params: [P("a", "Columns", 1, 12, 6, 1), P("b", "Rows", 1, 12, 4, 1)], view: box(-1, 13, -1, 13), equal: true, grid: false,
    build: ({ a, b }) => ({
      shapes: range(a).flatMap((i) => range(b).map((j) => rect(i + 0.05, j + 0.05, 0.9, 0.9, palette[j % 6], `${palette[j % 6]}55`))),
      stats: [["Product", `${a} × ${b} = ${a * b}`], ["Perimeter", String(2 * (a + b))]],
    }),
  },
  {
    id: "fractions", group: E, name: "Fraction circles", formula: "n / d", about: "See parts of a whole.",
    params: [P("n", "Numerator", 0, 12, 3, 1), P("d", "Denominator", 1, 12, 8, 1)], view: box(-4, 4, -3, 3), equal: true, grid: false,
    build: ({ n, d }) => {
      const wholes = Math.max(1, Math.ceil(n / d));
      const shown = Math.min(wholes, 12), cols = Math.min(shown, 4), rows = Math.ceil(shown / cols);
      const r = Math.min(3.6 / cols, 2.6 / rows);
      return {
        shapes: range(shown).flatMap((w) => {
          const cx = (w % cols - (cols - 1) / 2) * r * 2.15, cy = ((rows - 1) / 2 - Math.floor(w / cols)) * r * 2.15;
          return range(d).map((i): Shape => ({
            k: "line", c: C.white, fill: w * d + i < n ? `${C.violet}cc` : "#1e293b",
            pts: [[cx, cy], ...range(21).map((s): Pt => {
              const a = PI / 2 - (2 * PI * (i + s / 20)) / d;
              return [cx + r * cos(a), cy + r * sin(a)];
            }), [cx, cy]],
          }));
        }),
        stats: [["Decimal", fmt(n / d)], ["Percent", `${fmt((100 * n) / d)}%`]],
      };
    },
  },
  {
    id: "bar-chart", group: E, name: "Bar chart", formula: "compare amounts", about: "Slide each bar and compare.",
    params: ["Apples", "Bananas", "Grapes", "Mangoes", "Pears"].map((l, i) => P(`v${i}`, l, 0, 20, [8, 14, 5, 17, 11][i], 1)),
    view: box(-0.5, 5.5, -2, 22),
    build: (p) => ({
      shapes: ["Apples", "Bananas", "Grapes", "Mangoes", "Pears"].flatMap((l, i): Shape[] => [
        rect(i + 0.15, 0, 0.7, p[`v${i}`], palette[i], `${palette[i]}88`), { k: "text", at: [i + 0.5, -1.2], text: l },
      ]),
      stats: [["Total", String(range(5).reduce((s, i) => s + p[`v${i}`], 0))], ["Average", fmt(range(5).reduce((s, i) => s + p[`v${i}`], 0) / 5)]],
    }),
  },
  {
    id: "pie-chart", group: E, name: "Pie chart", formula: "share of a total", about: "Each slice is a share of the whole.",
    params: ["Blue", "Pink", "Green", "Amber"].map((l, i) => P(`v${i}`, l, 0, 50, [40, 25, 20, 15][i], 1)),
    view: box(-4, 4, -3, 3), equal: true, grid: false,
    build: (p) => {
      const total = range(4).reduce((s, i) => s + p[`v${i}`], 0) || 1;
      let start = 0;
      return {
        shapes: range(4).map((i): Shape => {
          const from = start, share = p[`v${i}`] / total;
          start += share;
          return { k: "line", c: "#0f172a", fill: palette[i], pts: [[0, 0], ...range(61).map((s): Pt => {
            const a = PI / 2 - 2 * PI * (from + (share * s) / 60);
            return [2.5 * cos(a), 2.5 * sin(a)];
          }), [0, 0]] };
        }),
        stats: ["Blue", "Pink", "Green", "Amber"].map((l, i): [string, string] => [l, `${fmt((100 * p[`v${i}`]) / total, 3)}%`]),
      };
    },
  },

  // Middle school
  fx("proportional", M, "Proportional relationship", "y = kx", "A straight line through the origin.", [P("k", "Constant k", -5, 5, 2)], (x, p) => p.k * x),
  fx("linear", M, "Linear function", "y = mx + b", "Slope m sets steepness and b moves the line up or down.",
    [P("m", "Slope m", -5, 5, 1.5), P("b", "Intercept b", -8, 8, 2)], (x, p) => p.m * x + p.b, std,
    (p) => [["y-intercept", fmt(p.b)], ["x-intercept", p.m ? fmt(-p.b / p.m) : "none"]]),
  {
    id: "system", group: M, name: "System of two lines", formula: "y = m₁x + b₁,  y = m₂x + b₂", about: "The solution is where the lines cross.",
    params: [P("m", "Slope 1", -5, 5, 1), P("b", "Intercept 1", -8, 8, 1), P("n", "Slope 2", -5, 5, -0.5), P("c", "Intercept 2", -8, 8, 4)], view: std,
    build: ({ m, b, n, c }, _t, v) => {
      const x = (c - b) / (m - n);
      return {
        shapes: [curve((x) => m * x + b, v.xMin, v.xMax), curve((x) => n * x + c, v.xMin, v.xMax, C.pink),
          ...(m !== n ? [{ k: "dot" as const, at: [x, m * x + b] as Pt, c: C.amber, r: 7 }] : [])],
        stats: [["Solution", m !== n ? `(${fmt(x)}, ${fmt(m * x + b)})` : b === c ? "every point on the line" : "none"]],
      };
    },
  },
  {
    id: "pythagoras", group: M, name: "Pythagorean theorem", formula: "a² + b² = c²", about: "The two small squares add up to the big one.",
    params: [P("a", "Side a", 1, 8, 3), P("b", "Side b", 1, 8, 4)], view: (p) => box(-p.a - 1, p.a + p.b + 1, -p.b - 1, p.a + p.b + 1), equal: true, grid: false,
    build: ({ a, b }) => ({
      shapes: [
        rect(0, -b, b, b, C.blue, `${C.blue}44`), rect(-a, 0, a, a, C.pink, `${C.pink}44`),
        { k: "line", c: C.amber, fill: `${C.amber}44`, pts: [[b, 0], [0, a], [a, a + b], [a + b, b], [b, 0]] },
        { k: "line", c: C.white, pts: [[0, 0], [b, 0], [0, a], [0, 0]] },
        { k: "text", at: [b / 2, -b / 2], text: "b²", size: 20 }, { k: "text", at: [-a / 2, a / 2], text: "a²", size: 20 },
        { k: "text", at: [(a + b) / 2, (a + b) / 2], text: "c²", size: 20 },
      ],
      stats: [["c", fmt(Math.hypot(a, b))], ["Area", `${fmt(a * a)} + ${fmt(b * b)} = ${fmt(a * a + b * b)}`]],
    }),
  },

  // Algebra & trig
  fx("quadratic", H, "Quadratic", "y = ax² + bx + c", "A parabola. Its roots are where it crosses the x-axis.",
    [P("a", "a", -4, 4, 1), P("b", "b", -8, 8, -2), P("c", "c", -10, 10, -3)], (x, p) => p.a * x * x + p.b * x + p.c, std,
    ({ a, b, c }) => {
      const d = b * b - 4 * a * c;
      return a ? [["Vertex", `(${fmt(-b / (2 * a))}, ${fmt(c - (b * b) / (4 * a))})`], ["Discriminant", fmt(d)],
        ["Roots", d < 0 ? "complex" : `${fmt((-b - sqrt(d)) / (2 * a))}, ${fmt((-b + sqrt(d)) / (2 * a))}`]] : [["Note", "a = 0 gives a line"]];
    }),
  fx("cubic", H, "Cubic", "y = ax³ + bx² + cx + d", "Up to two turning points.",
    [P("a", "a", -2, 2, 0.3), P("b", "b", -4, 4, 0), P("c", "c", -8, 8, -3), P("d", "d", -8, 8, 0)], (x, p) => p.a * x ** 3 + p.b * x * x + p.c * x + p.d),
  fx("absolute", H, "Absolute value", "y = a|x − h| + k", "A V shape with its corner at (h, k).",
    [P("a", "a", -4, 4, 1), P("h", "h", -8, 8, 1), P("k", "k", -8, 8, -2)], (x, p) => p.a * abs(x - p.h) + p.k),
  fx("radical", H, "Square root", "y = a√(x − h) + k", "Starts at (h, k) and grows ever more slowly.",
    [P("a", "a", -5, 5, 2), P("h", "h", -8, 8, -4), P("k", "k", -8, 8, -1)], (x, p) => p.a * sqrt(x - p.h) + p.k),
  fx("exponential", H, "Exponential", "y = a·bˣ", "Growth when b > 1, decay when b < 1.",
    [P("a", "a", -5, 5, 1), P("b", "Base b", 0.1, 4, 2)], (x, p) => p.a * p.b ** x),
  fx("logarithm", H, "Logarithm", "y = log_b(x)", "The inverse of the exponential.", [P("b", "Base b", 1.1, 10, 2)], (x, p) => log(x) / log(p.b)),
  fx("rational", H, "Rational function", "y = a/(x − h) + k", "Has asymptotes at x = h and y = k.",
    [P("a", "a", -10, 10, 4), P("h", "h", -8, 8, 1), P("k", "k", -8, 8, 1)], (x, p) => p.a / (x - p.h) + p.k),
  fx("sine", H, "Sine wave", "y = A sin(Bx + C) + D", "Amplitude, frequency, phase and shift.",
    [P("A", "Amplitude", -5, 5, 2), P("B", "Frequency", 0.1, 5, 1), P("C", "Phase", -3.14, 3.14, 0), P("D", "Shift", -5, 5, 0)],
    (x, p) => p.A * sin(p.B * x + p.C) + p.D, box(-10, 10, -6, 6), (p) => [["Period", fmt((2 * PI) / p.B)]]),
  fx("tangent-fn", H, "Tangent", "y = a tan(bx)", "Repeats with vertical asymptotes.", [P("a", "a", -4, 4, 1), P("b", "b", 0.1, 3, 1)], (x, p) => p.a * Math.tan(p.b * x)),
  {
    id: "unit-circle", group: H, name: "Unit circle", formula: "(cos θ, sin θ)", about: "Watch the sine wave unroll from the circle.",
    params: [], view: box(-2.5, 7.5, -2.2, 2.2), equal: true, duration: () => 2 * PI,
    build: (_p, t) => ({
      shapes: [circle(-1.2, 0, 1, C.white), curve((x) => sin(x), 0, t, C.pink), curve((x) => sin(x), t, 2 * PI, C.dim),
        seg([-1.2, 0], [-1.2 + cos(t), sin(t)], C.amber, false, 3), seg([-1.2 + cos(t), 0], [-1.2 + cos(t), sin(t)], C.pink, false, 3),
        seg([-1.2, 0], [-1.2 + cos(t), 0], C.blue, false, 3), seg([-1.2 + cos(t), sin(t)], [t, sin(t)], C.dim, true),
        { k: "dot", at: [-1.2 + cos(t), sin(t)], c: C.amber }, { k: "dot", at: [t, sin(t)], c: C.pink }],
      stats: [["θ", `${fmt((t * 180) / PI, 3)}°`], ["cos θ", cos(t).toFixed(3)], ["sin θ", sin(t).toFixed(3)]],
    }),
  },

  // Pre-calculus
  ...([
    ["circle", "Circle", "(x−h)² + (y−k)² = r²", [P("h", "h", -6, 6, 1), P("k", "k", -6, 6, 1), P("r", "Radius", 0.5, 9, 4)],
      (p: Params, t: number): Pt => [p.h + p.r * cos(t), p.k + p.r * sin(t)]],
    ["ellipse", "Ellipse", "x²/a² + y²/b² = 1", [P("a", "a", 0.5, 9, 7), P("b", "b", 0.5, 9, 4)],
      (p: Params, t: number): Pt => [p.a * cos(t), p.b * sin(t)]],
    ["lissajous", "Lissajous curves", "x = A sin(at + δ), y = A sin(bt)", [P("a", "a", 1, 9, 3, 1), P("b", "b", 1, 9, 4, 1), P("d", "δ", 0, 3.14, 1.57)],
      (p: Params, t: number): Pt => [8 * sin(p.a * t + p.d), 8 * sin(p.b * t)]],
    ["rose", "Polar rose", "r = a cos(kθ)", [P("a", "a", 1, 9, 8), P("k", "Petal number k", 1, 9, 5, 1)],
      (p: Params, t: number): Pt => [p.a * cos(p.k * t) * cos(t), p.a * cos(p.k * t) * sin(t)]],
    ["limacon", "Cardioid & limaçon", "r = a + b cos θ", [P("a", "a", 0, 5, 3), P("b", "b", 0, 5, 3)],
      (p: Params, t: number): Pt => [(p.a + p.b * cos(t)) * cos(t), (p.a + p.b * cos(t)) * sin(t)]],
    ["butterfly", "Butterfly curve", "r = e^sin θ − 2cos 4θ + sin⁵((2θ−π)/24)", [P("s", "Size", 0.5, 3, 2.2)],
      (p: Params, t: number): Pt => {
        const u = t * 12, r = p.s * (exp(sin(u)) - 2 * cos(4 * u) + sin((2 * u - PI) / 24) ** 5);
        return [r * cos(u), r * sin(u)];
      }],
  ] as const).map(([id, name, formula, params, f]): Preset => ({
    id, group: PC, name, formula, about: "A parametric or polar curve. Press play to trace it.", params: [...params], view: std, equal: true,
    duration: () => 6,
    build: (p, t) => ({ shapes: [param((s) => f(p, s), 0, 2 * PI, C.violet, 3000), { k: "dot", at: f(p, (t / 6) * 2 * PI), c: C.amber, r: 7 }] }),
  })),
  fx("hyperbola", PC, "Hyperbola", "x²/a² − y²/b² = 1", "Two branches that approach crossing asymptotes.",
    [P("a", "a", 0.5, 8, 3), P("b", "b", 0.5, 8, 2)], (x, p) => p.b * sqrt((x * x) / (p.a * p.a) - 1)),
  {
    id: "sequences", group: PC, name: "Sequences", formula: "aₙ = a₁ + (n−1)d  vs  a₁·rⁿ⁻¹", about: "Arithmetic (blue) against geometric (pink).",
    params: [P("a", "First term", 1, 5, 2), P("d", "Difference d", -3, 3, 1.5), P("r", "Ratio r", 0.2, 2, 1.3, 0.05)], view: box(-1, 13, -5, 25),
    build: ({ a, d, r }) => ({
      shapes: range(12).flatMap((i): Shape[] => [{ k: "dot", at: [i + 1, a + i * d], c: C.blue }, { k: "dot", at: [i + 1, a * r ** i], c: C.pink }]),
      stats: [["12-term arithmetic sum", fmt(12 * a + 66 * d)], ["12-term geometric sum", fmt(abs(r - 1) < 1e-9 ? 12 * a : (a * (r ** 12 - 1)) / (r - 1))]],
    }),
  },
  {
    id: "normal", group: PC, name: "Normal distribution", formula: "bell curve with mean μ, spread σ", about: "About 68% of values lie within one σ.",
    params: [P("m", "Mean μ", -5, 5, 0), P("s", "Std dev σ", 0.4, 4, 1.5)], view: box(-10, 10, -0.05, 0.5),
    build: ({ m, s }, _t, v) => {
      const f = (x: number) => exp(-((x - m) ** 2) / (2 * s * s)) / (s * sqrt(2 * PI));
      return {
        shapes: [{ k: "line", c: "transparent", fill: `${C.violet}55`, pts: [[m - s, 0], ...range(61).map((i): Pt => [m - s + (s * i) / 30, f(m - s + (s * i) / 30)]), [m + s, 0]] }, curve(f, v.xMin, v.xMax)],
        stats: [["Peak", fmt(f(m))], ["Within ±σ", "68.27%"]],
      };
    },
  },

  // Calculus
  {
    id: "limit", group: K, name: "Limits", formula: "lim sin(x)/x = 1", about: "Slide towards 0. The function is undefined there, yet the limit exists.",
    params: [P("h", "Distance from 0", 0.001, 6, 3, 0.001)], view: box(-10, 10, -0.5, 1.5),
    build: ({ h }, _t, v) => ({
      shapes: [curve((x) => sin(x) / x, v.xMin, v.xMax), { k: "dot", at: [h, sin(h) / h], c: C.amber }, { k: "dot", at: [-h, sin(h) / h], c: C.pink }, circle(0, 1, 0.12, C.white)],
      stats: [["x", `±${fmt(h)}`], ["sin(x)/x", (sin(h) / h).toFixed(7)]],
    }),
  },
  {
    id: "derivative", group: K, name: "Derivative & tangent line", formula: "f′(x) = slope of the tangent", about: "Blue is f, dashed pink is f′. Press play to slide along.",
    params: [], view: box(-7, 7, -5, 5), duration: () => 12,
    build: (_p, t, v) => {
      const f = (x: number) => 2 * sin(x) + x / 3, d = (x: number) => 2 * cos(x) + 1 / 3, a = t - 6;
      return {
        shapes: [curve(f, v.xMin, v.xMax), { ...curve(d, v.xMin, v.xMax, C.pink), dash: true } as Shape,
          seg([a - 2, f(a) - 2 * d(a)], [a + 2, f(a) + 2 * d(a)], C.amber, false, 3), { k: "dot", at: [a, f(a)], c: C.amber, r: 7 }, { k: "dot", at: [a, d(a)], c: C.pink }],
        stats: [["x", fmt(a, 3)], ["f(x)", f(a).toFixed(3)], ["Slope f′(x)", d(a).toFixed(3)]],
      };
    },
  },
  {
    id: "riemann", group: K, name: "Riemann sums", formula: "Σ f(xᵢ)Δx → ∫ f(x) dx", about: "More rectangles give a better estimate of the area.",
    params: [P("n", "Rectangles", 1, 100, 8, 1), P("pos", "Sample point (0 left, 1 right)", 0, 1, 0.5), P("a", "From a", -4, 0, -3), P("b", "To b", 0.5, 6, 4)],
    view: box(-6, 8, -2, 8),
    build: ({ n, pos, a, b }, _t, v) => {
      const f = (x: number) => 0.2 * x * x + sin(x) + 1.5, w = (b - a) / n;
      const sum = range(n).reduce((s, i) => s + f(a + (i + pos) * w) * w, 0);
      const exact = (b ** 3 - a ** 3) / 15 - cos(b) + cos(a) + 1.5 * (b - a);
      return {
        shapes: [...range(n).map((i) => rect(a + i * w, 0, w, f(a + (i + pos) * w), C.violet, `${C.violet}44`)), curve(f, v.xMin, v.xMax)],
        stats: [["Estimate", fmt(sum, 6)], ["Exact integral", fmt(exact, 6)], ["Error", fmt(abs(sum - exact), 3)]],
      };
    },
  },
  {
    id: "taylor", group: K, name: "Taylor series", formula: "sin x ≈ x − x³/3! + x⁵/5! − …", about: "Each extra term hugs the curve for longer.",
    params: [P("n", "Terms", 1, 10, 3, 1)], view: box(-12, 12, -4, 4),
    build: ({ n }, _t, v) => ({
      shapes: [curve(sin, v.xMin, v.xMax, C.dim), curve((x) => range(n).reduce((s, k) => s + ((-1) ** k * x ** (2 * k + 1)) / fact(2 * k + 1), 0), v.xMin, v.xMax, C.amber)],
      stats: [["Degree", String(2 * n - 1)]],
    }),
  },
  {
    id: "slope-field", group: K, name: "Slope field", formula: "dy/dx = x − y", about: "Follow the little lines. Change the starting point to see other solutions.",
    params: [P("x0", "Start x", -5, 5, -2), P("y0", "Start y", -5, 5, 2)], view: box(-6, 6, -6, 6), equal: true,
    build: ({ x0, y0 }, _t, v) => {
      const C0 = (y0 - x0 + 1) * exp(x0);
      const segs: [number, number, number, number][] = [];
      for (let x = Math.ceil(v.xMin * 2) / 2; x <= v.xMax; x += 0.5)
        for (let y = Math.ceil(v.yMin * 2) / 2; y <= v.yMax; y += 0.5) {
          const m = x - y, k = 0.17 / Math.hypot(1, m);
          segs.push([x - k, y - m * k, x + k, y + m * k]);
        }
      return { shapes: [{ k: "segs", segs, c: C.dim }, curve((x) => x - 1 + C0 * exp(-x), v.xMin, v.xMax, C.amber), { k: "dot", at: [x0, y0], c: C.pink, r: 7 }] };
    },
  },

  // Beyond calculus
  {
    id: "fourier", group: B, name: "Fourier series", formula: "square wave = Σ 4 sin((2k−1)x) / ((2k−1)π)", about: "Sine waves adding up to a square wave.",
    params: [P("n", "Harmonics", 1, 60, 5, 1)], view: box(-7, 7, -2, 2),
    build: ({ n }, _t, v) => ({
      shapes: [curve((x) => Math.sign(sin(x)), v.xMin, v.xMax, C.dim, 2000), curve((x) => range(n).reduce((s, k) => s + (4 * sin((2 * k + 1) * x)) / ((2 * k + 1) * PI), 0), v.xMin, v.xMax, C.blue, 2000)],
    }),
  },
  {
    id: "vector-field", group: B, name: "Vector field", formula: "F = (−y + a·x, x + a·y)", about: "Spiral in, spiral out, or circle forever.",
    params: [P("a", "Outward pull a", -1, 1, -0.2, 0.05)], view: box(-6, 6, -6, 6), equal: true,
    build: ({ a }) => ({
      shapes: range(13).flatMap((i) => range(13).map((j): Shape => {
        const x = i - 6, y = j - 6, u = -y + a * x, w = x + a * y, m = Math.hypot(u, w) || 1;
        return { k: "arrow", from: [x, y], to: [x + (0.7 * u) / m, y + (0.7 * w) / m], c: `hsl(${210 + m * 15} 90% 65%)` };
      })),
      stats: [["Divergence", fmt(2 * a)], ["Curl", "2"]],
    }),
  },
  {
    id: "lorenz", group: B, name: "Lorenz attractor", formula: "chaos in three equations", about: "The butterfly effect. Press play.",
    params: [P("r", "ρ", 0.5, 45, 28, 0.5)], view: box(-28, 28, -2, 55), duration: () => 20,
    build: ({ r }, t) => {
      let x = 1, y = 1, z = 1;
      const pts: Pt[] = range(Math.floor(t * 300) + 2).map(() => {
        const h = 0.006, dx = 10 * (y - x), dy = x * (r - z) - y, dz = x * y - (8 / 3) * z;
        x += h * dx; y += h * dy; z += h * dz;
        return [x, z];
      });
      return { shapes: [{ k: "line", pts, c: C.violet, w: 1 }, { k: "dot", at: pts[pts.length - 1], c: C.amber }] };
    },
  },
  {
    id: "logistic", group: B, name: "Logistic bifurcation", formula: "xₙ₊₁ = r·xₙ(1 − xₙ)", about: "Order splitting into chaos. Zoom in to find copies of itself.",
    params: [], view: box(2.5, 4, -0.05, 1.05),
    build: (_p, _t, v) => ({
      shapes: range(700).flatMap((i): Shape[] => {
        const r = v.xMin + ((v.xMax - v.xMin) * i) / 700;
        if (r < 0 || r > 4) return [];
        let x = 0.5;
        for (let k = 0; k < 250; k++) x = r * x * (1 - x);
        const segs = range(90).map((): [number, number, number, number] => { x = r * x * (1 - x); return [r, x, r, x + (v.yMax - v.yMin) / 600]; });
        return [{ k: "segs", segs, c: C.blue }];
      }),
    }),
  },
  {
    id: "roots-unity", group: B, name: "Complex roots of unity", formula: "zⁿ = 1", about: "The solutions form a regular polygon in the complex plane.",
    params: [P("n", "n", 2, 24, 7, 1)], view: box(-1.6, 1.6, -1.6, 1.6), equal: true,
    build: ({ n }) => {
      const pts = range(n + 1).map((k): Pt => [cos((2 * PI * k) / n), sin((2 * PI * k) / n)]);
      return { shapes: [circle(0, 0, 1, C.dim), { k: "line", pts, c: C.violet, fill: `${C.violet}33` }, ...pts.map((at): Shape => ({ k: "dot", at, c: C.amber }))] };
    },
  },
  {
    id: "level-curves", group: B, name: "Level curves", formula: "sin(x)·cos(y) = c", about: "A contour map of a function of two variables.",
    params: [P("s", "Stretch", 0.3, 2, 1)], view: box(-7, 7, -7, 7), equal: true,
    build: ({ s }, _t, v) => ({
      shapes: [-0.8, -0.5, -0.2, 0.2, 0.5, 0.8].map((level, i): Shape => ({ k: "segs", segs: contour((x, y) => sin(x * s) * cos(y * s), v, 110, level), c: palette[i] })),
    }),
  },
  surface("ripple", "3D: ripple", "z = cos(2r)·e^(−r/3)", "Drag to rotate.", (x, y) => 1.5 * cos(2 * Math.hypot(x, y)) * exp(-Math.hypot(x, y) / 3)),
  surface("saddle", "3D: saddle", "z = (x² − y²)/6", "A saddle point: up one way, down the other. Drag to rotate.", (x, y) => (x * x - y * y) / 6),
  surface("egg-carton", "3D: egg carton", "z = sin(2x)·cos(2y)", "Peaks and valleys. Drag to rotate.", (x, y) => sin(2 * x) * cos(2 * y) * 0.7),
];
