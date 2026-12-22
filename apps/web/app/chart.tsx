"use client";
import { useState } from "react";

export interface Line { name: string; color: string; values: (number | null)[]; dashed?: boolean }

const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/** Lines over time. Pointing at the chart reads off that day. */
export default function Chart({ dates, lines, format, label }: { dates: string[]; lines: Line[]; format: (n: number) => string; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  const low = Math.min(...all), high = Math.max(...all), pad = (high - low || high || 1) * 0.06, bottom = low - pad, span = high - low + 2 * pad;
  const last = dates.length - 1, i = Math.min(at ?? last, last);
  const y = (v: number) => 100 - (100 * (v - bottom)) / span;
  const path = (values: (number | null)[]) => values.map((v, j) => (v === null ? "" : `${j && values[j - 1] !== null ? "L" : "M"}${((100 * j) / (last || 1)).toFixed(3)} ${y(v).toFixed(3)}`)).join("");
  const point = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * last));
  };

  return (
    <figure>
      <figcaption className="flex min-h-6 flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
        <span className="tabular-nums">{day(dates[i])}</span>
        {lines.map((l) => <span key={l.name} className="flex items-center gap-1.5"><span className="w-4 border-t-2" style={{ borderColor: l.color, borderStyle: l.dashed ? "dashed" : "solid" }} />{l.name} <b className="font-semibold tabular-nums text-ink">{l.values[i] === null ? "–" : format(l.values[i]!)}</b></span>)}
      </figcaption>
      <div className="relative mt-2 h-56 touch-pan-y sm:h-72" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={label}>
          {[high, (high + low) / 2, low].map((v) => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} stroke="var(--rule)" vectorEffect="non-scaling-stroke" />)}
          {lines.map((l) => <path key={l.name} d={path(l.values)} fill="none" stroke={l.color} strokeWidth={l.dashed ? 1.5 : 2.2} strokeDasharray={l.dashed ? "5 4" : undefined} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
          {at !== null && <line x1={(100 * i) / (last || 1)} x2={(100 * i) / (last || 1)} y1="0" y2="100" stroke="var(--mute)" vectorEffect="non-scaling-stroke" />}
        </svg>
        {[high, low].map((v) => <span key={v} className="pointer-events-none absolute left-0 rounded bg-surface/80 px-1 text-xs tabular-nums text-mute" style={{ top: `calc(${y(v)}% - 1.15rem)` }}>{format(v)}</span>)}
      </div>
      <div className="label mt-1 flex justify-between"><span>{day(dates[0])}</span><span>{day(dates[last])}</span></div>
    </figure>
  );
}
