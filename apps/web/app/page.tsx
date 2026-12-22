"use client";
import { useEffect, useState } from "react";
import { mathPresets } from "@graphsmart/math-engine/catalog";
import { physicsPresets } from "@graphsmart/physics-engine/catalog";
import { angleLabel, exactTrig } from "@graphsmart/math-engine/trig";
import type { Preset, View } from "@graphsmart/shared";
import Explorer from "./explorer";
import Plotter from "./plotter";
import DataTool from "./data-tool";
import TrigTool from "./trig-tool";
import Stage from "./stage";

const libraries: Record<string, Preset[]> = { math: mathPresets, physics: physicsPresets };
const sections = [["math", "Math"], ["physics", "Physics"], ["trig", "Speed Trig"], ["plot", "Plotter"], ["data", "Data"]] as const;
const total = mathPresets.length + physicsPresets.length;
const featured = ["math/unit-circle", "physics/drag-projectile", "math/riemann", "physics/incline", "math/fourier", "physics/orbit"]
  .map((path) => ({ path, preset: libraries[path.split("/")[0]].find((p) => p.id === path.split("/")[1])! }));

/** The front-page figure: a surface that turns slowly on its own. */
function Lead() {
  const ripple = mathPresets.find((p) => p.id === "ripple")!;
  const view = ripple.view as View;
  const [angle, setAngle] = useState({ yaw: 35, pitch: 28 });
  const [mouse, setMouse] = useState(false);

  useEffect(() => {
    // Dragging is offered for a mouse only, so the figure never traps a finger that is scrolling
    setMouse(matchMedia("(pointer: fine)").matches);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.max(0, Math.min(now - last, 100));
      last = now;
      setAngle((a) => ({ ...a, yaw: a.yaw + elapsed * 0.008 }));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <figure>
      <Stage view={view} equal grid={false} className="h-72 sm:h-[26rem]" shapes={ripple.build({ a: 1, ...angle }, 0, view).shapes}
        onRotate={mouse ? (dx, dy) => setAngle((a) => ({ yaw: a.yaw - dx * 0.5, pitch: Math.min(90, Math.max(5, a.pitch + dy * 0.5)) })) : undefined} />
      <figcaption className="label mt-2 flex justify-between gap-4">
        <span>Fig. 1 — {ripple.formula}</span>
        {mouse && <span>Drag to turn</span>}
      </figcaption>
    </figure>
  );
}

const samples = [["cot", 240], ["sec", 150], ["sin", 315], ["tan", 120], ["csc", 210], ["cos", 135]] as const;

/** Front-page feature for Speed Trig, cycling through sample questions. */
function TrigFeature() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setI((n) => (n + 1) % samples.length), 3400);
    return () => clearInterval(timer);
  }, []);
  const [fn, degrees] = samples[i];

  return (
    <a href="#trig" className="bleed group grid items-center gap-8 bg-ink py-10 text-white lg:grid-cols-[5fr_6fr] lg:py-14">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.08em]"><span className="bg-white px-1.5 py-0.5 text-ink">Important for Precalculus class</span></p>
        <h2 className="mt-4 font-serif text-5xl tracking-tight sm:text-6xl">Speed Trig</h2>
        <p className="mt-3 max-w-md font-serif text-xl leading-snug text-white/70">
          Every unit-circle value, until it is automatic. Type the exact answer, race a 60-second clock, and see each one drawn on the circle.
        </p>
        <p className="mt-7 inline-block border border-white px-5 py-2.5 text-sm font-medium transition-colors group-hover:bg-white group-hover:text-ink">Start drilling →</p>
      </div>
      <div className="border border-white/25 px-6 py-9 text-center sm:py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Can you beat the reveal?</p>
        <p key={i} className="mt-4 font-serif text-5xl tracking-tight sm:text-6xl">
          <span className="rise block">{fn}({angleLabel(degrees, "rad")})</span>
          <span className="reveal mt-2 block text-white/60">= <span className="text-white">{exactTrig(fn, degrees).text}</span></span>
        </p>
      </div>
    </a>
  );
}

