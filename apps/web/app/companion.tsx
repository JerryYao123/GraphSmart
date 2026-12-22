"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MLCEngine } from "@mlc-ai/web-llm";
import { angleLabel, trigMentions, trigReason, type TrigQuestion } from "@graphsmart/math-engine/trig";
import { askClaude, claudeModels } from "@graphsmart/shared/claude";
import { KeyForm, RemoveKey, useKey } from "./key";
import Rich from "./rich";

// Used when there is no Anthropic key: a small model on the visitor's own graphics chip, so nothing typed leaves the device
const model = "Qwen3.5-2B-q4f16_1-MLC";
const size = "about 1.1 GB";

const system = "You are the GraphSmart Companion, a friendly tutor inside a math and physics website. Answer any question clearly and briefly: a few short steps, then the final answer. Write math in LaTeX between dollar signs. If you are not sure, say so. Keep answers suitable for school.";
const graphs = " When a graph of an equation in x and y would help, put it on a line of its own exactly like this: [[graph: y = 2*x^2 - 4]]. Use calculator notation (*, ^, sqrt(), sin(), pi), numbers instead of unknown letters, and at most one graph.";

const starters = [
  "Why is cot(4π/3) equal to √3/3?",
  "Give me a trick for remembering the unit circle",
  "Explain a derivative in simple words",
  "Quiz me with three physics questions",
];

/** `note` goes to the model with a question; `checked` holds the values the site worked out itself for the reply. */
interface Message { role: "user" | "assistant"; content: string; note?: string; checked?: TrigQuestion[] }
type Phase = "checking" | "unsupported" | "offer" | "loading" | "ready" | "failed";
type Gpu = { requestAdapter(): Promise<{ features: { has(name: string): boolean } } | null> };

const written = (q: TrigQuestion) => `${q.fn}(${angleLabel(q.degrees, q.unit)}) = ${q.answer.text}`;

