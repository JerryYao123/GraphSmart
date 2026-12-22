"use client";
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { fmt, nightColour, type Shape, type View } from "@graphsmart/shared";
import { niceStep } from "@graphsmart/math-engine";
import type { Feature } from "@graphsmart/math-engine/features";
import { useDark } from "./theme";
import { Icon } from "./ui";

/** A sticky place on a curve. The ones marked `quiet` pull the cursor without being drawn. */
export type Mark = Pick<Feature, "at" | "label"> & { quiet?: boolean };

interface Props {
  view: View;
  shapes: Shape[] | ((view: View) => Shape[]);
  equal?: boolean;
  grid?: boolean;
  className?: string;
  /** Places on the curves that the cursor is pulled to */
  points?: Mark[];
  /** The full-size graph: bigger controls, scale settings, and a way back to this view */
  home?: View;
  /** Extra buttons under the zoom controls */
  tools?: ReactNode;
  onViewChange?: (view: View) => void;
  onRotate?: (dx: number, dy: number) => void;
}

interface Size { width: number; height: number }

function fit(v: View, { width, height }: Size, equal?: boolean): View {
  if (!equal || !width || !height) return v;
  const ratio = v.ratio ?? 1;
  const unit = Math.max((v.xMax - v.xMin) / width, (v.yMax - v.yMin) / height / ratio);
  const cx = (v.xMin + v.xMax) / 2, cy = (v.yMin + v.yMax) / 2, w = unit * width, h = unit * ratio * height;
  return { xMin: cx - w / 2, xMax: cx + w / 2, yMin: cy - h / 2, yMax: cy + h / 2, ratio };
}

const scale = (v: View, { width, height }: Size) => ({
  px: (x: number) => ((x - v.xMin) / (v.xMax - v.xMin)) * width,
  py: (y: number) => height - ((y - v.yMin) / (v.yMax - v.yMin)) * height,
  x: (px: number) => v.xMin + (px / width) * (v.xMax - v.xMin),
  y: (py: number) => v.yMax - (py / height) * (v.yMax - v.yMin),
});
const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

/** Which axis is under the pointer, if any. An axis that is off screen can be grabbed by its numbers at the edge. */
function axisAt(v: View, size: Size, x: number, y: number, reach: number): { axis: "x" | "y"; d: number } | null {
  const s = scale(v, size);
  const dx = Math.abs(x - clamp(s.px(0), 14, size.width - 22)), dy = Math.abs(y - clamp(s.py(0), 10, size.height - 12));
  if (Math.min(dx, dy) > reach || Math.abs(dx - dy) < 6) return null;
  return { axis: dy < dx ? "x" : "y", d: Math.min(dx, dy) };
}

interface Hit { index: number; x: number; y: number; px: number; py: number; d: number; c: string; label?: string }

/** The closest place on any curve to a point on the screen. */
function nearest(shapes: Shape[], v: View, size: Size, mx: number, my: number, only?: number): Hit | null {
  const s = scale(v, size);
  let best: Hit | null = null;
  const consider = (index: number, c: string, x1: number, y1: number, x2: number, y2: number) => {
    const ax = s.px(x1), ay = s.py(y1), bx = s.px(x2), by = s.py(y2);
    if (!Number.isFinite(ax + ay + bx + by) || Math.abs(by - ay) > size.height) return;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length ? clamp(((mx - ax) * (bx - ax) + (my - ay) * (by - ay)) / length, 0, 1) : 0;
    const px = ax + t * (bx - ax), py = ay + t * (by - ay), d = Math.hypot(px - mx, py - my);
    if (!best || d < best.d) best = { index, x: s.x(px), y: s.y(py), px, py, d, c };
  };
  shapes.forEach((shape, i) => {
    if (only !== undefined && i !== only) return;
    if (shape.k === "line" && shape.pts.length > 50 && !shape.fill)
      for (let j = 1; j < shape.pts.length; j++) consider(i, shape.c ?? "#1f5fd6", ...shape.pts[j - 1], ...shape.pts[j]);
    else if (shape.k === "segs" && shape.trace) for (const seg of shape.segs) consider(i, shape.c, ...seg);
  });
  const hit = best as Hit | null, shape = hit && shapes[hit.index];
  if (hit && shape?.k === "line" && shape.f) {
    // Well away from a held curve, follow the pointer sideways instead of jumping between its nearest bends
    if (only !== undefined && hit.d > 36) hit.x = s.x(clamp(mx, 0, size.width));
    const y = shape.f(hit.x);
    if (Number.isFinite(y)) Object.assign(hit, { y, px: s.px(hit.x), py: s.py(y) });
  }
  return hit;
}