export default function Home() {
  // The address after # is "section" or "section/preset", so any figure can be linked to
  const [route, setRoute] = useState("");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [date, setDate] = useState("");

  useEffect(() => {
    const read = () => { setRoute(location.hash.slice(1)); setMenu(false); };
    const changed = () => { read(); scrollTo(0, 0); };
    read();
    setDate(new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }));
    addEventListener("hashchange", changed);
    return () => removeEventListener("hashchange", changed);
  }, []);

  const [section = "", id] = route.split("/");
  const library = libraries[section];
  const preset = library?.find((p) => p.id === id) ?? library?.[0];
  const index = library && preset ? library.indexOf(preset) : -1;
  const matches = library?.filter((p) => `${p.name} ${p.group} ${p.formula}`.toLowerCase().includes(query.toLowerCase()));
  const title = preset?.name ?? sections.find(([key]) => key === section)?.[1];

  useEffect(() => {
    document.title = title ? `${title} — GraphSmart` : "GraphSmart";
  }, [title]);

  // Left and right arrows flip through topics, unless a slider or text box is in use
  useEffect(() => {
    if (!library) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea")) return;
      const next = library[index + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0)];
      if (next && next !== preset) location.hash = `${section}/${next.id}`;
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col border-rule px-4 sm:border-x sm:px-8">
      <header>
        <div className="bleed label hidden justify-between border-b border-rule py-2 sm:flex">
          <span>{date || "\u00a0"}</span>
          <span>{total} interactive figures</span>
        </div>
        <div className="bleed flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-b-[3px] border-double border-ink py-4">
          <a href="#" className="font-serif text-3xl font-semibold tracking-tight">Graph<em className="font-normal">Smart</em></a>
          <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm sm:gap-x-7">
            {sections.map(([key, label]) => (
              <a key={key} href={`#${key}`} onClick={() => setQuery("")} aria-current={section === key ? "page" : undefined}
                className={`border-b pb-0.5 transition-colors ${section === key ? "border-ink font-semibold" : "border-transparent text-mute hover:text-ink"}`}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {library && preset ? (
          <div className="grid gap-x-10 gap-y-6 py-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <aside>
              <button className="w-full lg:hidden" onClick={() => setMenu(!menu)}>{menu ? "Hide topics" : `Browse all ${library.length} topics`}</button>
              <div className={`mt-3 lg:sticky lg:top-6 lg:mt-0 lg:block lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-2 ${menu ? "" : "hidden"}`}>
                <input className="field text-sm!" type="search" aria-label="Search topics" placeholder={`Search ${library.length} topics`} value={query} onChange={(e) => setQuery(e.target.value)} />
                {[...new Set(matches!.map((p) => p.group))].map((group) => (
                  <div key={group} className="mt-6">
                    <h3 className="kicker mb-1">{group}</h3>
                    {matches!.filter((p) => p.group === group).map((p) => (
                      <a key={p.id} href={`#${section}/${p.id}`} aria-current={p === preset ? "true" : undefined}
                        className={`-ml-3 flex gap-3 border-l-2 py-1.5 pl-2.5 text-sm leading-snug transition-colors ${p === preset ? "border-ink font-semibold" : "border-transparent text-neutral-600 hover:text-ink"}`}>
                        <span className="pt-px font-mono text-[11px] font-normal tabular-nums text-neutral-400">{String(library.indexOf(p) + 1).padStart(2, "0")}</span>
                        {p.name}
                      </a>
                    ))}
                  </div>
                ))}
                {!matches!.length && <p className="mt-4 text-sm text-mute">No topics match.</p>}
                <p className="label mt-8 hidden lg:block">← → to flip through</p>
              </div>
            </aside>

            <div>
              <Explorer key={`${section}/${preset.id}`} preset={preset} index={index} total={library.length} />
              <nav className="mt-12 grid grid-cols-2 gap-6 border-t border-ink pt-4">
                {[library[index - 1], library[index + 1]].map((p, side) => (
                  <div key={side} className={side ? "text-right" : ""}>
                    {p && (
                      <a href={`#${section}/${p.id}`} className="group inline-block">
                        <span className="label">{side ? "Next →" : "← Previous"}</span>
                        <span className="block font-serif text-xl leading-tight group-hover:underline">{p.name}</span>
                      </a>
                    )}
                  </div>
                ))}
              </nav>
            </div>
          </div>
        ) : section === "trig" ? <TrigTool /> : section === "plot" ? <Plotter /> : section === "data" ? <DataTool /> : (
          <div className="rise">
            <section className="bleed grid items-center gap-10 border-b border-rule py-10 lg:grid-cols-[5fr_6fr] lg:py-16">
              <div>
                <p className="label">Interactive figures for math &amp; physics</p>
                <h1 className="mt-4 font-serif text-5xl leading-[0.98] tracking-tight sm:text-6xl xl:text-7xl">
                  See math and physics <em>move.</em>
                </h1>
                <p className="mt-5 max-w-md font-serif text-xl leading-snug text-mute">
                  From number lines to Fourier series, from d = v·t to relativity. Pick a topic, move a slider, and watch what changes.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a href="#math" className="border border-ink bg-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white hover:text-ink">Explore math →</a>
                  <a href="#physics" className="border border-ink/25 px-5 py-2.5 text-sm font-medium transition-colors hover:border-ink">Explore physics →</a>
                </div>
              </div>
              <Lead />
            </section>

            <TrigFeature />

            <section className="bleed border-b border-rule px-0! sm:px-0!">
              <div className="grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["math", "Math", `${mathPresets.length} graphs, from elementary school to beyond calculus.`],
                  ["physics", "Physics", `${physicsPresets.length} simulations: motion, friction, drag, waves and more.`],
                  ["plot", "Plotter", "Type any equation or inequality and see it drawn."],
                  ["data", "Data", "Summary statistics and a line of best fit."],
                ].map(([key, name, text], i) => (
                  <a key={key} href={`#${key}`} className="group bg-white p-6 transition-colors hover:bg-wash sm:p-8">
                    <p className="label">0{i + 1}</p>
                    <h2 className="mt-10 font-serif text-3xl tracking-tight">{name}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-mute">{text}</p>
                    <p className="mt-6 text-sm font-medium">Open <span className="inline-block transition-transform group-hover:translate-x-1">→</span></p>
                  </a>
                ))}
              </div>
            </section>

            <section className="py-12">
              <h2 className="kicker">Start here</h2>
              <ol className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
                {featured.map(({ path, preset: p }, i) => (
                  <li key={path} className="border-b border-rule">
                    <a href={`#${path}`} className="group flex gap-5 py-5">
                      <span className="w-7 font-serif text-4xl leading-none text-neutral-300 transition-colors lining-nums group-hover:text-ink">{i + 1}</span>
                      <span>
                        <span className="label block">{p.group}</span>
                        <span className="mt-0.5 block font-serif text-xl leading-tight group-hover:underline">{p.name}</span>
                        <span className="mt-1.5 block font-mono text-xs text-mute">{p.formula}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </main>

      <footer className="bleed label flex flex-wrap justify-between gap-x-8 gap-y-1 border-t border-ink py-5">
        <span>GraphSmart</span>
        <span>Every calculation runs in your browser</span>
        <a href="https://github.com/JerryYao123/GraphSmart" className="hover:text-ink">Source on GitHub ↗</a>
      </footer>
    </div>
  );
}
