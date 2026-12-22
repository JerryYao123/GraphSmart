"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  angleLabel, checkTrigAnswer, exactTrig, trigFns, trigQuestion, trigReason, unitCircleAngles,
  type AngleUnit, type TrigQuestion,
} from "@graphsmart/math-engine/trig";
import { C, circle, seg, type Pt, type Shape, type View } from "@graphsmart/shared";
import Stage from "./stage";

const view: View = { xMin: -1.6, xMax: 1.6, yMin: -1.6, yMax: 1.6 };
const sprintMs = 60_000;
const bestKey = "graphsmart.trig.best";
// Typing this in the answer bar opens the Companion. It is a hidden shortcut, not a lock: anyone can read it here.
const companionCode = "20850";
// Fetched only when the code is typed, so nobody else loads it
const Companion = dynamic(() => import("./companion"), { ssr: false });

interface Settings { six: boolean; unit: AngleUnit | "both"; wide: boolean }
interface Result { q: TrigQuestion; given: string; ok: boolean }

const make = (s: Settings, previous?: TrigQuestion) =>
  trigQuestion({ fns: s.six ? trigFns : trigFns.slice(0, 3), unit: s.unit, wide: s.wide }, previous);
const ask = (q: TrigQuestion) => `${q.fn}(${angleLabel(q.degrees, q.unit)})`;
const point = (degrees: number, r = 1): Pt => [r * Math.cos((degrees * Math.PI) / 180), r * Math.sin((degrees * Math.PI) / 180)];
// Shows what was typed the way it would be written by hand
const clock = (ms: number) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
const pretty = (text: string) => text.replace(/sqrt|root/gi, "√").replace(/-/g, "−");

