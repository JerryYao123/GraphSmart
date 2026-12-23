"use client";
import { useEffect, useRef, useState } from "react";
import { longestMessage, type Message, type View } from "@graphsmart/shared/imposter";
import { Face } from "./imposter-face";
import type { Room } from "./imposter-room";
import { Icon } from "./ui";

const quick = ["👀", "😂", "🤔", "Suspicious", "Not me"];

/** Beside the game on a laptop, and over it on a phone. */
export function Chat({ room, view, messages, muted, onMute, open, onClose, note, wait }: {
  room: Room; view: View; messages: Message[]; muted: string[]; onMute: (ids: string[]) => void; open: boolean; onClose: () => void; note: string; wait: number;
}) {
  const [text, setText] = useState("");
  const [about, setAbout] = useState<number | null>(null); // the message whose sender's options are showing
  const list = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), panel = useRef<HTMLElement>(null), low = useRef(true);
  const me = view.players.find((p) => p.id === view.you), hosting = view.you === view.host, on = view.settings.chat, silenced = view.silenced?.includes(view.you);
  const apart = view.phase !== "lobby" && view.phase !== "over" && (!me?.playing || me.out), last = messages.at(-1);

  useEffect(() => {
    if (low.current || last?.by === view.you) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last?.n, last?.by, view.you, open]);

  // On a phone the panel fits the space the keyboard leaves
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const seen = window.visualViewport;
    const fit = () => {
      panel.current?.style.setProperty("--tall", `${seen!.height}px`);
      panel.current?.style.setProperty("--down", `${seen!.offsetTop}px`);
      list.current?.scrollTo({ top: list.current.scrollHeight });
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (seen) fit();
    seen?.addEventListener("resize", fit);
    seen?.addEventListener("scroll", fit);
    addEventListener("keydown", key);
    return () => { seen?.removeEventListener("resize", fit); seen?.removeEventListener("scroll", fit); removeEventListener("keydown", key); };
  }, [open, onClose]);

  function send(words: string) {
    if (!words.trim()) return;
    room.act({ type: "chat", text: words });
    setText("");
  }

  return (
    <aside ref={panel} aria-label="Chat" className={`imposter-chat flex-col bg-page lg:flex lg:w-80 lg:shrink-0 lg:border-l lg:border-rule ${open ? "flex max-lg:fixed max-lg:inset-x-0 max-lg:z-50" : "hidden"}`}>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule px-4">
        <h2 className="serif flex-1 text-xl font-semibold">Chat</h2>
        {hosting && view.settings.mode !== "steal" && <button className="bare px-1 text-mute" onClick={() => room.act({ type: "settings", settings: { chat: !on } })}>{on ? "Turn off" : "Turn on"}</button>}
        <button className="bare -mr-2 p-2 lg:hidden" aria-label="Close chat" onClick={onClose}><Icon name="close" /></button>
      </header>
      {view.turn === view.you && <button className="go shrink-0 rounded-none py-2.5 lg:hidden" onClick={onClose}>It’s your turn. Give a clue</button>}
      <div ref={list} role="log" aria-label="Messages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3" onScroll={(e) => { const t = e.currentTarget; low.current = t.scrollHeight - t.scrollTop - t.clientHeight < 60; }}>
        {!messages.length && <p className="grid h-full place-items-center text-balance text-center text-sm text-mute">{on ? "No messages yet. Say hi, or start accusing people." : "The host turned chat off."}</p>}
        {messages.map((m, i) => {
          const own = m.by === view.you, first = messages[i - 1]?.by !== m.by || messages[i - 1].out !== m.out;
          return (
            <div key={m.n} className={`imposter-message flex gap-2 ${first ? "mt-3.5" : "mt-1"} ${own ? "justify-end" : ""}`}>
              {!own && <span className="w-7 shrink-0">{first && <Face look={m.look} size={28} />}</span>}
              <div className={`flex min-w-0 max-w-[82%] flex-col ${own ? "items-end" : "items-start"}`}>
                {first && (!own || m.out) && (
                  <p className="mb-1 flex items-center gap-1.5 text-xs text-mute">
                    {!own && <button className="bare p-0 text-xs font-semibold text-ink" aria-expanded={about === m.n} onClick={() => setAbout(about === m.n ? null : m.n)}>{m.name}</button>}
                    {m.out && "out of the game"}
                  </p>
                )}
                {about === m.n && (
                  <p className="mb-1.5 flex flex-wrap gap-1.5">
                    <button className="px-3 py-1 text-xs" onClick={() => { onMute([...muted, m.by]); setAbout(null); }}>Mute for me</button>
                    {hosting && view.silenced.includes(m.by) && <button className="px-3 py-1 text-xs" onClick={() => { room.act({ type: "unmute", id: m.by }); setAbout(null); }}>Let them chat again</button>}
                    {hosting && view.players.some((p) => p.id === m.by) && <button className="px-3 py-1 text-xs" onClick={() => { if (confirm(`Remove ${m.name} from the game?`)) room.act({ type: "remove", id: m.by }); setAbout(null); }}>Remove from game</button>}
                  </p>
                )}
                <p className={`max-w-full rounded-2xl px-3 py-1.5 text-[15px] leading-snug [overflow-wrap:anywhere] ${m.swapped ? "italic" : ""} ${own ? "bg-ink text-page" : "bg-wash"}`}>{m.text}</p>
              </div>
            </div>
          );
        })}
      </div>
      {muted.length > 0 && <p className="shrink-0 px-4 pb-1 text-xs text-mute">{muted.length} muted. <button className="bare p-0 text-xs text-ink underline" onClick={() => onMute([])}>Unmute</button></p>}
      {note && open && <p role="alert" className="shrink-0 px-4 pb-1 text-sm text-(--alarm) lg:hidden">{note}</p>}
      {on && silenced ? <p role="status" className="shrink-0 border-t border-rule p-4 text-center text-sm text-mute">You’re muted for {view.phase === "lobby" || view.phase === "over" ? "the whole next game" : "the rest of this game"}.</p> : on && wait > 0 ? <p role="status" className="shrink-0 border-t border-rule p-4 text-center text-sm tabular-nums text-mute">Timed out for spamming. You can chat again in {Math.ceil(wait)}s.</p> : on ? (
        <div className="shrink-0 border-t border-rule p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">{quick.map((q) => <button key={q} className="shrink-0 border-rule px-2.5 py-1" onClick={() => send(q)}>{q}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input ref={input} value={text} maxLength={longestMessage} onChange={(e) => setText(e.target.value)} placeholder={apart ? "Only others who are out see this" : "Message everyone"} aria-label="Message" autoComplete="off" enterKeyHint="send" className="min-w-0 rounded-full px-4 py-2" />
            <button className="go grid h-11 w-11 shrink-0 place-items-center p-0" aria-label="Send" disabled={!text.trim()}><Icon name="send" /></button>
          </form>
        </div>
      ) : messages.length > 0 && <p className="shrink-0 border-t border-rule p-4 text-center text-sm text-mute">The host turned chat off.</p>}
    </aside>
  );
}
