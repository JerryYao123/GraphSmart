"use client";
import { useEffect, useRef, useState } from "react";
import { fmt, nightColour, type Shape, type View } from "@graphsmart/shared";
import { niceStep } from "@graphsmart/math-engine";
import { useDark } from "./theme";

interface Props {
  view: View;
  shapes: Shape[] | ((view: View) => Shape[]);
  equal?: boolean;
  grid?: boolean;
  className?: string;
  onViewChange?: (view: View) => void;
  onRotate?: (dx: number, dy: number) => void;
}

function fit(v: View, width: number, height: number, equal?: boolean): View {
  if (!equal || !width || !height) return v;
  const unit = Math.max((v.xMax - v.xMin) / width, (v.yMax - v.yMin) / height);
  const cx = (v.xMin + v.xMax) / 2, cy = (v.yMin + v.yMax) / 2;
  return { xMin: cx - (unit * width) / 2, xMax: cx + (unit * width) / 2, yMin: cy - (unit * height) / 2, yMax: cy + (unit * height) / 2 };
}

/** Mouse crosshair with a coordinate readout. Keeps its own state so the canvas isn't redrawn on every move. */
function Crosshair({ view }: { view: View }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const host = ref.current!.parentElement!;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = host.getBoundingClientRect();
      setAt({ x: e.clientX - box.left, y: e.clientY - box.top, w: box.width, h: box.height });
    };
    const leave = () => setAt(null);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 overflow-hidden">
      {at && (
        <>
          <span className="absolute inset-y-0 w-px bg-ink/15" style={{ left: at.x }} />
          <span className="absolute inset-x-0 h-px bg-ink/15" style={{ top: at.y }} />
          <span className="absolute bottom-2 left-2 rounded-md border border-rule bg-surface/90 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
            x {fmt(view.xMin + (at.x / at.w) * (view.xMax - view.xMin))} &nbsp; y {fmt(view.yMax - (at.y / at.h) * (view.yMax - view.yMin))}
          </span>
        </>
      )}
    </div>
  );
}

export default function Stage({ view, shapes, equal, grid = true, className = "h-[52vh] min-h-72", onViewChange, onRotate }: Props) {
  const dark = useDark();
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [, setFontsReady] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const shown = fit(view, size.width, size.height, equal);
  const interactive = Boolean(onViewChange || onRotate);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(ref.current!);
    // Canvas text can only use the web fonts once they have loaded
    document.fonts?.ready.then(() => setFontsReady(true));
    return () => observer.disconnect();
  }, []);

  // Zoom around a point given as a fraction of the canvas
  function zoom(factor: number, fx = 0.5, fy = 0.5) {
    const w = shown.xMax - shown.xMin, h = shown.yMax - shown.yMin;
    if ((factor < 1 && w < 1e-5) || (factor > 1 && w > 1e7)) return;
    const x = shown.xMin + fx * w, y = shown.yMax - fy * h;
    onViewChange?.({ xMin: x - fx * w * factor, xMax: x + (1 - fx) * w * factor, yMin: y - (1 - fy) * h * factor, yMax: y + fy * h * factor });
  }

  // A native listener is needed so the page doesn't scroll while zooming
  useEffect(() => {
    if (!onViewChange) return;
    const canvas = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = canvas.getBoundingClientRect();
      zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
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
    const sans = `${root.getPropertyValue("--font-geist") || "system-ui"}, sans-serif`;
    const { xMin, xMax, yMin, yMax } = shown;
    const px = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
    const py = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;
    const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
    const stroke = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };

    if (grid) {
      ctx.font = `10.5px ${mono}`;
      ctx.fillStyle = ink("#7a7a7a");
      ctx.lineWidth = 1;
      const xStep = niceStep(xMax - xMin, Math.max(3, width / 90)), yStep = niceStep(yMax - yMin, Math.max(3, height / 60));
      // Half-pixel offsets keep the hairlines crisp
      const snap = (n: number) => Math.round(n) + 0.5;
      for (let i = Math.ceil(xMin / xStep); i <= xMax / xStep; i++) {
        ctx.strokeStyle = ink(i ? "#14141412" : "#a3a3a3");
        stroke(snap(px(i * xStep)), 0, snap(px(i * xStep)), height);
        ctx.fillText(fmt(i * xStep, 6), px(i * xStep) + 4, clamp(py(0) + 13, height - 5));
      }
      for (let i = Math.ceil(yMin / yStep); i <= yMax / yStep; i++) {
        ctx.strokeStyle = ink(i ? "#14141412" : "#a3a3a3");
        stroke(0, snap(py(i * yStep)), width, snap(py(i * yStep)));
        if (i) ctx.fillText(fmt(i * yStep, 6), clamp(px(0) + 5, width - 36), py(i * yStep) - 4);
      }
    }

    for (const s of typeof shapes === "function" ? shapes(shown) : shapes) {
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
  });

  function move(e: React.PointerEvent) {
    const previous = pointers.current.get(e.pointerId);
    if (!previous) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, next);
    if (onRotate) return onRotate(next.x - previous.x, next.y - previous.y);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      const box = ref.current!.getBoundingClientRect();
      if (after) zoom(before / after, ((next.x + other.x) / 2 - box.left) / box.width, ((next.y + other.y) / 2 - box.top) / box.height);
    } else {
      const dx = ((next.x - previous.x) / size.width) * (shown.xMax - shown.xMin);
      const dy = ((next.y - previous.y) / size.height) * (shown.yMax - shown.yMin);
      onViewChange?.({ xMin: shown.xMin - dx, xMax: shown.xMax - dx, yMin: shown.yMin + dy, yMax: shown.yMax + dy });
    }
  }
  const release = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  return (
    <div className="card">
      <canvas ref={ref} className={`${className} block w-full ${interactive ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          if (!interactive) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release} />
      {onViewChange && grid && <Crosshair view={shown} />}
      {onViewChange && (
        <div className="absolute right-2 top-2 flex gap-1">
          <button aria-label="Zoom in" className="h-8 w-8 p-0! font-mono" onClick={() => zoom(1 / 1.4)}>+</button>
          <button aria-label="Zoom out" className="h-8 w-8 p-0! font-mono" onClick={() => zoom(1.4)}>−</button>
        </div>
      )}
    </div>
  );
}
