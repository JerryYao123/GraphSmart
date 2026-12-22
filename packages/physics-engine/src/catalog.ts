import { C, P, box, circle, curve, fmt, param, rect, seg, type Chart, type Params, type Preset, type Pt, type Shape } from "@graphsmart/shared";
import { dragTrajectory, frictionForces, projectile, rk4 } from "./index.ts";

const K = "Motion", F = "Forces & friction", E = "Energy & momentum", O = "Oscillations & waves", L = "Light & electricity", M = "Matter & modern";
const { PI, sin, cos, sqrt, abs, exp, min, max, atan2 } = Math;
const g = 9.81;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const rad = (d: number) => (d * PI) / 180;

/** A time graph that draws itself up to the current moment. */
function graph(title: string, f: (t: number) => number, end: number, now: number, c: string = C.blue): Chart {
  const ys = range(101).map((i) => f((end * i) / 100));
  const lo = min(0, ...ys), hi = max(0, ...ys), pad = (hi - lo || 1) * 0.12;
  return {
    title, view: box(-end * 0.08, end * 1.03, lo - pad, hi + pad),
    shapes: [curve(f, 0, end, C.dim, 200), curve(f, 0, now, c, 200), { k: "dot", at: [now, f(now)], c }],
  };
}
const block = (x: number, y: number, w: number, h: number, c: string = C.blue): Shape => rect(x - w / 2, y, w, h, c, `${c}66`);
const force = (from: Pt, dx: number, dy: number, label: string, c: string): Shape[] =>
  Math.hypot(dx, dy) < 0.05 ? [] : [{ k: "arrow", from, to: [from[0] + dx, from[1] + dy], c, label }];
const spring = (x0: number, x1: number, y: number): Shape => ({
  k: "line", c: C.ink, pts: range(41).map((i): Pt => [x0 + ((x1 - x0) * i) / 40, y + (i % 40 && i % 2 ? (i % 4 === 1 ? 0.25 : -0.25) : 0)]),
});

