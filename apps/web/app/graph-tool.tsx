"use client";
import { useEffect, useMemo, useState } from "react";
import { parseEquation } from "@graphsmart/math-engine";
import Plot, { type Curve, type View } from "./plot";

const colors = ["#2563eb", "#dc2626", "#16a34a", "#9333ea", "#ea580c"];
const home: View = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const storageKey = "graphsmart.projects";
type Projects = Record<string, string[]>;

export default function GraphTool() {
  const [equations, setEquations] = useState(["y = x^2", "y = 2*sin(x)"]);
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

  const parsed = useMemo(() => equations.map((text, i) => {
    if (!text.trim()) return {};
    try {
      return { curve: { fn: parseEquation(text), color: colors[i % colors.length] } as Curve };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }), [equations]);
  const curves = useMemo(() => parsed.flatMap((p) => p.curve ?? []), [parsed]);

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
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      <div className="space-y-2">
        {equations.map((text, i) => (
          <div key={i}>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: colors[i % colors.length] }} />
              <input value={text} aria-label={`Equation ${i + 1}`} placeholder="y = x^2" spellCheck={false} autoCapitalize="off"
                onChange={(e) => setEquations(equations.map((old, j) => (j === i ? e.target.value : old)))} />
              <button aria-label={`Remove equation ${i + 1}`} onClick={() => setEquations(equations.filter((_, j) => j !== i))}>✕</button>
            </div>
            {parsed[i].error && <p className="text-sm text-red-600">{parsed[i].error}</p>}
          </div>
        ))}
        <div className="flex gap-2">
          <button onClick={() => setEquations([...equations, ""])}>Add equation</button>
          <button onClick={() => setView(home)}>Reset view</button>
        </div>

        <h2 className="pt-4 font-semibold">Saved projects</h2>
        <p className="text-sm text-slate-500">Saved in this browser only.</p>
        <form className="flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) store({ ...projects, [name.trim()]: equations });
        }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" />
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
        {message && <p className="text-sm text-red-600">{message}</p>}
      </div>
      <Plot view={view} curves={curves} onViewChange={setView} />
    </div>
  );
}
