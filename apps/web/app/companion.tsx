"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { MLCEngine } from "@mlc-ai/web-llm";
import { angleLabel, trigMentions, trigReason, type TrigQuestion } from "@graphsmart/math-engine/trig";
import { parseAnswer, type Inline } from "@graphsmart/shared/answer";

// A small model that runs on the visitor's own graphics chip. Nothing typed here leaves the device.
const model = "Qwen3.5-2B-q4f16_1-MLC";
const size = "about 1.1 GB";

const system = "You are the GraphSmart Companion, a friendly tutor inside a math and physics website. Answer any question clearly and briefly: a few short steps, then the final answer. Write math in LaTeX between dollar signs. If you are not sure, say so. Keep answers suitable for school.";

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

const typeset = new Map<string, string>();
function tex(source: string, display: boolean) {
  const key = (display ? "block " : "inline ") + source;
  let html = typeset.get(key);
  if (html === undefined) typeset.set(key, html = katex.renderToString(source, { displayMode: display, throwOnError: false }));
  return html;
}

function Parts({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => {
    // KaTeX escapes what it is given, so its output is safe to place as HTML
    const body = part.kind === "math" ? <span dangerouslySetInnerHTML={{ __html: tex(part.text, false) }} />
      : part.kind === "code" ? <code className="bg-wash px-1 font-mono text-[0.9em]">{part.text}</code>
        : part.kind === "italic" ? <em>{part.text}</em>
          : part.text;
    return part.bold ? <strong key={i}>{body}</strong> : <Fragment key={i}>{body}</Fragment>;
  });
}

function Rich({ text, live }: { text: string; live: boolean }) {
  return parseAnswer(text, live).map((block, i) => {
    switch (block.kind) {
      case "heading": return <p key={i} className="mb-2 mt-5 font-serif text-xl first:mt-0"><Parts parts={block.parts} /></p>;
      case "math": return <div key={i} className="my-3 overflow-x-auto overflow-y-hidden py-1" dangerouslySetInnerHTML={{ __html: tex(block.tex, true) }} />;
      case "code": return <pre key={i} className="my-3 overflow-x-auto bg-wash p-3 font-mono text-[13px]">{block.text}</pre>;
      case "list": return (
        <ul key={i} className="my-3 space-y-1.5">
          {block.items.map((item, j) => <li key={j} className="flex gap-3"><span className="shrink-0 tabular-nums text-mute">{item.marker}</span><span className="min-w-0"><Parts parts={item.parts} /></span></li>)}
        </ul>
      );
      case "paragraph": return (
        <p key={i} className="my-3 first:mt-0">
          {block.lines.map((line, j) => <Fragment key={j}>{j > 0 && <br />}<Parts parts={line} /></Fragment>)}
        </p>
      );
    }
  });
}

