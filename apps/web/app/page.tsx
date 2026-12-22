"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { mathPresets } from "@graphsmart/math-engine/catalog";
import { physicsPresets } from "@graphsmart/physics-engine/catalog";
import { angleLabel, exactTrig } from "@graphsmart/math-engine/trig";
import type { Preset, View } from "@graphsmart/shared";
import Explorer from "./explorer";
import DataTool from "./data-tool";
import TrigTool from "./trig-tool";
import Stage from "./stage";
import Search, { type Entry } from "./search";
import Install from "./install";
import { toggleTheme, useDark } from "./theme";
import { Chip, Icon, Logo } from "./ui";

const Scan = dynamic(() => import("./scan"), { ssr: false });
const Plotter = dynamic(() => import("./plotter"), { ssr: false });
const Robotics = dynamic(() => import("./robotics"), { ssr: false });
const Stocks = dynamic(() => import("./stocks"), { ssr: false });
const Imposter = dynamic(() => import("./imposter"), { ssr: false });
const Calculator = dynamic(() => import("./calculator"), { ssr: false });

const libraries: Record<string, Preset[]> = { math: mathPresets, physics: physicsPresets };
const sections = [["math", "Math"], ["physics", "Physics"], ["plot", "Plotter"], ["calc", "Calculator"], ["trig", "Speed Trig"], ["scan", "Scan"], ["data", "Data"], ["robotics", "Robotics"]] as const;
// Eight names have to fit across a phone
const short: Record<string, string> = { calc: "Calc", trig: "Trig", robotics: "Robots" };
const featured = ["math/unit-circle", "physics/drag-projectile", "math/riemann", "physics/incline", "math/fourier", "physics/orbit"];
const favoritesKey = "graphsmart.favorites";

const entries: Entry[] = [
  { path: "math", name: "Math", detail: `${mathPresets.length} graphs, elementary school to beyond calculus`, icon: "math" },
  { path: "physics", name: "Physics", detail: `${physicsPresets.length} simulations`, icon: "physics" },
  { path: "plot", name: "Plotter", detail: "Draw any equation or inequality", icon: "plot" },
  { path: "calc", name: "Calculator", detail: "Scientific, in degrees or radians, with exact answers", icon: "calc" },
  { path: "trig", name: "Speed Trig", detail: "Unit-circle values against the clock", icon: "trig" },
  { path: "scan", name: "Homework scanner", detail: "Take a photo of a problem and learn how to solve it", icon: "scan" },
  { path: "data", name: "Data", detail: "Statistics and a line of best fit", icon: "data" },
  { path: "robotics/skills", name: "VEX World Skills", detail: "Live V5 standings, middle and high school", icon: "robotics" },
  { path: "robotics/live", name: "VEX livestreams", detail: "V5 events on today, coming up, and replays", icon: "robotics" },
  { path: "robotics/events", name: "VEX events", detail: "V5 competitions around the world", icon: "robotics" },
  ...(["math", "physics"] as const).flatMap((key) => libraries[key].map((p): Entry => ({ path: `${key}/${p.id}`, name: p.name, detail: p.formula, group: p.group, icon: key }))),
];
const topic = (path: string) => entries.find((e) => e.path === path);

/** An equation from a link such as #plot/y%20%3D%20x. */
function decode(text = "") {
  try {
    return decodeURIComponent(text);
  } catch {
    return "";
  }
}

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
    <figure className="relative">
      <Stage view={view} equal grid={false} className="h-72 sm:h-96" shapes={ripple.build({ a: 1, ...angle }, 0, view).shapes}
        onRotate={mouse ? (dx, dy) => setAngle((a) => ({ yaw: a.yaw - dx * 0.5, pitch: Math.min(90, Math.max(5, a.pitch + dy * 0.5)) })) : undefined} />
      <figcaption className="label pointer-events-none absolute inset-x-4 bottom-3 flex items-center justify-between gap-4">
        <span className="font-mono text-xs">{ripple.formula}</span>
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
    <a href="#trig" className="glow group relative flex min-h-80 flex-col justify-between overflow-hidden rounded-xl p-6 text-white shadow-sm">
      <div>
        <span className="chip bg-white text-[#6633ee]">Important for Precalculus class</span>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight">Speed Trig</h2>
        <p className="mt-1 text-sm text-white/85">Every unit-circle value, against a 60-second clock.</p>
      </div>
      <p key={i} className="py-5 text-4xl font-semibold tracking-tight">
        <span className="rise block">{fn}({angleLabel(degrees, "rad")})</span>
        <span className="reveal mt-1 block">= {exactTrig(fn, degrees).text}</span>
      </p>
      <span className="self-start rounded-lg bg-white px-4 py-2 text-sm font-medium text-[#0a0a0a] transition group-hover:bg-white/90">Start drilling</span>
    </a>
  );
}

