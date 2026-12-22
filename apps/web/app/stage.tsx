"use client";
import { useEffect, useRef, useState } from "react";
import { fmt, type Shape, type View } from "@graphsmart/shared";
import { niceStep } from "@graphsmart/math-engine";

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

export default function Stage({ view, shapes, equal, grid = true, className = "h-[52vh] min-h-72", onViewChange, onRotate }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const shown = fit(view, size.width, size.height, equal);
  const interactive = Boolean(onViewChange || onRotate);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(ref.current!);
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
    const { xMin, xMax, yMin, yMax } = shown;
    const px = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
    const py = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;
    const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
    const stroke = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };

    if (grid) {
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillStyle = "#64748b";
      ctx.lineWidth = 1;
      const xStep = niceStep(xMax - xMin, Math.max(3, width / 90)), yStep = niceStep(yMax - yMin, Math.max(3, height / 60));
      for (let i = Math.ceil(xMin / xStep); i <= xMax / xStep; i++) {
        ctx.strokeStyle = i ? "#94a3b81a" : "#94a3b880";
        stroke(px(i * xStep), 0, px(i * xStep), height);
        ctx.fillText(fmt(i * xStep, 6), px(i * xStep) + 3, clamp(py(0) + 13, height - 4));
      }
      for (let i = Math.ceil(yMin / yStep); i <= yMax / yStep; i++) {
        ctx.strokeStyle = i ? "#94a3b81a" : "#94a3b880";
        stroke(0, py(i * yStep), width, py(i * yStep));
        if (i) ctx.fillText(fmt(i * yStep, 6), clamp(px(0) + 4, width - 34), py(i * yStep) - 3);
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
        if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); }
        ctx.strokeStyle = s.c ?? "#38bdf8";
        ctx.lineWidth = s.w ?? 2.5;
        ctx.setLineDash(s.dash ? [6, 6] : []);
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = !s.fill && s.pts.length > 100 && ctx.lineWidth > 2 ? 10 : 0;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);
      } else if (s.k === "segs") {
        ctx.strokeStyle = s.c;
        ctx.lineWidth = s.w ?? 2;
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of s.segs) { ctx.moveTo(px(x1), py(y1)); ctx.lineTo(px(x2), py(y2)); }
        ctx.stroke();
      } else if (s.k === "dot") {
        ctx.fillStyle = ctx.shadowColor = s.c;
        ctx.shadowBlur = (s.r ?? 5) > 4 ? 12 : 0;
        ctx.beginPath(); ctx.arc(px(s.at[0]), py(s.at[1]), s.r ?? 5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (s.k === "arrow") {
        const x1 = px(s.from[0]), y1 = py(s.from[1]), x2 = px(s.to[0]), y2 = py(s.to[1]);
        const angle = Math.atan2(y2 - y1, x2 - x1), head = Math.min(10, Math.hypot(x2 - x1, y2 - y1) / 2);
        ctx.strokeStyle = ctx.fillStyle = s.c;
        ctx.lineWidth = 2.5;
        stroke(x1, y1, x2, y2);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle - 0.5), y2 - head * Math.sin(angle - 0.5));
        ctx.lineTo(x2 - head * Math.cos(angle + 0.5), y2 - head * Math.sin(angle + 0.5));
        ctx.fill();
        if (s.label) { ctx.font = "600 13px system-ui"; ctx.fillText(s.label, x2 + 6, y2 - 6); }
      } else {
        ctx.fillStyle = s.c ?? "#cbd5e1";
        ctx.font = `600 ${s.size ?? 12}px system-ui`;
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
    <div className="relative">
      <canvas ref={ref} className={`${className} w-full rounded-2xl border border-white/10 bg-slate-950/70 ${interactive ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          if (!interactive) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release} />
      {onViewChange && (
        <div className="absolute right-3 top-3 flex gap-1">
          <button aria-label="Zoom in" onClick={() => zoom(1 / 1.4)}>＋</button>
          <button aria-label="Zoom out" onClick={() => zoom(1.4)}>－</button>
        </div>
      )}
    </div>
  );
}