export default function Companion({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  const [phase, setPhase] = useState<Phase>("checking");
  const [cached, setCached] = useState(false);
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const engine = useRef<MLCEngine | null>(null);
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
    };
  }, []);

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
    if (!question || busy || !engine.current) return;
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
    try {
      // The question, plus as many earlier messages as fit comfortably in the model's memory
      const recent: Message[] = [];
      for (let i = history.length - 1, used = 0; i >= 0 && (!recent.length || (used += history[i].content.length) < 4500); i--) recent.unshift(history[i]);
      const stream = await engine.current.chat.completions.create({
        stream: true, temperature: 0.4, max_tokens: 900, extra_body: { enable_thinking: false },
        messages: [{ role: "system", content: system }, ...recent.map((m) => ({ role: m.role, content: m.content.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim() + (m.note ?? "") }))],
      });
      for await (const chunk of stream) add(chunk.choices[0]?.delta?.content ?? "");
    } catch (e) {
      add(`\n\nSomething went wrong: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  const percent = Math.round(progress * 100);

  // Attached to the page itself, so it covers the whole window whatever it was opened from
  return createPortal(
    <div ref={overlay} className="fixed inset-0 z-50" inert={!shown}>
      <div onClick={onClose} className={`absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Companion"
        className={`absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-ink bg-white outline-none transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${shown ? "shadow-2xl" : "translate-x-full"}`}>
        <header className="bg-ink px-6 pb-4 pt-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Unlocked</p>
              <h2 className="mt-1 font-serif text-3xl tracking-tight">The Companion</h2>
            </div>
            <button aria-label="Close" onClick={onClose} className="h-8 w-8 border-white/40 bg-transparent p-0 text-base text-white hover:border-white hover:bg-white hover:text-ink">×</button>
          </div>
          <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="mt-3 h-5 w-full overflow-hidden" aria-hidden>
            <path className={busy || phase === "loading" ? "wave wave-fast" : "wave"} fill="none" stroke="white" strokeOpacity="0.55" strokeWidth="1.2" vectorEffect="non-scaling-stroke"
              d={`M0 10 Q12.5 1 25 10 ${Array.from({ length: 23 }, (_, i) => `T${i * 25 + 50} 10`).join(" ")}`} />
          </svg>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-white/60">
            {phase === "ready" ? (busy ? "Thinking" : "Ready") : phase === "loading" ? "Starting up" : "Asleep"} · runs on this device
          </p>
        </header>

        <div ref={scroller} className="flex-1 overflow-y-auto px-6 py-6">
          {phase === "checking" && <p className="label">Checking this device…</p>}

          {phase === "unsupported" && (
            <>
              <h3 className="font-serif text-3xl tracking-tight">This browser can’t run the Companion.</h3>
              <p className="mt-3 text-sm leading-relaxed text-mute">
                It runs an AI model on your device’s graphics chip, which this browser doesn’t offer. Try a recent version of Chrome, Edge or Safari on a newer computer.
              </p>
            </>
          )}

          {phase === "offer" && (
            <>
              <h3 className="font-serif text-4xl leading-none tracking-tight">Ask me <em>anything.</em></h3>
              <p className="mt-4 font-serif text-lg leading-snug text-mute">A small AI that runs entirely on this device. Nothing you type is sent anywhere.</p>
              <div className="crop mt-6 p-5">
                <p className="label">One-time download</p>
                <p className="mt-1 font-serif text-2xl">{size}</p>
                <p className="mt-1 text-sm leading-relaxed text-mute">The model is fetched from Hugging Face and kept in this browser. Use Wi-Fi. After that it opens in a few seconds.</p>
                <button className="primary mt-4 px-5 py-2.5 text-sm" onClick={load}>Download and start →</button>
              </div>
            </>
          )}

          {phase === "loading" && (
            <>
              <p className="label">{cached ? "Loading from this device" : "Downloading the model"}</p>
              <p className="mt-1 font-serif text-7xl leading-none tabular-nums lining-nums">{percent}<span className="text-3xl text-mute">%</span></p>
              <div className="mt-5 h-px bg-rule"><div className="h-[3px] -translate-y-px bg-ink transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
              <p className="mt-4 text-sm text-mute">{cached ? "A few seconds." : "This happens once. Keep this page open."}</p>
            </>
          )}

          {phase === "failed" && (
            <>
              <h3 className="font-serif text-3xl tracking-tight">It didn’t start.</h3>
              <p className="mt-3 text-sm leading-relaxed text-red-700">{problem}</p>
              <button className="mt-4" onClick={load}>Try again</button>
            </>
          )}

          {phase === "ready" && !messages.length && (
            <>
              <h3 className="font-serif text-4xl leading-none tracking-tight">Ask me <em>anything.</em></h3>
              <p className="label mt-8">Or start with one of these</p>
              <div className="mt-2">
                {starters.map((text) => (
                  <button key={text} onClick={() => ask(text)}
                    className="group flex w-full items-baseline justify-between gap-4 border-0 border-b border-rule px-0 py-3 text-left font-serif text-lg font-normal hover:bg-transparent hover:text-ink">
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
                ? <p className="mt-1 whitespace-pre-wrap font-serif text-xl leading-snug">{message.content}</p>
                : (
                  <div className="mt-1 text-[15px] leading-relaxed">
                    {!!message.checked?.length && (
                      <div className="crop mb-4 mt-2 px-4 py-3">
                        <p className="label">Exact value · worked out by the site, not the AI</p>
                        {message.checked.map((q) => (
                          <Fragment key={written(q)}>
                            <p className="mt-2 font-serif text-2xl leading-tight">{written(q)}</p>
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

        <form className="border-t border-ink px-6 py-4" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
          <div className="flex items-end gap-3">
            <textarea ref={box} rows={2} maxLength={2000} value={draft} disabled={phase !== "ready"} aria-label="Your question"
              placeholder={phase === "ready" ? "Ask a question…" : ""} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(draft); } }}
              className="field resize-none text-[15px] disabled:bg-wash" />
            {busy
              ? <button type="button" className="h-11 shrink-0 px-5" onClick={() => engine.current?.interruptGenerate()}>Stop</button>
              : <button className="primary h-11 shrink-0 px-5 disabled:pointer-events-none disabled:opacity-40" disabled={phase !== "ready" || !draft.trim()}>Ask</button>}
          </div>
          <p className="label mt-3 normal-case tracking-normal">A small model. It can be wrong, especially with arithmetic, so check anything important.</p>
        </form>
      </section>
    </div>,
    document.body,
  );
}
