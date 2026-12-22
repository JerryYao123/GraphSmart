"use client";
import { useEffect, useRef, useState } from "react";
import { niceStep, sample, type Fn } from "@graphsmart/math-engine";

export interface View { xMin: number; xMax: number; yMin: number; yMax: number }
export interface Curve { color: string; points?: { x: number; y: number }[]; fn?: Fn }
interface Props {
  view: View;
  curves: Curve[];
  dots?: { x: number; y: number }[];
  onViewChange?: (view: View) => void;
}

export default function Plot({ view, curves, dots = [], onViewChange }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  // Zoom around a point given as a fraction of the canvas
  function zoom(factor: number, fx = 0.5, fy = 0.5) {
    const w = view.xMax - view.xMin, h = view.yMax - view.yMin;
    if ((factor < 1 && w < 1e-6) || (factor > 1 && w > 1e9)) return;
    const x = view.xMin + fx * w, y = view.yMax - fy * h;
    onViewChange?.({
      xMin: x - fx * w * factor, xMax: x + (1 - fx) * w * factor,
      yMin: y - (1 - fy) * h * factor, yMax: y + fy * h * factor,
    });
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
    const { xMin, xMax, yMin, yMax } = view;
    const px = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
    const py = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;
    const line = (x1: number, y1: number, x2: number, y2: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };
    const label = (n: number) => String(Number(n.toPrecision(6)));
    const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);

    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#64748b";
    const xStep = niceStep(xMax - xMin), yStep = niceStep(yMax - yMin);
    for (let i = Math.ceil(xMin / xStep); i <= xMax / xStep; i++) {
      line(px(i * xStep), 0, px(i * xStep), height, i ? "#e2e8f0" : "#475569");
      ctx.fillText(label(i * xStep), px(i * xStep) + 3, clamp(py(0) + 12, height - 4));
    }
    for (let i = Math.ceil(yMin / yStep); i <= yMax / yStep; i++) {
      line(0, py(i * yStep), width, py(i * yStep), i ? "#e2e8f0" : "#475569");
      if (i) ctx.fillText(label(i * yStep), clamp(px(0) + 4, width - 30), py(i * yStep) - 3);
    }

    ctx.lineWidth = 2;
    for (const curve of curves) {
      const points = curve.points ?? sample(curve.fn!, xMin, xMax, Math.ceil(width * 2));
      ctx.strokeStyle = curve.color;
      ctx.beginPath();
      let lastY: number | null = null;
      for (const { x, y } of points) {
        if (!Number.isFinite(y)) { lastY = null; continue; }
        const sy = py(y);
        // Break the line at jumps such as the asymptotes of tan(x)
        if (lastY === null || Math.abs(sy - lastY) > height) ctx.moveTo(px(x), sy);
        else ctx.lineTo(px(x), sy);
        lastY = sy;
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#dc2626";
    for (const d of dots) {
      ctx.beginPath(); ctx.arc(px(d.x), py(d.y), 4, 0, Math.PI * 2); ctx.fill();
    }
  }, [view, curves, dots, size]);

  function move(e: React.PointerEvent) {
    const previous = pointers.current.get(e.pointerId);
    if (!previous || !onViewChange) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, next);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      const box = ref.current!.getBoundingClientRect();
      if (after) zoom(before / after, ((next.x + other.x) / 2 - box.left) / box.width, ((next.y + other.y) / 2 - box.top) / box.height);
    } else {
      const dx = ((next.x - previous.x) / size.width) * (view.xMax - view.xMin);
      const dy = ((next.y - previous.y) / size.height) * (view.yMax - view.yMin);
      onViewChange({ xMin: view.xMin - dx, xMax: view.xMax - dx, yMin: view.yMin + dy, yMax: view.yMax + dy });
    }
  }
  const release = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  return (
    <div>
      <canvas ref={ref}
        className={`h-[60vh] min-h-72 w-full rounded border border-slate-300 bg-white ${onViewChange ? "touch-none" : ""}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release} />
      {onViewChange && (
        <div className="mt-2 flex gap-2">
          <button onClick={() => zoom(1 / 1.5)}>Zoom in</button>
          <button onClick={() => zoom(1.5)}>Zoom out</button>
        </div>
      )}
    </div>
  );
}