function TopicRow({ entry }: { entry: Entry }) {
  return (
    <a href={`#${entry.path}`} className="group flex items-center gap-4 border-t border-rule px-5 py-3 transition-colors hover:bg-wash">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-brand">{entry.name}</span>
        <span className="block truncate font-mono text-xs text-mute">{entry.detail}</span>
      </span>
      {entry.group && <Chip group={entry.group} />}
      <Icon name="next" className="h-4 w-4 text-neutral-400 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

/** Every topic on the front page, by subject and level. */
function Browse() {
  const [subject, setSubject] = useState<"math" | "physics">("math");
  const [group, setGroup] = useState("");
  const groups = [...new Set(libraries[subject].map((p) => p.group))];
  const rows = group
    ? entries.filter((e) => e.group === group && e.path.startsWith(`${subject}/`))
    : featured.filter((path) => path.startsWith(`${subject}/`)).map((path) => topic(path)!);

  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="segments">
          {(["math", "physics"] as const).map((key) => (
            <button key={key} aria-pressed={subject === key} onClick={() => { setSubject(key); setGroup(""); }}>{key === "math" ? "Math" : "Physics"}</button>
          ))}
        </div>
        <div className="segments min-w-0">
          {["", ...groups].map((g) => <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>{g || "Start here"}</button>)}
        </div>
        <a href={`#${subject}`} className="ml-auto text-sm font-medium text-brand hover:underline">All {libraries[subject].length} topics</a>
      </div>
      <div key={subject + group} className="rise">{rows.map((e) => <TopicRow key={e.path} entry={e} />)}</div>
    </section>
  );
}

export default function Home() {
  // The address after # is "section" or "section/preset", so any figure can be linked to
  const [route, setRoute] = useState("");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [mac, setMac] = useState(true);
  const dark = useDark();
  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0c0c0e" : "#ffffff"); }, [dark]);
  const closeSearch = useCallback(() => setSearching(false), []);

  useEffect(() => {
    const read = () => { setRoute(location.hash.slice(1)); setMenu(false); };
    const changed = () => { read(); scrollTo(0, 0); };
    const shortcut = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k" || (e.target as HTMLElement).closest?.("[role=dialog]")) return;
      e.preventDefault();
      setSearching(true);
    };
    read();
    setMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
    try {
      const saved = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
      if (Array.isArray(saved)) setFavorites(saved.filter(topic));
    } catch { /* favorites just start empty */ }
    addEventListener("hashchange", changed);
    addEventListener("keydown", shortcut);
    // Keeps a copy of the site on the device, so it opens without a connection
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("sw.js").catch(() => {});
    // Fetched early so these two also work offline before they have ever been opened
    navigator.serviceWorker?.ready.then(() => setTimeout(() => { import("./plotter"); import("./calculator"); }, 2500));
    return () => {
      removeEventListener("hashchange", changed);
      removeEventListener("keydown", shortcut);
    };
  }, []);

  function star(path: string) {
    const next = favorites.includes(path) ? favorites.filter((f) => f !== path) : [...favorites, path];
    setFavorites(next);
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
    } catch { /* still starred for this visit */ }
  }

  const [section = "", id] = route.split("/");
  const plot = section === "plot" ? decode(id) : "";
  const library = libraries[section];
  const preset = library?.find((p) => p.id === id) ?? library?.[0];
  const index = library && preset ? library.indexOf(preset) : -1;
  const path = preset ? `${section}/${preset.id}` : "";
  const matches = library?.filter((p) => `${p.name} ${p.group} ${p.formula}`.toLowerCase().includes(query.toLowerCase()));
  const title = preset?.name ?? sections.find(([key]) => key === section)?.[1];

  useEffect(() => {
    document.title = title ? `${title} — GraphSmart` : "GraphSmart";
  }, [title]);

  // Left and right arrows flip through topics, unless a slider or text box is in use
  useEffect(() => {
    if (!library) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea, dialog")) return;
      const next = library[index + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0)];
      if (next && next !== preset) location.hash = `${section}/${next.id}`;
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-5 md:pb-0">
      <header className="sticky top-3 z-30 mt-3 flex h-14 items-center gap-3 rounded-2xl border lg:gap-6 border-rule bg-surface/85 pl-4 pr-3 shadow-sm backdrop-blur-lg">
        <a href="#" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><Logo /><span className="md:max-[870px]:hidden">GraphSmart</span></a>
        <nav className="hidden md:flex lg:gap-1">
          {sections.map(([key, label]) => (
            <a key={key} href={`#${key}`} onClick={() => setQuery("")} aria-current={section === key ? "page" : undefined}
              className={`rounded-lg px-2 py-1.5 text-sm font-medium transition-colors lg:px-3 ${section === key ? "bg-tint text-brand" : "text-mute hover:bg-wash hover:text-ink"}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex gap-2">
          <button aria-label={dark ? "Use light mode" : "Use dark mode"} className="grid h-9 w-9 place-items-center p-0" onClick={toggleTheme}><Icon name={dark ? "sun" : "moon"} /></button>
          <button aria-label="Search" className="grid h-9 w-9 place-items-center p-0" onClick={() => setSearching(true)}><Icon name="search" /></button>
        </div>
      </header>

      <main className="flex-1">
        {library && preset ? (
          <div className="grid gap-x-8 gap-y-5 py-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <aside>
              <button className="w-full py-2.5 lg:hidden" onClick={() => setMenu(!menu)}>{menu ? "Hide topics" : `Browse all ${library.length} topics`}</button>
              <div className={`mt-3 lg:sticky lg:top-20 lg:mt-0 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:p-1 ${menu ? "" : "hidden"}`}>
                <input className="field" type="search" aria-label="Filter topics" placeholder={`Filter ${library.length} topics`} value={query} onChange={(e) => setQuery(e.target.value)} />
                {[...new Set(matches!.map((p) => p.group))].map((group) => (
                  <div key={group} className="mt-5">
                    <h3 className="mb-1.5 px-1"><Chip group={group} /></h3>
                    {matches!.filter((p) => p.group === group).map((p) => (
                      <a key={p.id} href={`#${section}/${p.id}`} aria-current={p === preset ? "true" : undefined}
                        className={`block rounded-lg px-2.5 py-1.5 text-sm leading-snug transition-colors ${p === preset ? "bg-tint font-medium text-brand" : "text-mute hover:bg-wash hover:text-ink"}`}>
                        {p.name}
                      </a>
                    ))}
                  </div>
                ))}
                {!matches!.length && <p className="mt-4 text-sm text-mute">No topics match.</p>}
              </div>
            </aside>

            <div className="min-w-0">
              <Explorer key={path} preset={preset} index={index} total={library.length} starred={favorites.includes(path)} onStar={() => star(path)} />
              <nav className="mt-6 grid grid-cols-2 gap-3">
                {[library[index - 1], library[index + 1]].map((p, side) => p ? (
                  <a key={side} href={`#${section}/${p.id}`} className={`card p-4 transition-colors hover:bg-wash ${side ? "text-right" : ""}`}>
                    <span className="label block">{side ? "Next" : "Previous"}</span>
                    <span className="font-medium text-brand">{p.name}</span>
                  </a>
                ) : <span key={side} />)}
              </nav>
            </div>
          </div>
        ) : section === "trig" ? <TrigTool /> : section === "plot" ? <Plotter key={id} start={plot} /> : section === "calc" ? <Calculator /> : section === "imposter" ? <Imposter code={id} /> : section === "stocks" ? <Stocks /> : section === "robotics" ? <Robotics tab={id} /> : section === "scan" ? <Scan /> : section === "data" ? <DataTool /> : (
          <div className="rise space-y-4 pb-10">
            <section className="px-1 py-10 text-center sm:py-14">
              <h1 className="text-balance text-4xl font-semibold tracking-tight text-brand sm:text-5xl">What are we graphing today?</h1>
              <p className="mt-3 text-mute">{mathPresets.length + physicsPresets.length} math and physics figures you can move.</p>
              <div className="mx-auto mt-7 flex max-w-2xl flex-col gap-2.5 sm:flex-row">
                <button onClick={() => setSearching(true)} className="flex h-[50px] flex-none items-center gap-3 border-transparent sm:flex-1 bg-wash px-4 text-left text-base font-normal text-mute shadow-none hover:bg-rule">
                  <Icon name="search" />Search topics or formulas
                  <kbd className="ml-auto hidden rounded-md bg-rule px-1.5 py-0.5 font-sans text-xs font-medium sm:block">{mac ? "⌘K" : "Ctrl K"}</kbd>
                </button>
                <div className="grid grid-cols-2 divide-x divide-rule overflow-hidden rounded-lg border border-rule shadow-xs">
                  {(["math", "physics"] as const).map((key) => (
                    <a key={key} href={`#${key}`} className="flex h-12 items-center justify-center gap-2 px-5 font-medium transition-colors hover:bg-wash"><Icon name={key} />{key === "math" ? "Math" : "Physics"}</a>
                  ))}
                </div>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-[7fr_5fr]">
              <Lead />
              <TrigFeature />
            </div>

            <section className="card flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-tint text-brand"><Icon name="scan" className="h-6 w-6" /></span>
              <div className="min-w-48 flex-1">
                <h2 className="kicker">Homework scanner</h2>
                <p className="label">Take a photo of a problem. Get the steps, a hint, or your work checked.</p>
              </div>
              <a href="#scan" className="rounded-lg bg-[#6633ee] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#5424d6]">Scan a problem</a>
            </section>

            <section className="card flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-tint text-brand"><Icon name="robotics" className="h-6 w-6" /></span>
              <div className="min-w-48 flex-1">
                <h2 className="kicker">VEX V5 Robotics</h2>
                <p className="label">Live World Skills standings, events and livestreams for middle and high school.</p>
              </div>
              <a href="#robotics/live" className="button px-4 py-2">Livestreams</a>
              <a href="#robotics/skills" className="rounded-lg bg-[#6633ee] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#5424d6]">World Skills</a>
            </section>

            <Install />

            <section className="card">
              <h2 className="kicker px-5 pt-4">Favorites</h2>
              {favorites.length
                ? <div className="mt-3">{favorites.map((f) => <TopicRow key={f} entry={topic(f)!} />)}</div>
                : <p className="flex items-center gap-2 px-5 pb-5 pt-2 text-sm text-mute"><Icon name="star" className="h-4 w-4" />Star a topic to pin it here</p>}
            </section>

            <Browse />

            <div className="grid gap-4 sm:grid-cols-3">
              {entries.filter((e) => ["plot", "calc", "data"].includes(e.path)).map((e) => (
                <a key={e.path} href={`#${e.path}`} className="card flex items-center gap-4 p-5 transition-colors hover:bg-wash">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-tint text-brand"><Icon name={e.icon} /></span>
                  <span><span className="kicker block">{e.name}</span><span className="label">{e.detail}</span></span>
                </a>
              ))}
            </div>
          </div>
        )}
      </main>

      {section !== "plot" && section !== "calc" && <footer className="label flex flex-wrap justify-between gap-x-8 gap-y-1 border-t border-rule px-1 py-5">
        <span>Graphs and simulations run in your browser</span>
        <span className="flex gap-5">
          <a href="#stocks" className="flex items-center gap-1 hover:text-ink"><Icon name="lock" className="h-3.5 w-3.5" />Members</a>
          <a href="https://github.com/JerryYao123/GraphSmart" className="hover:text-ink">Source on GitHub</a>
        </span>
      </footer>}

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-8 border-t border-rule bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
        {sections.map(([key, label]) => (
          <a key={key} href={`#${key}`} onClick={() => setQuery("")} aria-current={section === key ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium min-[380px]:text-[11px] ${section === key ? "text-brand" : "text-mute"}`}>
            <Icon name={key} className="h-6 w-6" />{short[key] ?? label}
          </a>
        ))}
      </nav>

      <Search open={searching} onClose={closeSearch} entries={entries} start={8} />
    </div>
  );
}
