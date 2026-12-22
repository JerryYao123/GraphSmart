"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";
import { constant, drawable, relation, sliderNames } from "@graphsmart/math-engine";
import { features } from "@graphsmart/math-engine/features";
import { fromLatex, toLatex } from "@graphsmart/math-engine/latex";
import { fmt, nightColour, palette, type Pt, type View } from "@graphsmart/shared";
import Keypad from "./keypad";
import MathField from "./math-field";
import { draw } from "./plot";
import Stage from "./stage";
import Tex from "./tex";
import { useDark } from "./theme";
import { Icon, Slider } from "./ui";

const home: View = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const projectsKey = "graphsmart.projects", currentKey = "graphsmart.plot";
const examples = ["y = a*sin(b*x)", "x^2 + y^2 = 25", "r = 6*sin(4*theta)", "y > x^2 - 4", "sin(x) + sin(y) = 0.5", "y = floor(x)", "y = 5*e^(-x^2/8)", "y = (x^2-4)/(x-1)"];

interface Row { id: number; latex: string; colour: number; hidden?: boolean }
interface Work { rows: Omit<Row, "id">[]; sliders: Record<string, number> }
/** Projects saved before maths was typeset are plain lists of equations. */
type Projects = Record<string, string[] | Work>;

let nextId = 1;
const row = (latex: string, colour: number, hidden = false): Row => ({ id: nextId++, latex, colour, hidden });
const open = (saved: string[] | Work): { rows: Row[]; sliders: Record<string, number> } => Array.isArray(saved)
  ? { rows: saved.map((text, i) => row(toLatex(text), i)), sliders: {} }
  : { rows: saved.rows.map((r) => row(r.latex, r.colour, r.hidden)), sliders: saved.sliders };

function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

