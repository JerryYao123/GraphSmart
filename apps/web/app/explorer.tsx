"use client";
import { useEffect, useState } from "react";
import type { Params, Preset, View } from "@graphsmart/shared";
import { formulas } from "@graphsmart/shared/formulas";
import Stage from "./stage";
import Tex from "./tex";
import { Chip, Icon, Slider } from "./ui";

const defaults = (preset: Preset): Params => Object.fromEntries(preset.params.map((p) => [p.key, p.value]));

export default function Explorer({ preset, index, total, starred, onStar }: {
  preset: Preset; index: number; total: number; starred: boolean; onStar: () => void;
}) {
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
    <article className="rise">
      <header>
        <div className="flex items-center gap-2.5">
          <Chip group={preset.group} />
          <span className="label">{index + 1} of {total}</span>
          <button aria-pressed={starred} onClick={onStar} className={`ml-auto flex items-center gap-1.5 ${starred ? "text-brand" : ""}`}>
            <Icon name="star" filled={starred} className="h-4 w-4" />{starred ? "Starred" : "Star"}
          </button>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{preset.name}</h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-mute">{preset.about}</p>
        <p className="mt-4 inline-block max-w-full overflow-x-auto overflow-y-hidden rounded-xl bg-wash px-4 py-2.5 text-lg">
          {formulas[preset.id] ? <Tex tex={formulas[preset.id]} plain={preset.formula} /> : <span className="text-base">{preset.formula}</span>}
        </p>
      </header>

      <div className="mt-5 xl:grid xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-4">
        <div>
          <figure>
            {/* The preset rebuilds with the on-screen bounds, so curves reach the edges */}
            <Stage view={view} equal={preset.equal} grid={preset.grid} className="h-[58vh] min-h-80"
              shapes={(shown) => preset.build(params, time, shown).shapes}
              onViewChange={preset.rotate ? undefined : setUserView}
              onRotate={preset.rotate ? (dx, dy) => setParams((p) => ({
                ...p, yaw: ((p.yaw - dx * 0.5 + 540) % 360) - 180, pitch: Math.min(90, Math.max(5, p.pitch + dy * 0.5)),
              })) : undefined} />
            <figcaption className="label mt-2">{preset.rotate ? "Drag to rotate" : preset.grid === false ? "Drag to pan, scroll or pinch to zoom" : "Drag to pan, drag an axis to stretch it, scroll or pinch to zoom"}</figcaption>
          </figure>

          {duration > 0 && (
            <div className="card mt-3 flex items-center gap-4 px-4 py-2.5">
              <button aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}
                className="primary grid h-9 w-9 shrink-0 place-items-center rounded-full p-0">
                <svg viewBox="0 0 12 12" className="h-3 w-3 fill-current" aria-hidden>
                  {playing ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M3 1l8 5-8 5z" />}
                </svg>
              </button>
              <Slider aria-label="Time" min={0} max={duration} step="any" value={time}
                onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
              <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-mute">{time.toFixed(2)} s</span>
            </div>
          )}
        </div>

        <aside className="mt-4 space-y-4 xl:mt-0">
          {scene.stats && (
            <section className="card p-5">
              <h2 className="kicker">Readout</h2>
              <dl className="mt-1 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-1">
                {scene.stats.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3 border-b border-rule py-2.5">
                    <dt className="label">{label}</dt>
                    <dd className="text-right text-lg font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {preset.params.length > 0 && (
            <section className="card p-5">
              <h2 className="kicker">Controls</h2>
              <div className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2 xl:grid-cols-1">
                {preset.params.map((p) => (
                  <label key={p.key} className="block">
                    <span className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span>{p.label}</span>
                      <span className="font-mono text-xs tabular-nums">{Number(params[p.key].toFixed(3))}</span>
                    </span>
                    <Slider min={p.min} max={p.max} step={p.step} value={params[p.key]} onChange={(e) => change(p.key, Number(e.target.value))} />
                  </label>
                ))}
              </div>
              <button className="mt-3" onClick={() => { setParams(defaults(preset)); setUserView(null); setT(0); }}>Reset</button>
            </section>
          )}
        </aside>
      </div>

      {scene.charts && (
        <section className="mt-6">
          <h2 className="kicker">Over time</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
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