interface Pointer { x: number; y: number; hold?: number; touch?: boolean }

/** The cursor on the graph: it clings to a curve that is close, and to intercepts, peaks and crossings more strongly. Keeps its own state so the canvas isn't redrawn on every move. */
function Probe({ handle, view, size, shapes, points }: { handle: Ref<(at: Pointer | null) => void>; view: View; size: Size; shapes: Shape[]; points: Mark[] }) {
  const [at, setAt] = useState<Pointer | null>(null);
  const dark = useDark();
  useImperativeHandle(handle, () => setAt, []);
  if (!at) return null;

  const s = scale(view, size);
  let hit = nearest(shapes, view, size, at.x, at.y, at.hold);
  if (hit && at.hold === undefined && hit.d > 26) hit = null;
  if (hit) {
    const near = points.map((p) => ({ p, px: s.px(p.at[0]), py: s.py(p.at[1]) }))
      .map((o) => ({ ...o, d: Math.min(Math.hypot(o.px - at.x, o.py - at.y), Math.hypot(o.px - hit!.px, o.py - hit!.py)) }))
      .filter((o) => o.d < (at.touch ? 20 : 15)).sort((a, b) => a.d - b.d)[0];
    if (near) hit = { ...hit, x: near.p.at[0], y: near.p.at[1], px: near.px, py: near.py, label: near.p.label };
  }
  if (!hit) {
    if (at.touch) return null;
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute inset-y-0 w-px bg-ink/10" style={{ left: at.x }} />
        <span className="absolute inset-x-0 h-px bg-ink/10" style={{ top: at.y }} />
        <span className="absolute bottom-3 left-3 rounded-lg border border-rule bg-surface/90 px-2 py-1 text-[13px] tabular-nums text-mute">({fmt(s.x(at.x))}, {fmt(s.y(at.y))})</span>
      </div>
    );
  }

  const colour = dark ? nightColour(hit.c) : hit.c;
  // The label moves to whichever side of the point has room, and further from a finger than from a mouse
  const py = clamp(hit.py, 0, size.height), above = py > (at.touch ? 110 : 84), gap = at.touch ? 34 : 16;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute inset-y-0 w-px opacity-35" style={{ left: hit.px, background: colour }} />
      <span className="absolute inset-x-0 h-px opacity-35" style={{ top: hit.py, background: colour }} />
      <span key={hit.label ? `${hit.x} ${hit.y}` : ""} className={`absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface ${hit.label ? "snap" : ""}`} style={{ left: hit.px, top: hit.py, background: colour, color: colour }} />
      <span className="absolute whitespace-nowrap rounded-xl border border-rule bg-surface/95 px-3 py-1.5 text-center shadow-lg"
        style={{ left: clamp(hit.px, 80, Math.max(80, size.width - 80)), top: py + (above ? -gap : gap), transform: `translate(-50%, ${above ? "-100%" : "0"})` }}>
        {hit.label && <span className="block text-xs font-medium" style={{ color: colour }}>{hit.label}</span>}
        <span className="block text-base font-semibold tabular-nums">({fmt(hit.x)}, {fmt(hit.y)})</span>
      </span>
    </div>
  );
}

/** 1.5 → "3π/2". Only halves, quarters and so on ever reach this. */
function piLabel(n: number): string {
  if (!n) return "0";
  let bottom = 1;
  while (!Number.isInteger(n * bottom) && bottom < 1024) bottom *= 2;
  const top = Math.abs(n * bottom);
  return `${n < 0 ? "−" : ""}${top === 1 ? "" : top}π${bottom > 1 ? `/${bottom}` : ""}`;
}

