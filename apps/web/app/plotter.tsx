"use client";
import { useEffect, useMemo, useState } from "react";
import { contour, relation, sliderNames } from "@graphsmart/math-engine";
import { curve, param, palette, type Shape, type View } from "@graphsmart/shared";
import Stage from "./stage";

const home: View = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const storageKey = "graphsmart.projects";
const examples = ["y = a*sin(b*x)", "x^2 + y^2 = 25", "r = 6*sin(4*theta)", "y > x^2 - 4", "sin(x) + sin(y) = 0.5", "y = floor(x)"];
type Projects = Record<string, string[]>;

function draw(item: ReturnType<typeof relation>, v: View, color: string): Shape[] {
  if (item.kind === "function") return [curve(item.fn, v.xMin, v.xMax, color, 1500)];
  if (item.kind === "polar") return [param((t) => { const r = item.r(t); return [r * Math.cos(t), r * Math.sin(t)]; }, 0, 12 * Math.PI, color, 4000)];
  const edge: Shape = { k: "segs", segs: contour(item.edge, v, 180), c: color };
  if (item.kind === "implicit") return [edge];
  // Shade inequalities with a fine hatch of short horizontal strokes
  const n = 90, dx = (v.xMax - v.xMin) / n, dy = (v.yMax - v.yMin) / n;
  const segs: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = v.xMin + (i + 0.5) * dx, y = v.yMin + (j + 0.5) * dy;
      if (item.test(x, y)) segs.push([x - dx / 2, y, x + dx / 2, y]);
    }
  return [{ k: "segs", segs, c: `${color}40`, w: 3 }, edge];
}

export default function Plotter() {
  const [equations, setEquations] = useState(["y = a*sin(x)", "x^2 + y^2 = 36"]);
  const [sliders, setSliders] = useState<Record<string, number>>({ a: 3 });
  const [view, setView] = useState(home);
  const [name, setName] = useState("");
  const [projects, setProjects] = useState<Projects>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      setProjects(JSON.parse(localStorage.getItem(storageKey) || "{}"));
    } catch {
      setMessage("Saved projects couldn't be read in this browser.");
    }
  }, []);

  const names = useMemo(() => [...new Set(equations.flatMap(sliderNames))].sort(), [equations]);
  const parsed = useMemo(() => {
    const values = Object.fromEntries(names.map((n) => [n, sliders[n] ?? 1]));
    return equations.map((text) => {
      if (!text.trim()) return {};
      try {
        return { item: relation(text, values) };
      } catch (e) {
        return { error: (e as Error).message };
      }
    });
  }, [equations, sliders, names]);

  function store(next: Projects) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setProjects(next);
      setMessage("");
    } catch {
      setMessage("This browser blocked saving.");
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold md:text-3xl">Free plotter</h2>
        <p className="text-slate-400">Type functions, curves like x² + y² = 25, polar r = …, or inequalities. Extra letters become sliders.</p>
      </header>
      <Stage view={view} equal onViewChange={setView}
        shapes={(shown) => parsed.flatMap((p, i) => (p.item ? draw(p.item, shown, palette[i % palette.length]) : []))} />

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="card space-y-2 p-4">
          {equations.map((text, i) => (
            <div key={i}>
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: palette[i % palette.length] }} />
                <input value={text} aria-label={`Equation ${i + 1}`} placeholder="y = x^2" spellCheck={false} autoCapitalize="off" className="field font-mono"
                  onChange={(e) => setEquations(equations.map((old, j) => (j === i ? e.target.value : old)))} />
                <button aria-label={`Remove equation ${i + 1}`} onClick={() => setEquations(equations.filter((_, j) => j !== i))}>✕</button>
              </div>
              {parsed[i].error && <p className="ml-6 text-sm text-rose-400">{parsed[i].error}</p>}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setEquations([...equations, ""])}>＋ Add equation</button>
            <button onClick={() => setView(home)}>Reset view</button>
          </div>
          {names.map((n) => (
            <label key={n} className="flex items-center gap-3 font-mono text-sm">
              <span className="w-20">{n} = {sliders[n] ?? 1}</span>
              <input type="range" min={-10} max={10} step={0.1} value={sliders[n] ?? 1} onChange={(e) => setSliders({ ...sliders, [n]: Number(e.target.value) })} />
            </label>
          ))}
          <p className="pt-2 text-xs text-slate-500">Try one:</p>
          <div className="flex flex-wrap gap-2">
            {examples.map((x) => <button key={x} className="font-mono text-xs!" onClick={() => setEquations([...equations.filter((e) => e.trim()), x])}>{x}</button>)}
          </div>
        </div>

        <div className="card space-y-2 p-4">
          <h3 className="font-semibold">Saved projects</h3>
          <p className="text-sm text-slate-500">Saved in this browser only.</p>
          <form className="flex gap-2" onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) store({ ...projects, [name.trim()]: equations });
          }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" className="field" />
            <button>Save</button>
          </form>
          {Object.keys(projects).map((key) => (
            <div key={key} className="flex gap-2">
              <button className="flex-1 text-left" onClick={() => { setEquations(projects[key]); setName(key); }}>{key}</button>
              <button aria-label={`Delete ${key}`} onClick={() => {
                if (!confirm(`Delete "${key}"?`)) return;
                const { [key]: _, ...rest } = projects;
                store(rest);
              }}>✕</button>
            </div>
          ))}
          {message && <p className="text-sm text-rose-400">{message}</p>}
        </div>
      </div>
    </div>
  );
}