export default function Companion({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  const key = useKey();
  const [local, setPhase] = useState<Phase>("checking");
  const phase: Phase = key ? "ready" : local;
  const [cached, setCached] = useState(false);
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const engine = useRef<MLCEngine | null>(null);
  const stop = useRef<AbortController | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // Mounted closed and opened a frame later, so the first appearance slides in too
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(open));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  async function load() {
    setPhase("loading");
    setProgress(0);
    try {
      const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
      engine.current = await CreateMLCEngine(model, { initProgressCallback: (report) => setProgress(report.progress) });
      setPhase("ready");
    } catch (e) {
      setProblem((e as Error).message || "The model could not be started.");
      setPhase("failed");
    }
  }

  useEffect(() => {
    if (key) return;
    let current = true;
    (async () => {
      const adapter = await (navigator as Navigator & { gpu?: Gpu }).gpu?.requestAdapter().catch(() => null);
      if (!current) return;
      if (!adapter?.features.has("shader-f16")) return setPhase("unsupported");
      const { hasModelInCache } = await import("@mlc-ai/web-llm");
      const ready = await hasModelInCache(model).catch(() => false);
      if (!current) return;
      setCached(ready);
      // A download this large only starts when asked for; a copy already on the device loads straight away
      if (ready) load();
      else setPhase("offer");
    })();
    return () => {
      current = false;
      engine.current?.unload();
      engine.current = null;
    };
  }, [key]);

  useEffect(() => () => stop.current?.abort(), []);

  // While open, the page behind is switched off, and what was focused there gets the focus back afterwards
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const behind = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== overlay.current);
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    for (const el of behind) el.inert = true;
    return () => {
      removeEventListener("keydown", key);
      document.body.style.overflow = "";
      for (const el of behind) el.inert = false;
      before?.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (shown) (phase === "ready" ? box.current : panel.current)?.focus();
  }, [shown, phase]);

  useEffect(() => {
    if (messages.length) scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy || (!key && !engine.current)) return;
    // Unit-circle values come from the site's own calculator, because a small model gets them wrong too often
    const checked = trigMentions(question);
    const note = checked.length
      ? `\n\n(Checked by the site's calculator: ${checked.map((q) => `${written(q)}. ${trigReason(q)}`).join(" ")} Use exactly ${checked.length > 1 ? "these values" : "this value"} and explain briefly where ${checked.length > 1 ? "they come" : "it comes"} from.)`
      : undefined;
    const history: Message[] = [...messages, { role: "user", content: question, note }];
    setMessages([...history, { role: "assistant", content: "", checked }]);
    setDraft("");
    setBusy(true);
    const add = (piece: string) => setMessages((all) => all.map((m, i) => (i === all.length - 1 ? { ...m, content: m.content + piece } : m)));
    const control = stop.current = new AbortController();
    try {
      if (key) {
        const past = history.filter((m) => m.content.trim()).map((m) => ({ role: m.role, content: m.content + (m.note ?? "") }));
        for await (const piece of askClaude({ key, model: claudeModels.fast, system: system + graphs, messages: past, signal: control.signal })) add(piece);
        return;
      }
      // The question, plus as many earlier messages as fit comfortably in the model's memory
      const recent: Message[] = [];
      for (let i = history.length - 1, used = 0; i >= 0 && (!recent.length || (used += history[i].content.length) < 4500); i--) recent.unshift(history[i]);
      const stream = await engine.current!.chat.completions.create({
        stream: true, temperature: 0.4, max_tokens: 900, extra_body: { enable_thinking: false },
        messages: [{ role: "system", content: system }, ...recent.map((m) => ({ role: m.role, content: m.content.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim() + (m.note ?? "") }))],
      });
      for await (const chunk of stream) add(chunk.choices[0]?.delta?.content ?? "");
    } catch (e) {
      if (!control.signal.aborted) add(`\n\n${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const percent = Math.round(progress * 100);

  // Attached to the page itself, so it covers the whole window whatever it was opened from
  return createPortal(
    <div ref={overlay} className="fixed inset-0 z-50" inert={!shown}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Companion"
        className={`absolute inset-y-0 right-0 flex w-full max-w-xl flex-col overflow-hidden bg-surface outline-none sm:inset-y-3 sm:right-3 sm:rounded-2xl transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${shown ? "shadow-2xl" : "translate-x-[calc(100%+1rem)]"}`}>
        <header className="glow px-6 pb-4 pt-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[13px] text-white/85">Unlocked</p>
              <h2 className="mt-0.5 text-2xl font-semibold tracking-tight">The Companion</h2>
            </div>
            <button aria-label="Close" onClick={onClose} className="h-8 w-8 border-transparent bg-white/20 p-0 text-base text-white shadow-none hover:bg-white/35">×</button>
          </div>
          <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="mt-3 h-5 w-full overflow-hidden" aria-hidden>
            <path className={busy || phase === "loading" ? "wave wave-fast" : "wave"} fill="none" stroke="white" strokeOpacity="0.8" strokeWidth="1.2" vectorEffect="non-scaling-stroke"
              d={`M0 10 Q12.5 1 25 10 ${Array.from({ length: 23 }, (_, i) => `T${i * 25 + 50} 10`).join(" ")}`} />
          </svg>
          <p className="mt-2 text-[13px] text-white/85">
            {phase === "ready" ? (busy ? "Thinking" : "Ready") : phase === "loading" ? "Starting up" : "Asleep"} · {key ? "Claude" : "runs on this device"}
          </p>
        </header>

        <div ref={scroller} className="flex-1 overflow-y-auto px-6 py-6">
          {phase === "checking" && <p className="label">Checking this device…</p>}

          {phase === "unsupported" && (
            <>
              <h3 className="text-2xl font-semibold tracking-tight">This browser can’t run the Companion.</h3>
              <p className="mt-3 text-sm leading-relaxed text-mute">
                It runs an AI model on your device’s graphics chip, which this browser doesn’t offer. Connect an Anthropic key and Claude will answer instead.
              </p>
              <div className="mt-6"><KeyForm /></div>
            </>
          )}

          {phase === "offer" && (
            <>
              <h3 className="text-3xl font-semibold tracking-tight text-brand">Ask me anything</h3>
              <p className="mt-2 leading-relaxed text-mute">A small AI that runs entirely on this device. Nothing you type is sent anywhere.</p>
              <div className="card mt-6 p-5">
                <p className="label">One-time download</p>
                <p className="mt-1 text-2xl font-semibold">{size}</p>
                <p className="mt-1 text-sm leading-relaxed text-mute">The model is fetched from Hugging Face and kept in this browser. Use Wi-Fi. After that it opens in a few seconds.</p>
                <button className="primary mt-4 px-5 py-2.5 text-sm" onClick={load}>Download and start</button>
              </div>
              <p className="label my-4 text-center">or, with no download and better answers</p>
              <KeyForm />
            </>
          )}

          {phase === "loading" && (
            <>
              <p className="label">{cached ? "Loading from this device" : "Downloading the model"}</p>
              <p className="mt-1 text-7xl font-semibold leading-none tracking-tight tabular-nums">{percent}<span className="text-3xl text-mute">%</span></p>
              <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-wash"><div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
              <p className="mt-4 text-sm text-mute">{cached ? "A few seconds." : "This happens once. Keep this page open."}</p>
            </>
          )}

          {phase === "failed" && (
            <>
              <h3 className="text-2xl font-semibold tracking-tight">It didn’t start.</h3>
              <p className="mt-3 text-sm leading-relaxed text-red-700 dark:text-red-400">{problem}</p>
              <button className="mt-4" onClick={load}>Try again</button>
              <div className="mt-6"><KeyForm /></div>
            </>
          )}

          {phase === "ready" && !messages.length && (
            <>
              <h3 className="text-3xl font-semibold tracking-tight text-brand">Ask me anything</h3>
              <p className="label mt-8">Or start with one of these</p>
              <div className="mt-2">
                {starters.map((text) => (
                  <button key={text} onClick={() => ask(text)}
                    className="group flex w-full items-baseline justify-between gap-4 rounded-none border-0 border-b border-rule px-0 py-3 text-left text-base font-normal shadow-none hover:bg-transparent hover:text-brand">
                    <span className="group-hover:underline">{text}</span><span className="transition-transform group-hover:translate-x-1">→</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {messages.map((message, i) => (
            <div key={i} className="rise border-b border-rule py-5 first:pt-0 last:border-0">
              <p className="label">{message.role === "user" ? "You" : "Companion"}</p>
              {message.role === "user"
                ? <p className="mt-1 whitespace-pre-wrap text-lg font-medium leading-snug">{message.content}</p>
                : (
                  <div className="mt-1 text-[15px] leading-relaxed">
                    {!!message.checked?.length && (
                      <div className="mb-4 mt-2 rounded-xl bg-tint px-4 py-3">
                        <p className="label">Exact value, worked out by the site, not the AI</p>
                        {message.checked.map((q) => (
                          <Fragment key={written(q)}>
                            <p className="mt-1 text-2xl font-semibold leading-tight">{written(q)}</p>
                            <p className="mt-0.5 text-sm text-mute">{trigReason(q)}</p>
                          </Fragment>
                        ))}
                      </div>
                    )}
                    <Rich text={message.content} live={busy && i === messages.length - 1} />
                    {busy && i === messages.length - 1 && <span className="caret" aria-label="Writing" />}
                  </div>
                )}
            </div>
          ))}
        </div>

        <form className="border-t border-rule px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
          <div className="flex items-end gap-3">
            <textarea ref={box} rows={2} maxLength={2000} value={draft} disabled={phase !== "ready"} aria-label="Your question"
              placeholder={phase === "ready" ? "Ask a question…" : ""} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(draft); } }}
              className="field resize-none" />
            {busy
              ? <button type="button" className="h-11 shrink-0 px-5" onClick={() => { stop.current?.abort(); engine.current?.interruptGenerate(); }}>Stop</button>
              : <button className="primary h-11 shrink-0 px-5 disabled:pointer-events-none disabled:opacity-40" disabled={phase !== "ready" || !draft.trim()}>Ask</button>}
          </div>
          <p className="label mt-3 flex flex-wrap justify-between gap-x-4">
            {key ? <><span>Claude can make mistakes. Questions go to Anthropic.</span><RemoveKey /></> : "A small model. It can be wrong, especially with arithmetic, so check anything important."}
          </p>
        </form>
      </section>
    </div>,
    document.body,
  );
}
