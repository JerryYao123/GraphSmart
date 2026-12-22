"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";
import { calculate, exactForm, writeNumber } from "@graphsmart/math-engine/calculator";
import { fromLatex } from "@graphsmart/math-engine/latex";
import Keypad from "./keypad";
import MathField from "./math-field";
import Tex from "./tex";

interface Line { latex: string; value: number; degrees: boolean }
const key = "graphsmart.calculator";

function load(): { degrees: boolean; lines: Line[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(saved?.lines)) return { degrees: Boolean(saved.degrees), lines: saved.lines };
  } catch { /* start with a clean sheet */ }
  return { degrees: true, lines: [] };
}

/** An answer, with its exact form first when it has one: √3/2 ≈ 0.866. */
function Answer({ value, className = "" }: { value: number; className?: string }) {
  const exact = exactForm(value), decimal = writeNumber(value);
  return <Tex className={className} tex={exact ? `${exact}\\approx ${decimal}` : `=${decimal}`} plain={String(value)} />;
}

export default function Calculator() {
  const [first] = useState(load);
  const [degrees, setDegrees] = useState(first.degrees);
  const [lines, setLines] = useState<Line[]>(first.lines);
  const [latex, setLatex] = useState("");
  const [tried, setTried] = useState(false);
  const field = useRef<MathfieldElement | null>(null);
  const tape = useRef<HTMLDivElement>(null);
  const ans = lines.at(-1)?.value ?? 0;

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ degrees, lines: lines.slice(-50) }));
    } catch { /* lasts for this visit */ }
    tape.current?.scrollTo(0, tape.current.scrollHeight);
  }, [degrees, lines]);

  const result = useMemo(() => {
    if (!latex) return {};
    try {
      return { value: calculate(fromLatex(latex), { degrees, ans }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [latex, degrees, ans]);

  function change(next: string) {
    setTried(false);
    // Starting with an operator carries on from the last answer
    setLatex(lines.length && /^(\+|\\cdot|\\times|\\div|\^|!|\\%)/.test(next) && !latex ? `\\operatorname{Ans}${next}` : next);
  }

  function enter() {
    if (result.value === undefined) return setTried(true);
    setLines([...lines, { latex, value: result.value, degrees }]);
    setLatex("");
    setTried(false);
  }

  return (
    <article className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] top-[4.75rem] mx-auto flex max-w-3xl flex-col md:bottom-5 md:top-[5.5rem] md:px-5">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-rule bg-surface md:rounded-3xl md:border md:shadow-xl">
        <header className="flex items-center gap-3 border-b border-rule px-4 py-3">
          <h1 className="text-lg font-semibold tracking-tight max-sm:sr-only">Calculator</h1>
          <div className="segments sm:ml-auto" role="group" aria-label="Angles in">
            <button className="px-4 py-2" aria-pressed={!degrees} onClick={() => setDegrees(false)}>Radians</button>
            <button className="px-4 py-2" aria-pressed={degrees} onClick={() => setDegrees(true)}>Degrees</button>
          </div>
          <button className="h-10 max-sm:ml-auto disabled:opacity-40" disabled={!lines.length} onClick={() => { setLines([]); field.current?.focus(); }}>Clear all</button>
        </header>

        <div ref={tape} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex min-h-full flex-col justify-end">
            {lines.map((line, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-x-4 border-b border-rule px-3 py-2">
                <button aria-label="Use this again" title="Use this again" className="max-w-full overflow-x-auto border-0 bg-transparent px-2 py-1.5 text-lg font-normal shadow-none" onClick={() => { setLatex(line.latex); field.current?.focus(); }}><Tex tex={line.latex} plain="…" /></button>
                <button aria-label="Put this answer in" title="Put this answer in" className="ml-auto max-w-full overflow-x-auto border-0 bg-transparent px-2 py-1.5 text-lg text-brand shadow-none"
                  onClick={() => field.current?.insert(exactForm(line.value) ?? writeNumber(line.value), { focus: true, feedback: false })}><Answer value={line.value} /></button>
                {/\\(sin|cos|tan|sec|csc|cot)/.test(line.latex) && <span className="label w-full px-2 text-right text-xs">{line.degrees ? "in degrees" : "in radians"}</span>}
              </div>
            ))}
            {!lines.length && !latex && <p className="m-auto max-w-xs p-6 text-center text-mute">Type a sum or use the keys. Answers come out exact when they can, like <Tex tex="\sin(60)=\frac{\sqrt3}{2}" plain="√3/2" />.</p>}
          </div>
        </div>

        <div className="border-t border-rule px-4 py-2 sm:px-5">
          <MathField value={latex} label="Calculation" autoFocus={typeof matchMedia !== "undefined"} className="math-field-large" onChange={change} onFocus={(mf) => { field.current = mf; }} onEnter={enter} />
          <p className="flex h-14 items-center justify-end overflow-x-auto overflow-y-hidden text-2xl sm:text-3xl" aria-live="polite">
            {result.value !== undefined ? <Answer value={result.value} /> : tried && result.error ? <span className="text-base text-red-700 dark:text-red-400">{result.error}</span> : null}
          </p>
        </div>
        <Keypad kind="calculator" field={() => field.current} onEnter={enter} />
      </div>
    </article>
  );
}