function Choice<T extends string | boolean>({ label, value, options, disabled, onChange }: {
  label: string; value: T; options: [T, string][]; disabled: boolean; onChange: (value: T) => void;
}) {
  return (
    <div>
      <p className="text-[13px]">{label}</p>
      <div className="mt-1.5 flex">
        {options.map(([option, text]) => (
          <button key={text} type="button" disabled={disabled} aria-pressed={option === value} onClick={() => onChange(option)}
            className={`relative -ml-px flex-1 first:ml-0 disabled:pointer-events-none disabled:opacity-40 ${option === value ? "z-10 border-ink bg-ink text-white" : ""}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function TrigTool() {
  const [settings, setSettings] = useState<Settings>({ six: true, unit: "rad", wide: false });
  const [question, setQuestion] = useState(() => make({ six: true, unit: "rad", wide: false }));
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const [log, setLog] = useState<Result[]>([]);
  const [hint, setHint] = useState(false);
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(sprintMs);
  const [done, setDone] = useState<{ results: Result[]; record: boolean } | null>(null);
  const [best, setBest] = useState<Record<string, number>>({});
  const [companion, setCompanion] = useState<"closed" | "open" | null>(null);
  const closeCompanion = useCallback(() => setCompanion("closed"), []);
  const input = useRef<HTMLInputElement>(null);

  const key = `${settings.six}-${settings.unit}-${settings.wide}`;
  const last = log[log.length - 1];
  const correct = log.filter((r) => r.ok).length;
  const streak = log.length - 1 - log.findLastIndex((r) => !r.ok);

  useEffect(() => {
    try {
      setBest(JSON.parse(localStorage.getItem(bestKey) || "{}"));
    } catch { /* best scores just start empty */ }
    // A phone would open its keyboard over the page, so only a mouse-driven screen gets the cursor placed for it
    if (matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, []);

  useEffect(() => {
    if (!end) return;
    input.current?.focus();
    const timer = setInterval(() => setLeft(Math.max(0, end - Date.now())), 100);
    return () => clearInterval(timer);
  }, [end]);

  useEffect(() => {
    if (!end || left > 0) return;
    const record = correct > (best[key] ?? 0);
    if (record) {
      const next = { ...best, [key]: correct };
      setBest(next);
      try {
        localStorage.setItem(bestKey, JSON.stringify(next));
      } catch { /* the score still shows for this visit */ }
    }
    setDone({ results: log, record });
    setEnd(null);
  });

  function reset(next: Settings) {
    setSettings(next);
    setQuestion(make(next, question));
    setAnswer("");
    setNote("");
  }

  function start() {
    setLog([]);
    setDone(null);
    setLeft(sprintMs);
    setEnd(Date.now() + sprintMs);
    reset(settings);
  }

  function submit(text = answer) {
    if (!text.trim()) return;
    const verdict = checkTrigAnswer(text, question.answer);
    if (verdict === "unsimplified") return setNote("Right value, but not in simplest form. Rationalize or reduce it, then try again.");
    setLog([...log, { q: question, given: text.trim(), ok: verdict === "correct" }]);
    setQuestion(make(settings, question));
    setAnswer("");
    setNote("");
  }

  const labelUnit: AngleUnit = settings.unit === "deg" ? "deg" : "rad";
  const shapes: Shape[] = [
    seg([-1.13, 0], [1.13, 0], C.dim, false, 1), seg([0, -1.13], [0, 1.13], C.dim, false, 1), circle(0, 0, 1, C.ink),
    ...unitCircleAngles.flatMap((degrees): Shape[] => {
      const [x, y] = point(degrees, 1.28);
      return [{ k: "dot", at: point(degrees), c: C.ink, r: 2.5 }, { k: "text", at: [x, y - 0.035], text: angleLabel(degrees, labelUnit), c: "#8a8a84" }];
    }),
  ];
  if (last && !done) {
    const colour = last.ok ? C.green : C.red, p = point(last.q.degrees);
    shapes.push({ k: "line", pts: [[0, 0], p, [p[0], 0], [0, 0]], c: colour, fill: `${colour}22`, w: 2 }, { k: "dot", at: p, c: colour, r: 6 });
  }
  if (hint && !done) shapes.push(seg([0, 0], point(question.degrees), C.ink, true), { k: "dot", at: point(question.degrees), c: C.ink, r: 5 });

  return (
    <article className="rise py-8">
      <header>
        <p className="label"><span className="mr-3 bg-ink px-1.5 py-0.5 text-white">Important for Precalculus class</span>Speed Trig</p>
        <h1 className="mt-3 font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">The unit circle, at speed</h1>
        <p className="mt-3 max-w-2xl font-serif text-lg leading-snug text-mute md:text-xl">
          Exact values at every 30° and 45° angle. Answer with √3/3, −1/2 or undefined. Typing “sqrt” makes a √.
        </p>
      </header>

      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          {done ? (
            <div className="crop rise px-5 py-10 text-center sm:px-10">
              <p className="label">Time</p>
              <p className="mt-2 font-serif text-8xl leading-none tabular-nums lining-nums">{done.results.filter((r) => r.ok).length}</p>
              <p className="mt-3 font-serif text-xl text-mute">
                correct in 60 seconds
                {done.results.length > 0 && ` · ${Math.round((100 * done.results.filter((r) => r.ok).length) / done.results.length)}% accuracy`}
                {done.record ? " · a new best" : best[key] ? ` · best ${best[key]}` : ""}
              </p>
              {done.results.some((r) => !r.ok) && (
                <div className="mx-auto mt-8 max-w-md text-left">
                  <h2 className="kicker">Review these</h2>
                  <ul>
                    {done.results.filter((r) => !r.ok).map((r, i) => (
                      <li key={i} className="flex items-baseline justify-between gap-4 border-b border-rule py-2 font-serif text-lg">
                        <span>{ask(r.q)} = {r.q.answer.text}</span>
                        <span className="text-sm text-red-700">you wrote {pretty(r.given)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button className="primary px-5 py-2.5 text-sm" onClick={start}>Sprint again</button>
                <button className="px-5 py-2.5 text-sm" onClick={() => { setDone(null); setLog([]); }}>Keep practising</button>
              </div>
            </div>
          ) : (
            <form className="crop" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              {end && <div className="h-[3px] bg-ink transition-[width] duration-100 ease-linear" style={{ width: `${(left / sprintMs) * 100}%` }} />}
              <div className="label flex items-center justify-between border-b border-rule px-5 py-3">
                <span>{end ? "Sprint" : "Practice"} · Question {log.length + 1}</span>
                <span className="tabular-nums text-ink">{end ? clock(left) : `Streak ${streak}`}</span>
              </div>

              <div className="px-5 py-10 text-center sm:px-10 sm:py-14">
                <p key={`${log.length}-${ask(question)}`} className="rise font-serif text-6xl tracking-tight sm:text-7xl">{ask(question)}</p>
                <div className="mx-auto mt-8 flex max-w-md items-end gap-3">
                  <span className="pb-1 font-serif text-4xl text-mute">=</span>
                  <input ref={input} value={answer} aria-label={`Exact value of ${ask(question)}`} enterKeyHint="go"
                    autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    onChange={(e) => {
                      setNote("");
                      if (e.target.value !== companionCode) return setAnswer(pretty(e.target.value));
                      setAnswer("");
                      setEnd(null);
                      setCompanion("open");
                    }}
                    className="w-full min-w-0 border-b-2 border-ink bg-transparent pb-1 text-center font-serif text-4xl outline-none focus-visible:outline-none" />
                  <button className="primary h-11 px-5">Enter</button>
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {["√", "−", "/"].map((symbol) => (
                    <button key={symbol} type="button" aria-label={`Insert ${symbol}`} className="h-9 w-9 p-0 font-serif text-lg"
                      onClick={() => { setAnswer(answer + symbol); input.current?.focus(); }}>{symbol}</button>
                  ))}
                  <button type="button" className="h-9" onClick={() => { submit("undefined"); input.current?.focus(); }}>undefined</button>
                </div>
                {note && <p className="mt-4 text-sm text-amber-700">{note}</p>}
              </div>

              <div className="min-h-[3.25rem] border-t border-rule px-5 py-3 text-sm" aria-live="polite">
                {last ? (
                  <p>
                    <span className={`font-semibold ${last.ok ? "text-green-700" : "text-red-700"}`}>{last.ok ? "Correct." : "Not quite."}</span>{" "}
                    <span className="font-serif text-base">{ask(last.q)} = {last.q.answer.text}</span>
                    {!last.ok && <span className="text-mute"> You wrote {pretty(last.given)}. {trigReason(last.q)}</span>}
                  </p>
                ) : <p className="text-mute">Press Enter to submit. Each answer is checked here and drawn on the circle.</p>}
              </div>
            </form>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {end
              ? <button onClick={() => { setEnd(null); setLog([]); }}>Stop the sprint</button>
              : !done && <button className="primary px-5 py-2.5 text-sm" onClick={start}>Start a 60-second sprint →</button>}
            <span className="label">{best[key] ? `Best sprint with these settings: ${best[key]}` : "No sprint recorded with these settings"}</span>
          </div>

          <section className="mt-10">
            <h2 className="kicker">Settings</h2>
            <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Choice label="Functions" value={settings.six} disabled={Boolean(end)} onChange={(six) => reset({ ...settings, six })}
                options={[[false, "sin, cos, tan"], [true, "All six"]]} />
              <Choice label="Angles in" value={settings.unit} disabled={Boolean(end)} onChange={(unit) => reset({ ...settings, unit })}
                options={[["rad", "Radians"], ["deg", "Degrees"], ["both", "Both"]]} />
              <Choice label="Range" value={settings.wide} disabled={Boolean(end)} onChange={(wide) => reset({ ...settings, wide })}
                options={[[false, "0 to 2π"], [true, "Negative and past 2π"]]} />
              <Choice label="Show the angle on the circle" value={hint} disabled={false} onChange={setHint}
                options={[[false, "Off"], [true, "On"]]} />
            </div>
          </section>
        </div>

        <aside className="space-y-8">
          <figure>
            <Stage view={view} shapes={shapes} equal grid={false} className="h-80 sm:h-96" />
            <figcaption className="label mt-2">
              {last && !done
                ? `Last answer: ${angleLabel(last.q.degrees, last.q.unit)} is at (${exactTrig("cos", last.q.degrees).text}, ${exactTrig("sin", last.q.degrees).text})`
                : "Each answered angle is drawn here"}
            </figcaption>
          </figure>
          <section>
            <h2 className="kicker">This session</h2>
            <dl className="grid grid-cols-3 gap-x-6">
              {[["Correct", `${correct} / ${log.length}`], ["Accuracy", log.length ? `${Math.round((100 * correct) / log.length)}%` : "—"], ["Streak", String(streak)]].map(([name, value]) => (
                <div key={name} className="border-b border-rule py-3">
                  <dt className="label">{name}</dt>
                  <dd className="mt-0.5 font-serif text-2xl leading-tight tabular-nums lining-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>

      <section className="mt-12">
        <h2 className="kicker">The five to memorise</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Every answer comes from the first quadrant. Find the reference angle, then fix the sign: in quadrant I everything is positive,
          in II only sin and csc, in III only tan and cot, in IV only cos and sec.
        </p>
        <table className="mt-4 w-full max-w-2xl text-left">
          <thead><tr className="label">{["Angle", "sin", "cos", "tan"].map((h) => <th key={h} className="py-2 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {[0, 30, 45, 60, 90].map((degrees) => (
              <tr key={degrees} className="border-t border-rule font-serif text-xl">
                <td className="py-2">{angleLabel(degrees, "rad")} <span className="ml-2 font-mono text-xs text-mute">{degrees}°</span></td>
                {(["sin", "cos", "tan"] as const).map((fn) => <td key={fn}>{exactTrig(fn, degrees).text}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {companion && <Companion open={companion === "open"} onClose={closeCompanion} />}
    </article>
  );
}
