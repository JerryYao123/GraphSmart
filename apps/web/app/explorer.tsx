"use client";
import { useEffect, useState } from "react";
import type { Params, Preset, View } from "@graphsmart/shared";
import Stage from "./stage";

const defaults = (preset: Preset): Params => Object.fromEntries(preset.params.map((p) => [p.key, p.value]));

export default function Explorer({ preset }: { preset: Preset }) {
  const [params, setParams] = useState(() => defaults(preset));
  const [userView, setUserView] = useState<View | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const duration = preset.duration?.(params) ?? 0;

  useEffect(() => {
    if (!playing || !(duration > 0)) return;
    // Long processes are sped up and very short ones slowed down so they can be followed
    const rate = duration < 1.5 ? duration / 1.5 : Math.max(1, duration / 20);
    let last = performance.now(), frame = 0;
    const tick = (now: number) => {
      // The first frame can be stamped slightly before `last`
      const step = (Math.max(0, Math.min(now - last, 100)) / 1000) * rate;
      last = now;
      setT((old) => (old >= duration ? 0 : Math.min(old + step, duration)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  const time = Math.min(t, duration);
  const view = userView ?? (typeof preset.view === "function" ? preset.view(params) : preset.view);
  const scene = preset.build(params, time, view);
  const change = (key: string, value: number) => {
    setParams((old) => ({ ...old, [key]: value }));
    if (key !== "yaw" && key !== "pitch") setT(0);
  };

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{preset.group}</p>
        <h2 className="text-2xl font-bold md:text-3xl">{preset.name}</h2>
        <p className="mt-1 inline-block rounded-lg bg-white/5 px-3 py-1 font-mono text-sm text-amber-200">{preset.formula}</p>
        <p className="mt-2 text-slate-400">{preset.about}</p>
      </header>

      {/* The preset rebuilds with the on-screen bounds, so curves reach the edges */}
      <Stage view={view} equal={preset.equal} grid={preset.grid}
        shapes={(shown) => preset.build(params, time, shown).shapes}
        onViewChange={preset.rotate ? undefined : setUserView}
        onRotate={preset.rotate ? (dx, dy) => setParams((p) => ({
          ...p, yaw: ((p.yaw - dx * 0.5 + 540) % 360) - 180, pitch: Math.min(90, Math.max(5, p.pitch + dy * 0.5)),
        })) : undefined} />

      {duration > 0 && (
        <div className="flex items-center gap-3">
          <button className="w-24" onClick={() => setPlaying(!playing)}>{playing ? "⏸ Pause" : "▶ Play"}</button>
          <input type="range" aria-label="Time" min={0} max={duration} step="any" value={time}
            onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          <span className="w-20 text-right font-mono text-sm text-slate-400">{time.toFixed(2)} s</span>
        </div>
      )}

      {scene.stats && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {scene.stats.map(([label, value]) => (
            <div key={label} className="card p-3">
              <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
              <dd className="mt-1 font-mono text-lg text-sky-200">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {preset.params.length > 0 && (
        <div className="card p-4">
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {preset.params.map((p) => (
              <label key={p.key} className="block text-sm">
                <span className="flex justify-between gap-2">
                  <span className="text-slate-300">{p.label}</span>
                  <span className="font-mono text-sky-300">{Number(params[p.key].toFixed(3))}</span>
                </span>
                <input type="range" min={p.min} max={p.max} step={p.step} value={params[p.key]} onChange={(e) => change(p.key, Number(e.target.value))} />
              </label>
            ))}
          </div>
          <button className="mt-3" onClick={() => { setParams(defaults(preset)); setUserView(null); setT(0); }}>↺ Reset</button>
        </div>
      )}

      {scene.charts && (
        <div className="grid gap-4 md:grid-cols-2">
          {scene.charts.map((chart) => (
            <figure key={chart.title}>
              <figcaption className="mb-1 text-sm text-slate-400">{chart.title}</figcaption>
              <Stage view={chart.view} shapes={chart.shapes} className="h-52" />
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