/** Exact limits for each axis, for when dragging isn't precise enough. */
function Settings({ view, onChange, pi, onPi }: { view: View; onChange: (v: View) => void; pi: boolean; onPi: (pi: boolean) => void }) {
  const bound = (key: "xMin" | "xMax" | "yMin" | "yMax", label: string) => {
    const shown = fmt(view[key]);
    const apply = (text: string) => {
      const next = { ...view, [key]: Number(text) };
      if (!text.trim() || text === shown || !(next.xMax - next.xMin > 1e-5) || !(next.yMax - next.yMin > 1e-5)) return;
      const stretch = (next.yMax - next.yMin) / (view.yMax - view.yMin) / ((next.xMax - next.xMin) / (view.xMax - view.xMin));
      onChange({ ...next, ratio: (view.ratio ?? 1) * stretch });
    };
    return <input key={key + shown} defaultValue={shown} aria-label={label} inputMode="text" className="field text-center tabular-nums" onBlur={(e) => apply(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
  };
  return (
    <div className="card rise w-72 space-y-3 p-4 shadow-xl">
      <div className="flex items-center gap-2">{bound("xMin", "Smallest x")}<span className="shrink-0 text-sm">≤ x ≤</span>{bound("xMax", "Largest x")}</div>
      <div className="flex items-center gap-2">{bound("yMin", "Smallest y")}<span className="shrink-0 text-sm">≤ y ≤</span>{bound("yMax", "Largest y")}</div>
      <div className="segments" role="group" aria-label="Numbers on the x axis">
        <button className="flex-1" aria-pressed={!pi} onClick={() => onPi(false)}>1, 2, 3</button>
        <button className="flex-1" aria-pressed={pi} onClick={() => onPi(true)}>π/2, π</button>
      </div>
      <button className="w-full disabled:opacity-40" disabled={Math.abs((view.ratio ?? 1) - 1) < 0.001} onClick={() => onChange({ ...view, ratio: 1 })}>Make both axes the same scale</button>
    </div>
  );
}

type Gesture =
  | { kind: "pan" }
  | { kind: "trace"; index: number }
  | { kind: "x" | "y"; anchor: number; anchorPx: number; value: number };

export default function Stage({ view, shapes, equal, grid = true, className = "h-[52vh] min-h-72", points = [], home, tools, onViewChange, onRotate }: Props) {
  const dark = useDark();
  const ref = useRef<HTMLCanvasElement>(null);
  const probe = useRef<(at: Pointer | null) => void>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [, setFontsReady] = useState(false);
  const [pi, setPi] = useState(false);
  const [settings, setSettings] = useState(false);
  const [lit, setLit] = useState<"x" | "y" | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture>({ kind: "pan" });
  const shown = fit(view, size, equal);
  const drawn = !size.width ? [] : typeof shapes === "function" ? shapes(shown) : shapes;
  const interactive = Boolean(onViewChange || onRotate);
  const stretches = Boolean(onViewChange && grid);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(ref.current!);
    // Canvas text can only use the web fonts once they have loaded
    document.fonts?.ready.then(() => setFontsReady(true));
    return () => observer.disconnect();
  }, []);

  // Zoom around a point given as a fraction of the canvas, on both axes or just one
  function zoom(factor: number, fx = 0.5, fy = 0.5, axis?: "x" | "y" | null) {
    const w = shown.xMax - shown.xMin, h = shown.yMax - shown.yMin;
    if ((factor < 1 && Math.min(w, h) < 1e-5) || (factor > 1 && Math.max(w, h) > 1e7)) return;
    const kx = axis === "y" ? 1 : factor, ky = axis === "x" ? 1 : factor;
    const x = shown.xMin + fx * w, y = shown.yMax - fy * h;
    onViewChange?.({ xMin: x - fx * w * kx, xMax: x + (1 - fx) * w * kx, yMin: y - (1 - fy) * h * ky, yMax: y + fy * h * ky, ratio: (shown.ratio ?? 1) * (ky / kx) });
  }

  // A native listener is needed so the page doesn't scroll while zooming
  useEffect(() => {
    if (!onViewChange) return;
    const canvas = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      // Trackpads send many small steps and mouse wheels a few large ones
      zoom(Math.exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.01 : 0.0022)), x / box.width, y / box.height, stretches ? axisAt(shown, size, x, y, 14)?.axis : null);
    };
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => canvas.removeEventListener("wheel", wheel);
  });

  useEffect(() => {
    const canvas = ref.current!;
    const { width, height } = size;
    if (!width) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineJoin = ctx.lineCap = "round";
    const ink = (colour: string) => (dark ? nightColour(colour) : colour);
    const root = getComputedStyle(document.documentElement);
    const mono = `${root.getPropertyValue("--font-gm") || "ui-monospace"}, monospace`;
    const sans = `${root.getPropertyValue("--font-geist") || "system-ui"}, ${root.getPropertyValue("--font-inter") || "system-ui"}, sans-serif`;
    const { px, py } = scale(shown, size);
    const { xMin, xMax, yMin, yMax } = shown;
    const stroke = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };

    if (grid) {
      const text = home ? 14 : 12;
      ctx.font = `${text}px ${sans}`;
      const lines = Math.max(3, width / (pi ? 75 : home ? 110 : 90));
      const xStep = pi ? Math.PI * 2 ** Math.round(Math.log2((xMax - xMin) / Math.PI / lines)) : niceStep(xMax - xMin, lines);
      const yStep = niceStep(yMax - yMin, Math.max(3, height / (home ? 80 : 60)));
      // Half-pixel offsets keep the hairlines crisp
      const snap = (n: number) => Math.round(n) + 0.5;
      const rules = (colour: string, dx: number, dy: number) => {
        ctx.strokeStyle = ink(colour);
        ctx.lineWidth = 1;
        for (let i = Math.ceil(xMin / dx); i <= xMax / dx; i++) stroke(snap(px(i * dx)), 0, snap(px(i * dx)), height);
        for (let i = Math.ceil(yMin / dy); i <= yMax / dy; i++) stroke(0, snap(py(i * dy)), width, snap(py(i * dy)));
      };
      const parts = (step: number) => (String(step.toExponential())[0] === "2" ? 4 : 5);
      if (width > 340) rules("#1414140a", xStep / (pi ? 4 : parts(xStep)), yStep / parts(yStep));
      rules("#1414141c", xStep, yStep);
      ctx.strokeStyle = ink("#737373");
      ctx.lineWidth = home ? 1.75 : 1.25;
      stroke(snap(px(0)), 0, snap(px(0)), height);
      stroke(0, snap(py(0)), width, snap(py(0)));
      // Numbers sit on a halo of the background so no line runs through them
      ctx.lineWidth = 4;
      ctx.strokeStyle = ink("#ffffff");
      ctx.fillStyle = ink("#3f3f3b");
      const number = (label: string, x: number, y: number) => {
        if (x < 10 || x > width - 4 || y < text || y > height - 4 || (ctx.textAlign === "center" && x + ctx.measureText(label).width / 2 > width)) return;
        ctx.strokeText(label, x, y); ctx.fillText(label, x, y);
      };
      ctx.textAlign = "center";
      const below = clamp(py(0) + text + 5, text + 5, height - 7);
      for (let i = Math.ceil(xMin / xStep); i <= xMax / xStep; i++) if (i) number(pi ? piLabel(i * (xStep / Math.PI)) : fmt(i * xStep, 6), px(i * xStep), below);
      ctx.textAlign = "right";
      for (let i = Math.ceil(yMin / yStep); i <= yMax / yStep; i++) {
        const label = fmt(i * yStep, 6), wide = ctx.measureText(label).width;
        if (i) number(label, clamp(px(0) - 7, wide + 7, width - 7), py(i * yStep) + text / 3);
      }
      if (px(0) > 14 && px(0) < width && py(0) > 0 && py(0) < height - text) number("0", px(0) - 7, py(0) + text + 4);
      ctx.textAlign = "start";
    }

    for (const s of drawn) {
      if (s.k === "line") {
        ctx.beginPath();
        let lastY: number | null = null;
        for (const [x, y] of s.pts) {
          if (!Number.isFinite(x) || !Number.isFinite(y)) { lastY = null; continue; }
          const sx = px(x), sy = Math.max(-1e5, Math.min(1e5, py(y)));
          // Break sampled curves at jumps such as the asymptotes of tan(x)
          if (lastY === null || (s.pts.length > 100 && Math.abs(sy - lastY) > height)) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          lastY = sy;
        }
        if (s.fill) { ctx.fillStyle = ink(s.fill); ctx.fill(); }
        ctx.strokeStyle = ink(s.c ?? "#1f5fd6");
        ctx.lineWidth = s.w ?? 2.25;
        ctx.setLineDash(s.dash ? [5, 5] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (s.k === "segs") {
        ctx.strokeStyle = ink(s.c);
        ctx.lineWidth = s.w ?? 2;
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of s.segs) { ctx.moveTo(px(x1), py(y1)); ctx.lineTo(px(x2), py(y2)); }
        ctx.stroke();
      } else if (s.k === "dot") {
        const r = s.r ?? 5;
        ctx.fillStyle = ink(s.c);
        ctx.beginPath(); ctx.arc(px(s.at[0]), py(s.at[1]), r, 0, Math.PI * 2); ctx.fill();
        // A ring in the background colour keeps markers legible where they sit on a curve
        if (r > 4) { ctx.strokeStyle = ink("#ffffff"); ctx.lineWidth = 2; ctx.stroke(); }
      } else if (s.k === "arrow") {
        const x1 = px(s.from[0]), y1 = py(s.from[1]), x2 = px(s.to[0]), y2 = py(s.to[1]);
        const angle = Math.atan2(y2 - y1, x2 - x1), head = Math.min(9, Math.hypot(x2 - x1, y2 - y1) / 2);
        ctx.strokeStyle = ctx.fillStyle = ink(s.c);
        ctx.lineWidth = 2;
        stroke(x1, y1, x2, y2);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
        ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
        ctx.fill();
        if (s.label) { ctx.font = `500 12px ${sans}`; ctx.fillText(s.label, x2 + 7, y2 - 6); }
      } else {
        ctx.fillStyle = ink(s.c ?? "#3f3f3b");
        ctx.font = s.size ? `500 ${s.size}px ${sans}` : `11px ${mono}`;
        ctx.textAlign = "center";
        ctx.fillText(s.text, px(s.at[0]), py(s.at[1]));
        ctx.textAlign = "start";
      }
    }
    for (const { at, quiet } of points) {
      if (quiet) continue;
      ctx.fillStyle = ink("#ffffff");
      ctx.strokeStyle = ink("#7a7a7a");
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(at[0]), py(at[1]), 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  });

  const place = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  /** What the pointer would take hold of: a curve, an axis, or neither. Whichever is closer wins, but a sticky point beats an axis. */
  function under(at: { x: number; y: number }, touch: boolean): { hit?: Hit; axis?: "x" | "y" } {
    const hit = nearest(drawn, shown, size, at.x, at.y), axis = stretches ? axisAt(shown, size, at.x, at.y, touch ? 22 : 14) : null;
    if (!hit || hit.d >= (touch ? 26 : 16)) return { axis: axis?.axis };
    if (!axis || hit.d <= axis.d + 4) return { hit };
    const s = scale(shown, size);
    return points.some((p) => Math.hypot(s.px(p.at[0]) - at.x, s.py(p.at[1]) - at.y) < (touch ? 14 : 10)) ? { hit } : { axis: axis.axis };
  }

  function press(e: React.PointerEvent) {
    if (!interactive) return;
    ref.current!.setPointerCapture(e.pointerId);
    const at = place(e), touch = e.pointerType !== "mouse";
    pointers.current.set(e.pointerId, at);
    setSettings(false);
    gesture.current = { kind: "pan" };
    if (!grid || !onViewChange || pointers.current.size > 1) return probe.current?.(null);

    // A press on a curve follows it, a press on an axis stretches it, and anything else moves the graph
    const { hit, axis } = under(at, touch);
    if (hit) {
      gesture.current = { kind: "trace", index: hit.index };
      return probe.current?.({ ...at, hold: hit.index, touch });
    }
    probe.current?.(null);
    if (!axis) return;
    const s = scale(shown, size), across = axis === "x";
    const p = across ? at.x : at.y, length = across ? size.width : size.height, value = across ? s.x(p) : s.y(p), zero = across ? s.px(0) : s.py(0);
    // The number that is grabbed stays under the pointer while 0, or an edge if 0 is off screen, stays put
    const anchorPx = zero >= 0 && zero <= length ? zero : p > length / 2 ? 0 : length;
    if (Math.abs(p - anchorPx) < 20) return;
    gesture.current = { kind: axis, anchorPx, anchor: across ? s.x(anchorPx) : s.y(anchorPx), value };
    setLit(axis);
  }

  function move(e: React.PointerEvent) {
    const next = place(e), previous = pointers.current.get(e.pointerId), touch = e.pointerType !== "mouse";
    if (!previous) {
      if (touch || !grid) return;
      const { hit, axis } = under(next, false);
      setLit(axis ?? null);
      ref.current!.style.cursor = !stretches ? "" : hit ? "crosshair" : axis === "x" ? "ew-resize" : axis === "y" ? "ns-resize" : "";
      return probe.current?.(axis ? null : next);
    }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1], g = gesture.current;
    pointers.current.set(e.pointerId, next);
    if (onRotate) return onRotate(next.x - previous.x, next.y - previous.y);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y), after = Math.hypot(next.x - other.x, next.y - other.y);
      if (after) zoom(before / after, (next.x + other.x) / 2 / size.width, (next.y + other.y) / 2 / size.height);
    } else if (g.kind === "trace") {
      probe.current?.({ ...next, hold: g.index, touch });
    } else if (g.kind === "pan") {
      const dx = ((next.x - previous.x) / size.width) * (shown.xMax - shown.xMin);
      const dy = ((next.y - previous.y) / size.height) * (shown.yMax - shown.yMin);
      onViewChange?.({ ...shown, xMin: shown.xMin - dx, xMax: shown.xMax - dx, yMin: shown.yMin + dy, yMax: shown.yMax + dy });
    } else {
      const across = g.kind === "x", length = across ? size.width : size.height;
      const unit = (g.value - g.anchor) / ((across ? next.x : next.y) - g.anchorPx), span = Math.abs(unit) * length;
      // Past the anchor the axis would flip over, so it stops there
      if (across ? !(unit > 0) : !(unit < 0)) return;
      if (span < 1e-5 || span > 1e7 || Math.abs((across ? next.x : next.y) - g.anchorPx) < 12) return;
      const w = shown.xMax - shown.xMin, h = shown.yMax - shown.yMin, start = g.anchor - g.anchorPx * unit;
      onViewChange?.(across
        ? { ...shown, xMin: start, xMax: start + span, ratio: ((shown.ratio ?? 1) * w) / span }
        : { ...shown, yMax: start, yMin: start - span, ratio: ((shown.ratio ?? 1) * span) / h });
    }
  }

  function release(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    // After a finger lifts, the point it found stays on show
    if (gesture.current.kind !== "trace") setLit(null);
    else if (e.pointerType === "mouse") probe.current?.(place(e));
    gesture.current = { kind: "pan" };
  }

  const axes = scale(shown, size);
  const button = home ? "grid h-11 w-11 place-items-center rounded-xl p-0 text-xl shadow-sm" : "h-9 w-9 p-0 text-lg";
  // On a phone the full-size graph leaves zooming to a pinch, so its buttons fit in one row
  const zoomer = home ? `${button} max-md:hidden` : button;
  return (
    <div className={home ? "relative h-full overflow-hidden bg-surface" : "card"}>
      <canvas ref={ref} className={`${className} block w-full ${interactive ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        onPointerLeave={(e) => { if (e.pointerType === "mouse" && !pointers.current.size) { probe.current?.(null); setLit(null); } }} />
      {stretches && lit && (
        <span className={`pointer-events-none absolute rounded-full bg-brand/20 ${lit === "x" ? "inset-x-0 h-6 -translate-y-1/2" : "inset-y-0 w-6 -translate-x-1/2"}`}
          style={lit === "x" ? { top: clamp(axes.py(0), 10, size.height - 12) } : { left: clamp(axes.px(0), 14, size.width - 22) }} />
      )}
      {grid && <Probe handle={probe} view={shown} size={size} shapes={drawn} points={points} />}
      {onViewChange && (
        <div className={`absolute flex gap-1.5 ${home ? "right-3 top-3 md:top-[5.25rem] md:flex-col" : "right-2 top-2"}`}>
          <button aria-label="Zoom in" className={zoomer} onClick={() => zoom(1 / 1.4)}>+</button>
          <button aria-label="Zoom out" className={zoomer} onClick={() => zoom(1.4)}>−</button>
          {home && <button aria-label="Back to the starting view" title="Back to the starting view" className={button} onClick={() => onViewChange(home)}><Icon name="home" /></button>}
          {home && <button aria-label="Axis settings" title="Axis settings" aria-expanded={settings} className={`${button} ${settings ? "text-brand" : ""}`} onClick={() => setSettings(!settings)}><Icon name="tune" /></button>}
          {tools}
          {settings && <div className="absolute right-0 top-[3.25rem] z-10 md:right-[3.25rem] md:top-0"><Settings view={shown} onChange={onViewChange} pi={pi} onPi={setPi} /></div>}
        </div>
      )}
    </div>
  );
}
