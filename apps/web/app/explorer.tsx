"use client";
import { useEffect, useState } from "react";
import type { Params, Preset, View } from "@graphsmart/shared";
import Stage from "./stage";

const defaults = (preset: Preset): Params => Object.fromEntries(preset.params.map((p) => [p.key, p.value]));

export default function Explorer({ preset, index, total }: { preset: Preset; index: number; total: number }) {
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
  const number = String(index + 1).padStart(2, "0");
  const change = (key: string, value: number) => {
    setParams((old) => ({ ...old, [key]: value }));
    if (key !== "yaw" && key !== "pitch") setT(0);
  };

  return (
    <article className="rise">
      <header>
        <p className="label">{preset.group} <span className="mx-1 text-neutral-300">/</span> No. {number} of {total}</p>
        <h1 className="mt-2 font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">{preset.name}</h1>
        <p className="mt-3 max-w-2xl font-serif text-lg leading-snug text-mute md:text-xl">{preset.about}</p>
        <p className="crop mt-5 inline-block px-4 py-2 font-mono text-[13px]">{preset.formula}</p>
      </header>

      <div className="mt-7 xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] xl:gap-8">
        <div>
          <figure>
            {/* The preset rebuilds with the on-screen bounds, so curves reach the edges */}
            <Stage view={view} equal={preset.equal} grid={preset.grid}
              shapes={(shown) => preset.build(params, time, shown).shapes}
              onViewChange={preset.rotate ? undefined : setUserView}
              onRotate={preset.rotate ? (dx, dy) => setParams((p) => ({
                ...p, yaw: ((p.yaw - dx * 0.5 + 540) % 360) - 180, pitch: Math.min(90, Math.max(5, p.pitch + dy * 0.5)),
              })) : undefined} />
            <figcaption className="label mt-2 flex justify-between gap-4">
              <span>Fig. {number}</span>
              <span className="text-right">{preset.rotate ? "Drag to rotate" : "Drag to pan · scroll or pinch to zoom"}</span>
            </figcaption>
          </figure>

          {duration > 0 && (
            <div className="mt-3 flex items-center gap-4">
              <button aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-ink! bg-ink! p-0! text-white! hover:bg-white! hover:text-ink!">
                <svg viewBox="0 0 12 12" className="h-3 w-3 fill-current" aria-hidden>
                  {playing ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M3 1l8 5-8 5z" />}
                </svg>
              </button>
              <input type="range" aria-label="Time" min={0} max={duration} step="any" value={time}
                onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
              <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-mute">{time.toFixed(2)} s</span>
            </div>
          )}
        </div>

        <aside className="mt-8 space-y-8 xl:mt-0">
          {scene.stats && (
            <section>
              <h2 className="kicker">Readout</h2>
              <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 xl:grid-cols-1">
                {scene.stats.map(([label, value]) => (
                  <div key={label} className="border-b border-rule py-3">
                    <dt className="label">{label}</dt>
                    <dd className="mt-0.5 font-serif text-2xl leading-tight tabular-nums lining-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {preset.params.length > 0 && (
            <section>
              <h2 className="kicker">Controls</h2>
              <div className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2 xl:grid-cols-1">
                {preset.params.map((p) => (
                  <label key={p.key} className="block">
                    <span className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span>{p.label}</span>
                      <span className="font-mono text-xs tabular-nums">{Number(params[p.key].toFixed(3))}</span>
                    </span>
                    <input type="range" min={p.min} max={p.max} step={p.step} value={params[p.key]} onChange={(e) => change(p.key, Number(e.target.value))} />
                  </label>
                ))}
              </div>
              <button className="mt-3" onClick={() => { setParams(defaults(preset)); setUserView(null); setT(0); }}>Reset</button>
            </section>
          )}
        </aside>
      </div>

      {scene.charts && (
        <section className="mt-10">
          <h2 className="kicker">Over time</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {scene.charts.map((chart) => (
              <figure key={chart.title}>
                <Stage view={chart.view} shapes={chart.shapes} className="h-52" />
                <figcaption className="label mt-2">{chart.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
