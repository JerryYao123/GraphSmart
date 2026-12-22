"use client";
import { useEffect, useState } from "react";
import { mathPresets } from "@graphsmart/math-engine/catalog";
import { physicsPresets } from "@graphsmart/physics-engine/catalog";
import type { Preset } from "@graphsmart/shared";
import Explorer from "./explorer";
import Plotter from "./plotter";
import DataTool from "./data-tool";

const libraries: Record<string, Preset[]> = { math: mathPresets, physics: physicsPresets };
const sections = [["math", "Math"], ["physics", "Physics"], ["plot", "Plotter"], ["data", "Data"]] as const;

export default function Home() {
  // The address after # is "section" or "section/preset", so any graph can be linked to
  const [route, setRoute] = useState("");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const read = () => { setRoute(location.hash.slice(1)); setMenu(false); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  const [section = "", id] = route.split("/");
  const library = libraries[section];
  const preset = library?.find((p) => p.id === id) ?? library?.[0];
  const matches = library?.filter((p) => `${p.name} ${p.group} ${p.formula}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <main className="mx-auto max-w-7xl p-4">
      <nav className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <a href="#" className="bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 bg-clip-text text-2xl font-extrabold text-transparent">GraphSmart</a>
        <div className="card flex gap-1 p-1">
          {sections.map(([key, label]) => (
            <a key={key} href={`#${key}`} onClick={() => setQuery("")} aria-current={section === key ? "page" : undefined}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${section === key ? "bg-gradient-to-r from-sky-500 to-violet-500 text-white" : "text-slate-300 hover:bg-white/10"}`}>
              {label}
            </a>
          ))}
        </div>
      </nav>

      {library && preset ? (
        <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
          <aside>
            <button className="mb-2 w-full lg:hidden" onClick={() => setMenu(!menu)}>☰ {menu ? "Hide topics" : "Browse topics"}</button>
            <div className={`card p-3 lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto ${menu ? "" : "hidden"}`}>
              <input className="field" type="search" placeholder={`Search ${library.length} topics`} value={query} onChange={(e) => setQuery(e.target.value)} />
              {[...new Set(matches!.map((p) => p.group))].map((group) => (
                <div key={group}>
                  <h3 className="mb-1 mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">{group}</h3>
                  {matches!.filter((p) => p.group === group).map((p) => (
                    <a key={p.id} href={`#${section}/${p.id}`} aria-current={p === preset ? "true" : undefined}
                      className={`block rounded-lg px-2 py-1.5 text-sm ${p === preset ? "bg-sky-500/20 text-sky-200" : "text-slate-300 hover:bg-white/5"}`}>
                      {p.name}
                    </a>
                  ))}
                </div>
              ))}
              {!matches!.length && <p className="mt-3 text-sm text-slate-500">No topics match.</p>}
            </div>
          </aside>
          <Explorer key={`${section}/${preset.id}`} preset={preset} />
        </div>
      ) : section === "plot" ? <Plotter /> : section === "data" ? <DataTool /> : (
        <div className="py-10 text-center">
          <h1 className="text-4xl font-extrabold md:text-6xl">
            See math and physics <span className="bg-gradient-to-r from-sky-400 to-pink-400 bg-clip-text text-transparent">move</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-400">From number lines to Fourier series, from d = v·t to relativity. Pick a topic, drag the sliders and watch.</p>
          <div className="mt-10 grid gap-4 text-left sm:grid-cols-2">
            {[
              ["math", "📈 Math", `${mathPresets.length} graphs, from elementary to beyond calculus`],
              ["physics", "🚀 Physics", `${physicsPresets.length} simulations: motion, friction, drag, waves and more`],
              ["plot", "✏️ Free plotter", "Type any equation or inequality"],
              ["data", "📊 Data analysis", "Statistics and best-fit lines"],
            ].map(([key, title, text]) => (
              <a key={key} href={`#${key}`} className="card p-6 transition hover:-translate-y-1 hover:border-sky-400/60">
                <h2 className="text-xl font-bold">{title}</h2>
                <p className="mt-1 text-slate-400">{text}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