/** `start` is an equation from a link, shown instead of whatever was here last. */
export default function Plotter({ start }: { start: string }) {
  const [first] = useState(() => {
    if (drawable(start)) return open([start]);
    const last = load<Work>(currentKey);
    return last?.rows?.length ? open(last) : { ...open(["y = a*sin(x)", "x^2 + y^2 = 36"]), sliders: { a: 3 } };
  });
  const [rows, setRows] = useState<Row[]>(first.rows);
  const [sliders, setSliders] = useState<Record<string, number>>(first.sliders);
  const [active, setActive] = useState(0);
  const [view, setView] = useState(home);
  const [points, setPoints] = useState<{ at: Pt; label: string; rows: number[] }[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [graph, setGraph] = useState(true);
  const [panel, setPanel] = useState(true);
  const [keypad, setKeypad] = useState(false);
  const [drawer, setDrawer] = useState<"examples" | "saved" | null>(null);
  const [name, setName] = useState("");
  const [projects, setProjects] = useState<Projects>(() => load<Projects>(projectsKey) ?? {});
  const [message, setMessage] = useState("");
  const field = useRef<MathfieldElement | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const dark = useDark();
  const tint = (r: Row) => { const c = palette[r.colour % palette.length]; return dark ? nightColour(c) : c; };

  const read = useMemo(() => rows.map((r) => {
    try {
      return { text: fromLatex(r.latex), error: "" };
    } catch (e) {
      return { text: "", error: (e as Error).message };
    }
  }), [rows]);
  const names = useMemo(() => [...new Set(read.flatMap((r) => sliderNames(r.text)))].sort(), [read]);
  const results = useMemo(() => {
    const values = Object.fromEntries(names.map((n) => [n, sliders[n] ?? 1]));
    return read.map(({ text, error }) => {
      if (!text) return { error };
      try {
        const value = constant(text, values);
        return value === null ? { item: relation(text, values) } : { value };
      } catch (e) {
        return { error: (e as Error).message };
      }
    });
  }, [read, sliders, names]);

  // The sticky points take longer to find than the curves take to draw, so they wait for a pause
  useEffect(() => {
    const timer = setTimeout(() => {
      const shown = rows.flatMap((r, i) => { const { item } = results[i]; return item && !r.hidden ? [{ id: r.id, item }] : []; });
      // The graph can show a little more than was asked for, to fill its frame
      const w = (view.xMax - view.xMin) * 0.6, h = (view.yMax - view.yMin) * 0.6;
      setPoints(!graph || playing ? [] : features(shown.map((r) => r.item), { xMin: view.xMin - w, xMax: view.xMax + w, yMin: view.yMin - h, yMax: view.yMax + h }).map(({ at, label, of }) => ({ at, label, rows: of.map((i) => shown[i].id) })));
    }, 120);
    return () => clearTimeout(timer);
  }, [results, rows, view, graph, playing]);

  const work = (): Work => ({ rows: rows.filter((r) => r.latex).map(({ latex, colour, hidden }) => ({ latex, colour, hidden })), sliders: Object.fromEntries(names.map((n) => [n, sliders[n] ?? 1])) });
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(currentKey, JSON.stringify(work()));
      } catch { /* the graph just won't be here next time */ }
    }, 400);
    return () => clearTimeout(timer);
  });

  // A playing slider runs up and down its range
  useEffect(() => {
    if (!playing) return;
    let frame = 0, last = performance.now(), step = 1;
    const tick = (now: number) => {
      const moved = (Math.max(0, Math.min(now - last, 100)) / 1000) * 2.5;
      last = now;
      setSliders((old) => {
        const next = (old[playing] ?? 1) + step * moved;
        if (next >= 10) step = -1;
        if (next <= -10) step = 1;
        return { ...old, [playing]: Number(Math.min(10, Math.max(-10, next)).toFixed(3)) };
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const change = (id: number, part: Partial<Row>) => setRows((old) => old.map((r) => (r.id === id ? { ...r, ...part } : r)));
  const focusRow = (id?: number) => list.current?.querySelector<MathfieldElement>(`[data-row="${id}"] math-field`)?.focus();

  function add(latex = "", after?: number) {
    const fresh = row(latex, Math.max(-1, ...rows.map((r) => r.colour)) + 1);
    const at = after === undefined ? rows.length : rows.findIndex((r) => r.id === after) + 1;
    setRows([...rows.slice(0, at), fresh, ...rows.slice(at)]);
    setActive(fresh.id);
  }

  function remove(id: number) {
    const at = rows.findIndex((r) => r.id === id), rest = rows.filter((r) => r.id !== id);
    setRows(rest);
    if (id === active) { field.current = null; focusRow(rest[Math.max(0, at - 1)]?.id); }
  }

  // Enter goes to the next line, making one if this is the last
  function enter(id: number) {
    const next = rows[rows.findIndex((r) => r.id === id) + 1];
    if (next) focusRow(next.id);
    else add("", id);
  }

  function store(next: Projects) {
    try {
      localStorage.setItem(projectsKey, JSON.stringify(next));
      setProjects(next);
      setMessage("");
    } catch {
      setMessage("This browser blocked saving.");
    }
  }

  const tool = (on: boolean) => `flex h-10 items-center gap-1.5 rounded-xl px-3 ${on ? "border-brand bg-tint text-brand hover:bg-tint" : ""}`;
  return (
    <article className={`fixed inset-x-0 top-[4.75rem] flex flex-col md:bottom-0 md:top-0 md:flex-row ${keypad && panel ? "bottom-0 z-40" : "bottom-[calc(4rem+env(safe-area-inset-bottom))]"} md:z-auto`}>
      <h1 className="sr-only">Plotter</h1>

      {panel && (
        <section aria-label="Equations" className={`order-2 flex min-h-0 flex-col border-rule bg-surface max-md:border-t md:order-1 md:pt-[5rem] ${graph ? `md:h-full md:w-[27rem] md:shrink-0 md:border-r ${keypad ? "max-md:h-[68%]" : "max-md:h-[46%]"}` : "flex-1"}`}>
          <div className={`flex min-h-0 w-full flex-1 flex-col ${graph ? "" : "mx-auto max-w-3xl"}`}>
            <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
              <button className={tool(false)} onClick={() => add()}><span className="text-lg leading-none">+</span>Add</button>
              <button className={tool(drawer === "examples")} aria-expanded={drawer === "examples"} onClick={() => setDrawer(drawer === "examples" ? null : "examples")}>Examples</button>
              <button className={tool(drawer === "saved")} aria-expanded={drawer === "saved"} onClick={() => setDrawer(drawer === "saved" ? null : "saved")}>Saved</button>
              <button aria-label={keypad ? "Hide the keypad" : "Show the keypad"} title="Keypad" className={`${tool(keypad)} ml-auto`} onClick={() => { setKeypad(!keypad); if (!keypad) focusRow(active || rows[0]?.id); }}><Icon name="keypad" /></button>
              {graph
                ? <button aria-label="Hide the equations" title="Hide the equations" className={tool(false)} onClick={() => setPanel(false)}><Icon name="next" className="h-5 w-5 rotate-90 md:rotate-180" /></button>
                : <button className={`${tool(false)} primary`} onClick={() => setGraph(true)}><Icon name="eye" />Show graph</button>}
            </div>

            {drawer === "examples" && (
              <div className="rise flex max-h-44 flex-wrap gap-2 overflow-y-auto border-b border-rule bg-wash p-3">
                {examples.map((x) => <button key={x} className="rounded-xl px-3 py-2 text-base" onClick={() => { setRows([...rows.filter((r) => r.latex), row(toLatex(x), Math.max(-1, ...rows.map((r) => r.colour)) + 1)]); setDrawer(null); }}><Tex tex={toLatex(x)} plain={x} /></button>)}
              </div>
            )}
            {drawer === "saved" && (
              <div className="rise max-h-60 overflow-y-auto border-b border-rule bg-wash p-3">
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) store({ ...projects, [name.trim()]: work() }); }}>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this graph" aria-label="Name this graph" className="field bg-surface" />
                  <button className="primary px-4">Save</button>
                </form>
                {message && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{message}</p>}
                {Object.keys(projects).map((key) => (
                  <div key={key} className="mt-1 flex items-center gap-2">
                    <button className="flex-1 border-0 bg-transparent px-2 py-2 text-left text-base text-brand shadow-none hover:bg-surface"
                      onClick={() => { const saved = open(projects[key]); setRows(saved.rows); setSliders(saved.sliders); setPlaying(null); setName(key); setDrawer(null); }}>{key}</button>
                    <button aria-label={`Delete ${key}`} className="h-9 w-9 border-0 bg-transparent p-0 text-lg text-mute shadow-none" onClick={() => {
                      if (!confirm(`Delete "${key}"?`)) return;
                      const { [key]: _, ...rest } = projects;
                      store(rest);
                    }}>×</button>
                  </div>
                ))}
                <p className="label mt-2">Saved in this browser only.</p>
              </div>
            )}

            <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {rows.map((r, i) => {
                const { item, value, error } = results[i], on = active === r.id;
                return (
                  <div key={r.id} data-row={r.id} className={`group flex items-stretch border-b border-rule transition-colors ${on ? "bg-tint/50" : ""}`}>
                    <button aria-label={r.hidden ? `Show graph ${i + 1}` : `Hide graph ${i + 1}`} title={r.hidden ? "Show this graph" : "Hide this graph"} aria-pressed={!r.hidden} disabled={!item}
                      className={`grid w-14 shrink-0 place-items-center rounded-none border-0 bg-transparent p-0 shadow-none hover:bg-transparent ${on ? "shadow-[inset_4px_0_0_var(--brand)]!" : ""}`} onClick={() => change(r.id, { hidden: !r.hidden })}>
                      {item && (
                        <span className="grid h-8 w-8 place-items-center rounded-full border-2 text-white transition" style={{ borderColor: tint(r), background: r.hidden ? "transparent" : tint(r), color: r.hidden ? tint(r) : undefined }}>
                          <Icon name={r.hidden ? "eyeOff" : "math"} className="h-4 w-4" />
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1 py-1.5">
                      <MathField value={r.latex} label={`Equation ${i + 1}`} autoFocus={on && !r.latex}
                        onChange={(latex) => change(r.id, { latex })}
                        onFocus={(mf) => { field.current = mf; setActive(r.id); if (matchMedia("(pointer: coarse)").matches) setKeypad(true); }}
                        onEnter={() => enter(r.id)} onRemove={rows.length > 1 ? () => remove(r.id) : undefined}
                        onLeave={(step) => focusRow(rows[i + step]?.id)} />
                      {error && !on && <p className="pb-1.5 text-sm text-red-700 dark:text-red-400">{error}</p>}
                    </div>
                    {value !== undefined && <span className="my-auto mr-1 rounded-lg bg-wash px-2.5 py-1 text-lg font-medium tabular-nums">= {fmt(value, 10)}</span>}
                    <button aria-label={`Remove equation ${i + 1}`} className="w-11 shrink-0 rounded-none border-0 bg-transparent p-0 text-xl text-mute shadow-none hover:bg-transparent hover:text-ink" onClick={() => remove(r.id)}>×</button>
                  </div>
                );
              })}
              {names.map((n) => (
                <div key={n} className="flex items-center gap-3 border-b border-rule py-2 pl-3 pr-4">
                  <button aria-label={playing === n ? `Pause ${n}` : `Play ${n}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full p-0 text-brand" onClick={() => setPlaying(playing === n ? null : n)}>
                    <svg viewBox="0 0 12 12" className="h-3 w-3 fill-current" aria-hidden><path d={playing === n ? "M2 1h3v10H2zM7 1h3v10H7z" : "M3 1l8 5-8 5z"} /></svg>
                  </button>
                  <span className="w-20 shrink-0 text-lg tabular-nums"><Tex tex={`${toLatex(n)}=`} plain={`${n} =`} /> {fmt(sliders[n] ?? 1, 3)}</span>
                  <Slider aria-label={n} min={-10} max={10} step={0.1} value={sliders[n] ?? 1} onChange={(e) => { setPlaying(null); setSliders({ ...sliders, [n]: Number(e.target.value) }); }} />
                </div>
              ))}
              <button className="block w-full rounded-none border-0 bg-transparent px-14 py-4 text-left text-base font-normal text-mute shadow-none" onClick={() => add()}>Add an equation…</button>
            </div>
          </div>
          {keypad && <div className={`w-full ${graph ? "" : "mx-auto max-w-3xl"}`}><Keypad kind="graph" field={() => field.current} onEnter={() => enter(active)} onHide={() => { setKeypad(false); field.current?.blur(); }} /></div>}
        </section>
      )}

      {graph && (
        <section aria-label="Graph" className="relative order-1 min-h-0 min-w-0 flex-1 md:order-2">
          <Stage view={view} equal home={home} onViewChange={setView} className="h-full" points={points.map((p) => ({ ...p, quiet: !p.rows.includes(active) }))}
            shapes={(shown) => results.flatMap((r, i) => (r.item && !rows[i].hidden ? draw(r.item, shown, palette[rows[i].colour % palette.length], rows[i].id === active ? 3.5 : 2.75) : []))}
            tools={<button aria-label="Hide the graph" title="Hide the graph" className="grid h-11 w-11 place-items-center rounded-xl p-0 shadow-sm" onClick={() => { setGraph(false); setPanel(true); }}><Icon name="eyeOff" /></button>} />
          {!panel && <button className="absolute left-3 top-3 flex h-11 items-center gap-1.5 rounded-xl px-4 shadow-sm md:top-[5.25rem]" onClick={() => setPanel(true)}><Icon name="next" className="h-4 w-4" />Equations</button>}
        </section>
      )}
    </article>
  );
}