export const physicsPresets: Preset[] = [
  // Motion
  {
    id: "speed", group: K, name: "Speed: d = v·t", formula: "d = v · t", about: "Constant speed gives a straight distance–time graph.",
    params: [P("v", "Speed (m/s)", 1, 30, 10, 0.5), P("T", "Time (s)", 1, 20, 8, 0.5)], view: box(-2, 22, -3, 5), equal: true, grid: false,
    duration: (p) => p.T,
    build: ({ v, T }, t) => {
      const x = (20 * t) / T;
      return {
        shapes: [seg([-1, 0], [21, 0], C.ink), ...range(11).map((i): Shape => ({ k: "text", at: [i * 2, -1], text: `${fmt((v * T * i) / 10, 3)} m` })),
          block(x, 0.6, 2.8, 1.4), circle(x - 0.85, 0.5, 0.5, C.ink, "#ffffff"), circle(x + 0.85, 0.5, 0.5, C.ink, "#ffffff"), ...force([x + 1.6, 1.3], v / 10, 0, "v", C.amber)],
        stats: [["Time", `${t.toFixed(2)} s`], ["Distance", `${(v * t).toFixed(1)} m`], ["Total", `${fmt(v * T)} m`]],
        charts: [graph("Distance (m) vs time (s)", (s) => v * s, T, t), graph("Speed (m/s) vs time (s)", () => v, T, t, C.pink)],
      };
    },
  },
  {
    id: "acceleration", group: K, name: "Constant acceleration", formula: "x = v₀t + ½at²", about: "The kinematics equations. A negative a means braking or reversing.",
    params: [P("v", "Initial velocity (m/s)", -20, 20, 2, 0.5), P("a", "Acceleration (m/s²)", -10, 10, 3, 0.5), P("T", "Time (s)", 1, 10, 5, 0.5)],
    view: box(-12, 12, -3, 5), equal: true, grid: false, duration: (p) => p.T,
    build: ({ v, a, T }, t) => {
      const x = (s: number) => v * s + (a * s * s) / 2;
      const scale = 10 / max(1, ...range(51).map((i) => abs(x((T * i) / 50))));
      const at = x(t) * scale;
      return {
        shapes: [seg([-11, 0], [11, 0], C.ink), seg([0, -0.5], [0, 0.5], C.amber), { k: "text", at: [0, -1.2], text: "start" },
          block(at, 0.05, 2.2, 1.6), ...force([at, 2.3], (v + a * t) / 8, 0, "v", C.green), ...force([at, 3.4], a / 3, 0, "a", C.pink)],
        stats: [["Position", `${x(t).toFixed(2)} m`], ["Velocity", `${(v + a * t).toFixed(2)} m/s`], ["Time", `${t.toFixed(2)} s`]],
        charts: [graph("Position (m)", x, T, t), graph("Velocity (m/s)", (s) => v + a * s, T, t, C.green)],
      };
    },
  },
  {
    id: "free-fall", group: K, name: "Free fall", formula: "y = h − ½gt²", about: "Without air, mass makes no difference. Compare planets.",
    params: [P("h", "Drop height (m)", 1, 100, 45, 1), P("g", "Gravity (Earth 9.81, Moon 1.62)", 1, 25, 9.81, 0.01)],
    view: (p) => box(-p.h, p.h, -p.h * 0.12, p.h * 1.12), equal: true, duration: (p) => sqrt((2 * p.h) / p.g),
    build: ({ h, g }, t) => {
      const y = max(0, h - (g * t * t) / 2), T = sqrt((2 * h) / g);
      return {
        shapes: [seg([-h, 0], [h, 0], C.ink), circle(0, y + h * 0.025, h * 0.025, C.amber, C.amber), ...force([0, y], 0, -g * t * h * 0.006, "v", C.green)],
        stats: [["Fall time", `${T.toFixed(2)} s`], ["Impact speed", `${(g * T).toFixed(1)} m/s`], ["Height now", `${y.toFixed(1)} m`]],
        charts: [graph("Height (m)", (s) => h - (g * s * s) / 2, T, t), graph("Speed (m/s)", (s) => g * s, T, t, C.green)],
      };
    },
  },
  {
    id: "projectile", group: K, name: "Projectile motion", formula: "x = v cos θ·t,  y = h + v sin θ·t − ½gt²", about: "Horizontal and vertical motion are independent.",
    params: [P("v", "Launch speed (m/s)", 1, 60, 25, 0.5), P("a", "Angle (°)", 0, 90, 45, 1), P("h", "Height (m)", 0, 50, 0, 1)],
    view: (p) => {
      const m = projectile({ speed: p.v, angle: p.a, height: p.h, gravity: g }), s = max(m.range, m.maxHeight, 5);
      return box(-s * 0.05, s * 1.1, -s * 0.08, max(m.maxHeight, 5) * 1.25);
    },
    equal: true, duration: (p) => projectile({ speed: p.v, angle: p.a, height: p.h, gravity: g }).flightTime,
    build: ({ v, a, h }, t) => {
      const m = projectile({ speed: v, angle: a, height: h, gravity: g });
      const at = (s: number): Pt => [m.position(s).x, m.position(s).y];
      const scale = max(m.range, m.maxHeight, 5) / v / 8;
      return {
        shapes: [seg([0, 0], [0, h], C.ink, false, 4), param(at, 0, m.flightTime, C.dim), param(at, 0, t, C.blue), { k: "dot", at: at(t), c: C.amber, r: 8 },
          ...force(at(t), v * cos(rad(a)) * scale, 0, "vx", C.green), ...force(at(t), 0, (v * sin(rad(a)) - g * t) * scale, "vy", C.pink)],
        stats: [["Range", `${m.range.toFixed(1)} m`], ["Max height", `${m.maxHeight.toFixed(1)} m`], ["Flight time", `${m.flightTime.toFixed(2)} s`]],
      };
    },
  },
  {
    id: "drag-projectile", group: K, name: "Projectile with air drag", formula: "F_drag = −k·m·v²", about: "Blue has air resistance. Grey is the same launch in a vacuum.",
    params: [P("v", "Launch speed (m/s)", 5, 80, 45, 1), P("a", "Angle (°)", 1, 89, 45, 1), P("k", "Drag constant k (1/m)", 0, 0.05, 0.008, 0.001)],
    view: (p) => {
      const m = projectile({ speed: p.v, angle: p.a, height: 0, gravity: g });
      return box(-m.range * 0.05 - 2, max(m.range, m.maxHeight) * 1.1, -m.maxHeight * 0.1 - 2, max(m.maxHeight, m.range / 3) * 1.25);
    },
    equal: true, duration: (p) => projectile({ speed: p.v, angle: p.a, height: 0, gravity: g }).flightTime,
    build: ({ v, a, k }, t) => {
      const path = dragTrajectory(v, a, k), m = projectile({ speed: v, angle: a, height: 0, gravity: g });
      const s = path[min(path.length - 1, Math.round(t / 0.02))], end = path[path.length - 1];
      return {
        shapes: [param((u) => [m.position(u).x, m.position(u).y], 0, m.flightTime, C.dim),
          { k: "line", c: C.blue, pts: path.map((q): Pt => [q[0], q[1]]) }, { k: "dot", at: [s[0], max(0, s[1])], c: C.amber, r: 8 }],
        stats: [["Range with drag", `${end[0].toFixed(1)} m`], ["Range in vacuum", `${m.range.toFixed(1)} m`], ["Speed now", `${Math.hypot(s[2], s[3]).toFixed(1)} m/s`]],
      };
    },
  },
  {
    id: "terminal-velocity", group: K, name: "Terminal velocity", formula: "v_t = √(2mg / ρC_dA)", about: "Drag grows with speed until it balances weight.",
    params: [P("m", "Mass (kg)", 1, 150, 80, 1), P("A", "Area (m²)", 0.05, 30, 0.7, 0.05), P("cd", "Drag coefficient", 0.1, 2, 1, 0.05)],
    view: box(-8, 8, -5, 5), equal: true, grid: false, duration: () => 20,
    build: ({ m, A, cd }, t) => {
      const vt = sqrt((2 * m * g) / (1.225 * cd * A)), v = (s: number) => vt * Math.tanh((g * s) / vt);
      const drag = (v(t) / vt) ** 2;
      return {
        shapes: [circle(0, 0, 0.8, C.blue, `${C.blue}66`), ...force([0, -0.8], 0, -3, "weight mg", C.pink), ...force([0, 0.8], 0, 3 * drag, "drag", C.green)],
        stats: [["Speed", `${v(t).toFixed(1)} m/s`], ["Terminal", `${vt.toFixed(1)} m/s`], ["Drag / weight", `${(drag * 100).toFixed(0)}%`]],
        charts: [graph("Speed (m/s) while falling", v, 20, t)],
      };
    },
  },
  {
    id: "circular", group: K, name: "Circular motion", formula: "a = v²/r", about: "Velocity is tangent, acceleration points to the centre.",
    params: [P("r", "Radius (m)", 1, 8, 5), P("v", "Speed (m/s)", 1, 20, 8, 0.5), P("m", "Mass (kg)", 0.5, 10, 2, 0.5)],
    view: box(-12, 12, -10, 10), equal: true, duration: (p) => (2 * PI * p.r) / p.v,
    build: ({ r, v, m }, t) => {
      const a = (v / r) * t, at: Pt = [r * cos(a), r * sin(a)];
      return {
        shapes: [circle(0, 0, r, C.dim), seg([0, 0], at, C.dim, true), { k: "dot", at, c: C.amber, r: 9 },
          ...force(at, -sin(a) * v * 0.25, cos(a) * v * 0.25, "v", C.green), ...force(at, -cos(a) * min(r, (v * v) / r / 8), -sin(a) * min(r, (v * v) / r / 8), "a", C.pink)],
        stats: [["Acceleration", `${fmt((v * v) / r)} m/s²`], ["Force", `${fmt((m * v * v) / r)} N`], ["Period", `${fmt((2 * PI * r) / v)} s`]],
      };
    },
  },
  {
    id: "orbit", group: K, name: "Orbits & gravity", formula: "F = GMm / r²", about: "Speed 1 is circular, below that dips inward, √2 escapes.",
    params: [P("v", "Launch speed (× circular)", 0.5, 1.5, 1.15, 0.01)], view: box(-5, 3, -3, 3), equal: true, duration: () => 40,
    build: ({ v }, t) => {
      const path = rk4(([x, y, vx, vy]) => {
        const r3 = max(0.02, Math.hypot(x, y) ** 3);
        return [vx, vy, -x / r3, -y / r3];
      }, [1, 0, 0, v], 0.02, 2000);
      const hit = path.findIndex((s) => Math.hypot(s[0], s[1]) < 0.2);
      const shown = hit < 0 ? path : path.slice(0, hit + 1);
      const s = shown[min(shown.length - 1, Math.round(t / 0.02))];
      return {
        shapes: [circle(0, 0, 0.2, C.amber, C.amber), { k: "line", c: C.blue, pts: shown.map((q): Pt => [q[0], q[1]]) }, { k: "dot", at: [s[0], s[1]], c: C.ink, r: 7 }],
        stats: [["Distance", fmt(Math.hypot(s[0], s[1]), 3)], ["Speed", fmt(Math.hypot(s[2], s[3]), 3)], ["Orbit", v >= Math.SQRT2 ? "escape" : abs(v - 1) < 0.005 ? "circle" : "ellipse"]],
      };
    },
  },

  // Forces
  {
    id: "newton", group: F, name: "Newton's second law", formula: "F = ma", about: "More force, more acceleration. More mass, less.",
    params: [P("F", "Force (N)", -50, 50, 20, 1), P("m", "Mass (kg)", 1, 20, 5, 0.5)], view: box(-12, 12, -4, 6), equal: true, grid: false, duration: () => 4,
    build: ({ F, m }, t) => {
      const a = F / m, x = (10 * a * t * t) / 2 / max(1, abs(a) * 8), w = 1.5 + m / 6;
      return {
        shapes: [seg([-12, 0], [12, 0], C.ink), block(x, 0, w, w), { k: "text", at: [x, w / 2], text: `${m} kg` }, ...force([x, w + 0.6], F / 10, 0, "F", C.pink)],
        stats: [["Acceleration", `${fmt(a)} m/s²`], ["Velocity", `${fmt(a * t, 3)} m/s`]],
        charts: [graph("Velocity (m/s)", (s) => a * s, 4, t)],
      };
    },
  },
  ...([["friction", "Friction on a flat floor", 0], ["incline", "Inclined plane", 30]] as const).map(([id, name, angle]): Preset => ({
    id, group: F, name, formula: "f_s ≤ μₛN,   f_k = μₖN", about: "Static friction holds until the pull beats μₛN, then kinetic friction takes over.",
    params: [P("m", "Mass (kg)", 1, 20, 5, 0.5), ...(angle ? [P("a", "Slope angle (°)", 0, 60, angle, 1)] : []),
      P("F", angle ? "Push up the slope (N)" : "Push (N)", angle ? 0 : -150, 150, angle ? 0 : 40, 1), P("s", "Static μₛ", 0, 1.2, 0.5, 0.01), P("k", "Kinetic μₖ", 0, 1.2, 0.35, 0.01)],
    view: box(-10, 10, -6, 8), equal: true, grid: false, duration: () => 3,
    build: (p, t) => {
      const deg = p.a ?? 0, a = rad(deg), f = frictionForces(p.m, deg, p.F, p.s, p.k);
      const along = (u: number, up: number): Pt => [u * cos(a) - up * sin(a), u * sin(a) + up * cos(a)];
      const u = Math.sign(f.acceleration) * min(4.5, (abs(f.acceleration) * t * t) / 2), mid = along(u, 1);
      const scale = 4 / max(p.m * g, abs(p.F), f.normal);
      const arrow = (n: number, s: number, label: string, c: string) => force(mid, (n * cos(a) - s * sin(a)) * scale, (n * sin(a) + s * cos(a)) * scale, label, c);
      return {
        shapes: [{ k: "line", c: C.ink, fill: "#1414140d", pts: [along(-9, 0), along(9, 0), [along(9, 0)[0], along(-9, 0)[1]], along(-9, 0)] },
          { k: "line", c: C.blue, fill: `${C.blue}55`, pts: [along(u - 1, 0), along(u + 1, 0), along(u + 1, 2), along(u - 1, 2), along(u - 1, 0)] },
          ...arrow(p.F, 0, "push", C.amber), ...arrow(f.friction, 0, "friction", C.red), ...arrow(0, f.normal, "N", C.green),
          ...force(mid, 0, -p.m * g * scale, "mg", C.violet)],
        stats: [["State", f.moving ? "sliding" : "at rest"], ["Friction", `${abs(f.friction).toFixed(1)} N`], ["Max static", `${(p.s * f.normal).toFixed(1)} N`],
          ["Normal", `${f.normal.toFixed(1)} N`], ["Acceleration", `${f.acceleration.toFixed(2)} m/s²`]],
      };
    },
  })),
  {
    id: "torque", group: F, name: "Torque & levers", formula: "τ = F · d", about: "Balance the seesaw by matching the torques.",
    params: [P("m", "Left mass (kg)", 1, 20, 8, 0.5), P("a", "Left distance (m)", 0.5, 5, 2), P("n", "Right mass (kg)", 1, 20, 4, 0.5), P("b", "Right distance (m)", 0.5, 5, 4)],
    view: box(-7, 7, -4, 5), equal: true, grid: false,
    build: ({ m, a, n, b }) => {
      const l = m * g * a, r = n * g * b, tilt = max(-0.25, min(0.25, (l - r) / 300));
      const on = (d: number): Pt => [d * cos(tilt), d * sin(tilt)];
      return {
        shapes: [{ k: "line", c: C.amber, fill: `${C.amber}55`, pts: [[0, 0], [-0.8, -1.5], [0.8, -1.5], [0, 0]] }, seg(on(-5.5), on(5.5), C.ink, false, 6),
          circle(on(-a)[0], on(-a)[1] + 0.3 + m / 40, 0.3 + m / 40, C.blue, `${C.blue}88`), circle(on(b)[0], on(b)[1] + 0.3 + n / 40, 0.3 + n / 40, C.pink, `${C.pink}88`)],
        stats: [["Left torque", `${l.toFixed(1)} N·m`], ["Right torque", `${r.toFixed(1)} N·m`], ["Result", abs(l - r) < 0.5 ? "balanced" : l > r ? "tips left" : "tips right"]],
      };
    },
  },

  // Energy & momentum
  {
    id: "energy-ramp", group: E, name: "Energy on a half-pipe", formula: "KE + PE + heat = constant", about: "Add friction and watch mechanical energy turn into heat.",
    params: [P("h", "Start height (m)", 0.5, 5, 4), P("c", "Friction damping", 0, 0.5, 0.05, 0.01)], view: box(-9, 9, -1.5, 8), equal: true, duration: () => 15,
    build: ({ h, c }, t) => {
      const R = 6, states = rk4(([q, w]) => [w, -(g / R) * sin(q) - c * w], [-Math.acos(1 - h / R), 0], 0.02, 750);
      const [q, w] = states[min(750, Math.round(t / 0.02))];
      const y = R * (1 - cos(q)), ke = (R * w) ** 2 / 2, pe = g * y, total = g * h;
      return {
        shapes: [param((u) => [R * sin(u), R * (1 - cos(u))], -1.5, 1.5, C.ink), circle(R * sin(q) * 0.93, R - R * cos(q) * 0.93, 0.4, C.amber, C.amber)],
        stats: [["Kinetic", `${((100 * ke) / total).toFixed(0)}%`], ["Potential", `${((100 * pe) / total).toFixed(0)}%`], ["Heat", `${max(0, 100 - (100 * (ke + pe)) / total).toFixed(0)}%`], ["Speed", `${abs(R * w).toFixed(2)} m/s`]],
      };
    },
  },
  {
    id: "collision", group: E, name: "Collisions & momentum", formula: "m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂", about: "e = 1 is perfectly elastic, e = 0 sticks together.",
    params: [P("m", "Mass 1 (kg)", 1, 10, 4, 0.5), P("n", "Mass 2 (kg)", 1, 10, 2, 0.5), P("u", "Velocity 1 (m/s)", 0.5, 8, 4), P("w", "Velocity 2 (m/s)", -8, 0, -1), P("e", "Restitution e", 0, 1, 1, 0.05)],
    view: box(-14, 14, -3, 5), equal: true, grid: false, duration: () => 4,
    build: ({ m, n, u, w, e }, t) => {
      const v1 = (m * u + n * w + n * e * (w - u)) / (m + n), v2 = (m * u + n * w + m * e * (u - w)) / (m + n);
      const s1 = 1.4 + m / 4, s2 = 1.4 + n / 4, hit = 1.5;
      const x1 = -(s1 / 2) + (t < hit ? u * (t - hit) : v1 * (t - hit)), x2 = s2 / 2 + (t < hit ? w * (t - hit) : v2 * (t - hit));
      const ke = (a: number, b: number) => (m * a * a + n * b * b) / 2;
      return {
        shapes: [seg([-14, 0], [14, 0], C.ink), block(x1, 0, s1, s1), block(x2, 0, s2, s2, C.pink), ...force([x1, s1 + 0.6], (t < hit ? u : v1) / 3, 0, "", C.blue), ...force([x2, s2 + 1.3], (t < hit ? w : v2) / 3, 0, "", C.pink)],
        stats: [["v₁ after", `${v1.toFixed(2)} m/s`], ["v₂ after", `${v2.toFixed(2)} m/s`], ["Momentum", `${fmt(m * u + n * w)} kg·m/s`], ["KE lost", `${(ke(u, w) - ke(v1, v2)).toFixed(1)} J`]],
      };
    },
  },

  // Oscillations & waves
  {
    id: "spring", group: O, name: "Spring & damping", formula: "m·a = −k·x − c·v", about: "Hooke's law. Raise c to damp it out.",
    params: [P("m", "Mass (kg)", 0.5, 10, 2), P("k", "Stiffness k (N/m)", 1, 100, 30, 1), P("c", "Damping c", 0, 10, 0.5), P("A", "Amplitude (m)", 0.5, 4, 3)],
    view: box(-7, 6, -2, 3), equal: true, grid: false, duration: () => 12,
    build: ({ m, k, c, A }, t) => {
      const states = rk4(([x, v]) => [v, (-k * x - c * v) / m], [A, 0], 0.01, 1200);
      const x = (s: number) => states[min(1200, Math.round(s / 0.01))][0];
      return {
        shapes: [seg([-6, -1], [-6, 2], C.ink, false, 4), seg([-6, 0], [6, 0], C.dim), spring(-6, x(t) - 0.6, 0.6), block(x(t), 0, 1.2, 1.2), seg([0, -0.5], [0, 1.8], C.amber, true)],
        stats: [["Period", `${fmt(2 * PI * sqrt(m / k))} s`], ["Position", `${x(t).toFixed(2)} m`], ["Damping", c * c < 4 * m * k ? "underdamped" : "overdamped"]],
        charts: [graph("Position (m)", x, 12, t)],
      };
    },
  },
  {
    id: "pendulum", group: O, name: "Pendulum", formula: "α = −(g/L) sin θ", about: "Large swings take longer than the simple formula predicts.",
    params: [P("L", "Length (m)", 0.5, 5, 3), P("a", "Release angle (°)", 1, 175, 40, 1)], view: box(-6, 6, -5.5, 5.5), equal: true, duration: () => 12,
    build: ({ L, a }, t) => {
      const states = rk4(([q, w]) => [w, -(g / L) * sin(q)], [rad(a), 0], 0.01, 1200);
      const angle = (s: number) => states[min(1200, Math.round(s / 0.01))][0];
      const at: Pt = [L * sin(angle(t)), -L * cos(angle(t))];
      return {
        shapes: [circle(0, 0, L, "#d6d6d0"), seg([0, 0], at, C.ink, false, 2), circle(at[0], at[1], 0.3, C.amber, C.amber)],
        stats: [["Small-angle period", `${fmt(2 * PI * sqrt(L / g))} s`], ["Angle", `${((angle(t) * 180) / PI).toFixed(1)}°`]],
        charts: [graph("Angle (°)", (s) => (angle(s) * 180) / PI, 12, t)],
      };
    },
  },
  {
    id: "interference", group: O, name: "Wave superposition", formula: "y = y₁ + y₂", about: "Match the frequencies and shift the phase to cancel them.",
    params: [P("a", "Amplitude 1", 0, 2, 1), P("f", "Wave number 1", 0.5, 5, 2), P("b", "Amplitude 2", 0, 2, 1), P("h", "Wave number 2", 0.5, 5, 2.3), P("p", "Phase shift (rad)", 0, 6.28, 0)],
    view: box(-10, 10, -6, 6), duration: () => 20,
    build: ({ a, f, b, h, p }, t, v) => {
      const y1 = (x: number) => a * sin(f * (x - t)), y2 = (x: number) => b * sin(h * (x - t) + p);
      return { shapes: [curve((x) => y1(x) + 3.5, v.xMin, v.xMax, C.blue), curve(y2, v.xMin, v.xMax, C.pink), curve((x) => y1(x) + y2(x) - 3.5, v.xMin, v.xMax, C.amber)] };
    },
  },
  {
    id: "standing", group: O, name: "Standing waves", formula: "λ = 2L/n", about: "The harmonics of a string fixed at both ends.",
    params: [P("n", "Harmonic n", 1, 10, 3, 1), P("L", "String length (m)", 1, 10, 8), P("v", "Wave speed (m/s)", 10, 400, 120, 5)],
    view: box(-1, 11, -3, 3), duration: () => 8,
    build: ({ n, L, v }, t) => {
      const y = (x: number) => 2 * sin((n * PI * x) / L) * cos((t * PI * 2) / 2);
      return {
        shapes: [curve(y, 0, L, C.blue), curve((x) => 2 * sin((n * PI * x) / L), 0, L, C.dim), curve((x) => -2 * sin((n * PI * x) / L), 0, L, C.dim),
          ...range(n + 1).map((i): Shape => ({ k: "dot", at: [(i * L) / n, 0], c: C.amber }))],
        stats: [["Wavelength", `${fmt((2 * L) / n)} m`], ["Frequency", `${fmt((n * v) / (2 * L))} Hz`]],
      };
    },
  },
  {
    id: "doppler", group: O, name: "Doppler effect", formula: "f′ = f·c / (c ∓ vₛ)", about: "Waves bunch up in front of a moving source. Above Mach 1 they form a cone.",
    params: [P("m", "Source speed (Mach)", 0, 2, 0.6, 0.05)], view: box(-12, 12, -8, 8), equal: true, grid: false, duration: () => 10,
    build: ({ m }, t) => {
      const x = (s: number) => -m * 5 + m * s;
      return {
        shapes: [...range(Math.floor(t) + 1).map((i) => circle(x(i), 0, t - i, C.blue)), { k: "dot", at: [x(t), 0], c: C.amber, r: 8 }],
        stats: [["Heard ahead", m < 1 ? `${fmt(1 / (1 - m), 3)} × f` : "shock wave"], ["Heard behind", `${fmt(1 / (1 + m), 3)} × f`]],
      };
    },
  },

  // Light & electricity
  {
    id: "refraction", group: L, name: "Refraction (Snell's law)", formula: "n₁ sin θ₁ = n₂ sin θ₂", about: "Go from dense to thin past the critical angle for total internal reflection.",
    params: [P("a", "Incident angle (°)", 0, 89, 40, 1), P("n", "Index above", 1, 2.5, 1, 0.01), P("m", "Index below", 1, 2.5, 1.5, 0.01)], view: box(-8, 8, -6, 6), equal: true, grid: false,
    build: ({ a, n, m }) => {
      const s = (n * sin(rad(a))) / m, q = Math.asin(min(1, s));
      return {
        shapes: [rect(-12, -9, 24, 9, "transparent", `rgba(56,189,248,${(m - 1) / 4 + 0.05})`), rect(-12, 0, 24, 9, "transparent", `rgba(56,189,248,${(n - 1) / 4})`), seg([0, -5], [0, 5], C.dim, true),
          { k: "arrow", from: [-6 * sin(rad(a)), 6 * cos(rad(a))], to: [0, 0], c: C.amber }, { k: "arrow", from: [0, 0], to: [(s > 1 ? 6 : 3) * sin(rad(a)), (s > 1 ? 6 : 3) * cos(rad(a))], c: s > 1 ? C.amber : C.dim },
          ...(s <= 1 ? [{ k: "arrow" as const, from: [0, 0] as Pt, to: [6 * sin(q), -6 * cos(q)] as Pt, c: C.pink }] : [])],
        stats: [["Refracted angle", s > 1 ? "total reflection" : `${((q * 180) / PI).toFixed(1)}°`], ["Critical angle", n > m ? `${((Math.asin(m / n) * 180) / PI).toFixed(1)}°` : "none"]],
      };
    },
  },
  {
    id: "lens", group: L, name: "Thin lens", formula: "1/f = 1/dₒ + 1/dᵢ", about: "Positive f converges, negative f diverges.",
    params: [P("f", "Focal length", -5, 5, 3), P("d", "Object distance", 0.5, 12, 7), P("h", "Object height", 0.5, 3, 2)], view: box(-13, 13, -6, 6), grid: false,
    build: ({ f, d, h }) => {
      const di = 1 / (1 / f - 1 / d), hi = (-h * di) / d;
      const ray = (y: number): Shape[] => {
        const slope = (hi - y) / di;
        return Number.isFinite(slope) ? [seg([-d, h], [0, y], C.amber), seg([0, y], [13, y + slope * 13], C.amber), ...(di < 0 ? [seg([0, y], [di, hi], C.dim, true)] : [])] : [];
      };
      return {
        shapes: [seg([-13, 0], [13, 0], C.dim), seg([0, -4.5], [0, 4.5], C.blue, false, 4), { k: "dot", at: [f, 0], c: C.ink }, { k: "dot", at: [-f, 0], c: C.ink },
          { k: "arrow", from: [-d, 0], to: [-d, h], c: C.green, label: "object" }, ...(Number.isFinite(hi) ? [{ k: "arrow" as const, from: [di, 0] as Pt, to: [di, hi] as Pt, c: C.pink, label: "image" }] : []), ...ray(h), ...ray(0)],
        stats: [["Image distance", fmt(di)], ["Magnification", fmt(-di / d)], ["Image", !Number.isFinite(di) ? "at infinity" : di > 0 ? "real, inverted" : "virtual, upright"]],
      };
    },
  },
  {
    id: "field", group: L, name: "Electric field", formula: "E = kq / r²", about: "Field lines around two charges.",
    params: [P("a", "Left charge (nC)", -5, 5, 3, 0.5), P("b", "Right charge (nC)", -5, 5, -3, 0.5), P("d", "Separation", 1, 8, 4)], view: box(-7, 7, -5, 5), equal: true, grid: false,
    build: ({ a, b, d }) => {
      const charges = [{ x: -d / 2, q: a }, { x: d / 2, q: b }];
      const lines = charges.flatMap((from) => range(Math.round(abs(from.q) * 4)).map((i): Shape => {
        const angle = (2 * PI * (i + 0.5)) / Math.round(abs(from.q) * 4);
        let x = from.x + 0.3 * cos(angle), y = 0.3 * sin(angle);
        const pts: Pt[] = [[x, y]];
        for (let s = 0; s < 250 && abs(x) < 12 && abs(y) < 9; s++) {
          let ex = 0, ey = 0;
          for (const c of charges) {
            const r3 = Math.hypot(x - c.x, y) ** 3 || 1e-9;
            ex += (c.q * (x - c.x)) / r3; ey += (c.q * y) / r3;
          }
          const m = Math.hypot(ex, ey) || 1, step = 0.1 * Math.sign(from.q);
          x += (step * ex) / m; y += (step * ey) / m;
          pts.push([x, y]);
          if (charges.some((c) => c.q && Math.hypot(x - c.x, y) < 0.25)) break;
        }
        return { k: "line", pts, c: C.violet, w: 1 };
      }));
      return { shapes: [...lines, ...charges.map((c) => circle(c.x, 0, 0.3, c.q > 0 ? C.red : C.blue, c.q > 0 ? C.red : c.q < 0 ? C.blue : C.dim))] };
    },
  },
  {
    id: "magnetic", group: L, name: "Charge in a magnetic field", formula: "r = mv / qB", about: "The magnetic force turns a charge without changing its speed.",
    params: [P("v", "Speed", 1, 10, 5), P("B", "Field B (into page +)", -3, 3, 1), P("m", "Mass / charge", 0.5, 3, 1)], view: box(-24, 24, -22, 22), equal: true, duration: () => 12,
    build: ({ v, B, m }, t) => {
      const w = B / m, at = (s: number): Pt => (abs(w) < 1e-6 ? [v * s - 10, 0] : [(v / w) * sin(w * s), (v / w) * (1 - cos(w * s))]);
      return {
        shapes: [...range(81).map((i): Shape => ({ k: "text", at: [(i % 9) * 6 - 24, Math.floor(i / 9) * 5.5 - 22], text: B > 0 ? "×" : B < 0 ? "•" : "", c: C.dim })),
          param(at, 0, t, C.blue), { k: "dot", at: at(t), c: C.amber, r: 7 }],
        stats: [["Radius", w ? fmt(v / abs(w)) : "straight line"], ["Period", w ? fmt((2 * PI) / abs(w)) : "—"]],
      };
    },
  },
  {
    id: "ohm", group: L, name: "Ohm's law", formula: "V = IR", about: "Current against voltage is a straight line with slope 1/R.",
    params: [P("V", "Voltage (V)", 0, 24, 12, 0.5), P("R", "Resistance (Ω)", 1, 50, 8, 1)], view: box(-2, 26, -1, 13),
    build: ({ V, R }) => ({
      shapes: [curve((x) => x / R, 0, 24), { k: "dot", at: [V, V / R], c: C.amber, r: 8 }],
      stats: [["Current", `${fmt(V / R)} A`], ["Power", `${fmt((V * V) / R)} W`]],
    }),
  },
  {
    id: "rc", group: L, name: "RC circuit charging", formula: "V(t) = V₀(1 − e^(−t/RC))", about: "After one time constant the capacitor is 63% charged.",
    params: [P("V", "Supply (V)", 1, 24, 12, 1), P("R", "Resistance (kΩ)", 1, 100, 20, 1), P("c", "Capacitance (µF)", 10, 1000, 100, 10)],
    view: (p) => box((-p.R * p.c) / 3000, (p.R * p.c * 6) / 1000, -1, p.V * 1.2), duration: (p) => (p.R * p.c * 5) / 1000,
    build: ({ V, R, c }, t) => {
      const tau = (R * c) / 1000, f = (s: number) => V * (1 - exp(-s / tau));
      return {
        shapes: [curve(f, 0, tau * 6, C.dim), curve(f, 0, t), seg([0, V], [tau * 6, V], C.pink, true), seg([tau, 0], [tau, f(tau)], C.amber, true), { k: "dot", at: [t, f(t)], c: C.amber }],
        stats: [["Time constant", `${fmt(tau)} s`], ["Voltage", `${f(t).toFixed(2)} V`], ["Current", `${fmt(((V - f(t)) / R), 3)} mA`]],
      };
    },
  },

  // Matter & modern
  {
    id: "gas", group: M, name: "Ideal gas law", formula: "PV = nRT", about: "Each curve is one temperature (an isotherm).",
    params: [P("n", "Moles", 0.1, 3, 1), P("T", "Temperature (K)", 100, 900, 300, 10), P("V", "Volume (L)", 5, 50, 22, 1)], view: box(-4, 55, -40, 500),
    build: ({ n, T, V }) => ({
      shapes: [...[200, 400, 600, 800].map((u) => curve((v) => (n * 8.314 * u) / v, 3, 55, C.dim)), curve((v) => (n * 8.314 * T) / v, 3, 55), { k: "dot", at: [V, (n * 8.314 * T) / V], c: C.amber, r: 8 }],
      stats: [["Pressure", `${fmt((n * 8.314 * T) / V)} kPa`]],
    }),
  },
  {
    id: "buoyancy", group: M, name: "Buoyancy", formula: "F_b = ρ_fluid · V · g", about: "An object floats if it is less dense than the fluid.",
    params: [P("o", "Object density (kg/m³)", 100, 2000, 700, 10), P("f", "Fluid density (kg/m³)", 500, 1500, 1000, 10)], view: box(-7, 7, -5, 4), equal: true, grid: false,
    build: ({ o, f }) => {
      const under = min(1, o / f), y = o < f ? -2 * under : -4.5;
      return {
        shapes: [rect(-6, -4.5, 12, 4.5, C.blue, `${C.blue}33`), rect(-1, y, 2, 2, C.amber, `${C.amber}99`), ...force([0, y + 1], 0, -2, "weight", C.pink), ...force([0, y + 1], 0, (2 * under * f) / o, "buoyancy", C.green)],
        stats: [["Result", o < f ? "floats" : o > f ? "sinks" : "neutral"], ["Submerged", `${(under * 100).toFixed(0)}%`]],
      };
    },
  },
  {
    id: "cooling", group: M, name: "Newton's law of cooling", formula: "T = Tₛ + (T₀ − Tₛ)e^(−kt)", about: "Hot things cool fastest at first.",
    params: [P("a", "Start temp (°C)", -20, 100, 90, 1), P("s", "Room temp (°C)", -10, 40, 22, 1), P("k", "Rate k (per min)", 0.01, 0.5, 0.08, 0.01)], view: box(-4, 62, -25, 105),
    build: ({ a, s, k }) => ({
      shapes: [curve((t) => s + (a - s) * exp(-k * t), 0, 60), seg([0, s], [62, s], C.pink, true)],
      stats: [["After 10 min", `${(s + (a - s) * exp(-10 * k)).toFixed(1)} °C`], ["Half-way time", `${fmt(Math.LN2 / k)} min`]],
    }),
  },
  {
    id: "decay", group: M, name: "Radioactive decay", formula: "N = N₀ (½)^(t / T½)", about: "Every half-life, half of what remains decays.",
    params: [P("h", "Half-life (s)", 1, 10, 3)], view: box(-12, 12, -7, 7), equal: true, grid: false, duration: (p) => p.h * 5,
    build: ({ h }, t) => {
      const left = 0.5 ** (t / h);
      return {
        // A fixed scramble of 0..399 decides which atom goes next
        shapes: range(400).map((i): Shape => ({ k: "dot", at: [(i % 20) - 9.5, (Math.floor(i / 20) - 9.5) * 0.65], c: ((i * 147) % 400) / 400 < left ? C.green : "#e2e2dc", r: 4 })),
        stats: [["Remaining", `${(left * 100).toFixed(1)}%`], ["Half-lives", (t / h).toFixed(2)]],
        charts: [graph("Fraction remaining", (s) => 0.5 ** (s / h), h * 5, t, C.green)],
      };
    },
  },
  {
    id: "blackbody", group: M, name: "Blackbody radiation", formula: "Planck's law", about: "Hotter objects glow brighter and bluer.",
    params: [P("T", "Temperature (K)", 2500, 8000, 5772, 50)], view: box(-0.15, 3, -8, 110),
    build: ({ T }) => {
      const planck = (um: number, temp = T) => {
        const l = um * 1e-6;
        return um <= 0 ? 0 : 1.191e-16 / l ** 5 / (exp(0.014388 / (l * temp)) - 1) / 1e12;
      };
      const peak = 2898 / T;
      return {
        shapes: [rect(0.38, 0, 0.37, 105, "transparent", "#1414140d"), { k: "text", at: [0.565, 104], text: "visible" }, curve((x) => planck(x, 5772), 0.05, 3, C.dim), curve((x) => planck(x), 0.05, 3, C.amber), seg([peak, 0], [peak, planck(peak)], C.pink, true)],
        stats: [["Peak wavelength", `${(peak * 1000).toFixed(0)} nm`], ["Power", `${fmt((5.67e-8 * T ** 4) / 1e6)} MW/m²`]],
      };
    },
  },
  {
    id: "relativity", group: M, name: "Time dilation", formula: "γ = 1 / √(1 − v²/c²)", about: "Moving clocks run slow as v nears light speed.",
    params: [P("b", "Speed (fraction of c)", 0, 0.999, 0.8, 0.001)], view: box(-0.08, 1.05, -1, 12),
    build: ({ b }) => {
      const y = 1 / sqrt(1 - b * b);
      return {
        shapes: [curve((x) => 1 / sqrt(1 - x * x), 0, 0.999), seg([1, 0], [1, 12], C.red, true), { k: "dot", at: [b, y], c: C.amber, r: 8 }],
        stats: [["γ", fmt(y)], ["1 year on board", `${fmt(y)} years at home`], ["Length", `${(100 / y).toFixed(1)}%`]],
      };
    },
  },
  {
    id: "photoelectric", group: M, name: "Photoelectric effect", formula: "KE = hf − φ", about: "Below the threshold frequency, no electrons leave however bright the light.",
    params: [P("f", "Frequency (×10¹⁴ Hz)", 1, 20, 9, 0.1), P("w", "Work function φ (eV)", 1.5, 6, 2.3)], view: box(-1, 21, -7, 9),
    build: ({ f, w }) => {
      const h = 0.4136, ke = h * f - w;
      return {
        shapes: [seg([0, -w], [w / h, 0], C.dim, true), curve((x) => h * x - w, w / h, 20), { k: "dot", at: [f, max(0, ke)], c: C.amber, r: 8 }],
        stats: [["Threshold", `${fmt(w / h)} ×10¹⁴ Hz`], ["Max KE", ke > 0 ? `${ke.toFixed(2)} eV` : "no electrons"]],
      };
    },
  },
];
