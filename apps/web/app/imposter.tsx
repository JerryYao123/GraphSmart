"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { colours, fewest, longestClue, looks, most, mostImposters, type Action, type Clue, type Listing, type View } from "@graphsmart/shared/imposter";
import { categories } from "@graphsmart/shared/imposter-words";
import { browse, cleanCode, codeLength, host, join, savedRoom, type Me, type Room, type Snapshot } from "./imposter-room";
import "./imposter.css";

type Someone = View["players"][number];
const meSlot = "graphsmart.imposter.me";
const blank: Snapshot = { code: "", hosting: false, status: "opening", view: null, until: null, note: "", tick: 0 };

/** A round face. The remainder picks the colour and the rest picks the expression. */
function Face({ look, size = 56, masked }: { look: number; size?: number; masked?: boolean }) {
  const hue = (look % colours) * 30 + 8, mood = Math.floor(look / colours) % 4, id = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="block shrink-0" aria-hidden>
      <defs><radialGradient id={id} cx=".35" cy=".25" r=".95"><stop stopColor={`hsl(${hue} 95% 74%)`} /><stop offset=".6" stopColor={`hsl(${hue} 78% 54%)`} /><stop offset="1" stopColor={`hsl(${hue + 24} 75% 36%)`} /></radialGradient></defs>
      <circle cx="32" cy="32" r="31" fill={`url(#${id})`} />
      {masked ? (
        <>
          <path d="M8 25c8-5 16-4 24 0 8-4 16-5 24 0 0 12-6 18-13 18-6 0-8-5-11-5s-5 5-11 5C14 43 8 37 8 25z" fill="#12060d" />
          <path d="M15 29l11 4c-3 4-9 3-11-4zM49 29l-11 4c3 4 9 3 11-4z" fill="#ff3b57" />
        </>
      ) : (
        <g fill="#160d2b" stroke="#160d2b" strokeWidth="3.4" strokeLinecap="round">
          {mood === 0 && <><circle cx="23" cy="29" r="3.2" /><circle cx="41" cy="29" r="3.2" /><path d="M24 41q8 6 16 0" fill="none" /></>}
          {mood === 1 && <><path d="M18 29h9M37 29h9M27 42h10" fill="none" /></>}
          {mood === 2 && <><circle cx="23" cy="28" r="4.6" /><circle cx="41" cy="28" r="4.6" /><circle cx="32" cy="43" r="3" /></>}
          {mood === 3 && <><circle cx="23" cy="29" r="3.2" /><path d="M36 30q5-5 10 0M23 41q10 7 17-2" fill="none" /></>}
        </g>
      )}
    </svg>
  );
}

/** Open lobbies anywhere, as they come and go. */
function Lobbies({ onJoin }: { onJoin: (code: string) => void }) {
  const [list, setList] = useState<Listing[]>([]);
  const [looked, setLooked] = useState(false);
  useEffect(() => {
    const stop = browse(setList), timer = setTimeout(() => setLooked(true), 5000);
    return () => { stop(); clearTimeout(timer); };
  }, []);
  return (
    <section className="imposter-panel mt-4 p-5 text-left">
      <h2 className="flex items-center gap-2.5 font-semibold"><span className={`h-2.5 w-2.5 rounded-full ${list.length ? "live-dot bg-emerald-400" : "bg-white/30"}`} />Open lobbies</h2>
      {list.length ? (
        <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
          {list.map((l) => (
            <li key={l.code} className="imposter-pop flex items-center gap-3 rounded-2xl bg-white/8 p-2.5">
              <Face look={l.look} size={46} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{l.name}’s lobby</span>
                <span className="block text-sm text-white/65">{l.players} of {most} players{l.playing && ", game on now"}</span>
              </span>
              <button className="shrink-0 px-5 py-2.5 text-base" disabled={l.players >= most} aria-label={`Join ${l.name}’s lobby`} onClick={() => onJoin(l.code)}>{l.players >= most ? "Full" : "Join"}</button>
            </li>
          ))}
        </ul>
      ) : <p role="status" className="mt-2 text-sm text-white/65">{looked ? "None right now. Host a game and it’ll show up here for everyone." : "Looking for lobbies…"}</p>}
    </section>
  );
}

function Home({ start, code: given, note }: { start: (me: Me, code?: string) => void; code: string; note: string }) {
  const [me, setMe] = useState<Me>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(meSlot) ?? "null");
      if (saved?.name !== undefined) return { name: String(saved.name), look: Number(saved.look) || 0 };
    } catch { /* starts fresh */ }
    return { name: "", look: Math.floor(Math.random() * looks) };
  });
  const [code, setCode] = useState(given);
  const [nameless, setNameless] = useState(false);
  const nameBox = useRef<HTMLInputElement>(null);
  const named = me.name.trim().length > 0;

  function go(to?: string) {
    try {
      localStorage.setItem(meSlot, JSON.stringify(me));
    } catch { /* asked again next time */ }
    start(me, to);
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4.5rem)] max-w-md flex-col justify-center pb-10 pt-2 text-center">
      <h1 className="imposter-title text-6xl font-bold sm:text-7xl" aria-label="Imposter">Imp<i>o</i>ster</h1>
      <p className="mx-auto mt-3 max-w-sm text-balance text-white/75">Everyone gets the secret word, except the imposter, who only gets a hint. Give clues, spot the bluff, vote them out.</p>
      <div className="imposter-panel mt-7 p-5">
        <div className="flex items-center gap-4">
          <button className="bare group relative p-0" aria-label="Change your face" onClick={() => setMe({ ...me, look: (me.look + 13) % looks })}>
            <Face look={me.look} size={76} />
            <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-white text-sm text-[#140b2e]" aria-hidden>↻</span>
          </button>
          <input ref={nameBox} value={me.name} maxLength={14} placeholder="Your name" aria-label="Your name" autoComplete="off" onChange={(e) => { setMe({ ...me, name: e.target.value }); setNameless(false); }} />
        </div>
        {nameless && <p role="alert" className="mt-3 text-sm text-red-300">Type your name first, then join.</p>}
        {!given && <button className="go mt-5 w-full" disabled={!named} onClick={() => go()}>Host a game</button>}
        {!given && <p className="my-4 flex items-center gap-3 text-sm text-white/50 before:h-px before:flex-1 before:bg-white/15 after:h-px after:flex-1 after:bg-white/15">or join a friend’s</p>}
        <form className={`flex gap-2 ${given ? "mt-5" : ""}`} onSubmit={(e) => { e.preventDefault(); if (named && code.length === codeLength) go(code); }}>
          <input value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="CODE" aria-label="Game code" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="text-center font-mono font-bold uppercase tracking-[0.35em]" />
          <button className={given ? "go shrink-0" : "shrink-0 px-6 text-base"} disabled={!named || code.length < codeLength}>Join</button>
        </form>
      </div>
      {!given && <Lobbies onJoin={(to) => {
        if (named) return go(to);
        setNameless(true);
        nameBox.current?.focus();
      }} />}
      {note && <p role="alert" className="imposter-pop mt-4 rounded-xl bg-red-500/20 px-4 py-3 text-sm text-red-100">{note}</p>}
      <p className="mt-5 text-xs text-white/50">{fewest} to {most} players, one device each. New lobbies are listed here for anyone using GraphSmart, unless the host switches that off.</p>
    </div>
  );
}

function Choice<T extends string | number | boolean>({ name, value, options, onPick }: { name: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="border-t border-white/10 py-3 text-left first:border-0">
      <legend className="float-left w-full pb-2 text-sm text-white/70">{name}</legend>
      <div className="pick clear-both">{options.map(([v, label]) => <button key={String(v)} aria-pressed={v === value} onClick={() => onPick(v)}>{label}</button>)}</div>
    </fieldset>
  );
}

function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}#imposter/${code}`;
  const squares = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(link);
    qr.make();
    const n = qr.getModuleCount();
    let path = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { n, path };
  }, [link]);

  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title: "Imposter", text: `Join my game of Imposter. Code: ${code}`, url: link });
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* closed without sharing */ }
  }

  return (
    <section className="imposter-panel flex flex-wrap items-center justify-center gap-x-7 gap-y-4 p-5">
      <div className="text-center">
        <p className="text-sm text-white/70">Join with the code</p>
        <p className="mt-1 flex justify-center gap-1.5" aria-label={code.split("").join(" ")}>
          {[...code].map((c, i) => <span key={i} className="imposter-pop grid h-16 w-13 place-items-center rounded-xl bg-white font-mono text-4xl font-bold text-[#140b2e]" style={{ animationDelay: `${i * 90}ms` }}>{c}</span>)}
        </p>
        <button className="mt-3 px-5 py-2" onClick={share}>{copied ? "Link copied" : "Share link"}</button>
      </div>
      <svg viewBox={`-2 -2 ${squares.n + 4} ${squares.n + 4}`} className="h-32 w-32 rounded-xl bg-white" role="img" aria-label="QR code to join" shapeRendering="crispEdges"><path d={squares.path} fill="#140b2e" /></svg>
    </section>
  );
}

function Lobby({ room, view, code }: { room: Room; view: View; code: string }) {
  const hosting = view.you === view.host, s = view.settings, here = view.players.filter((p) => !p.away).length;
  const set = (settings: Partial<View["settings"]>) => room.act({ type: "settings", settings });
  const limit = mostImposters(Math.max(here, fewest)), imposters = Math.min(s.imposters, limit);
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      <Invite code={code} />
      <section className="imposter-panel p-5">
        <h2 className="text-sm text-white/70">{view.players.length} {view.players.length === 1 ? "player" : "players"}</h2>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-4">
          {view.players.map((p) => (
            <li key={p.id} className={`imposter-pop relative w-20 text-center ${p.away ? "opacity-40" : ""}`}>
              <span className="mx-auto block w-fit"><Face look={p.look} size={60} /></span>
              <span className="mt-1 block truncate text-sm font-medium">{p.name}</span>
              <span className="block text-xs text-white/55">{p.away ? "Away" : p.id === view.host ? "Host" : p.id === view.you ? "You" : ""}{p.points > 0 && ` ${p.points} pts`}</span>
              {hosting && p.id !== view.host && <button aria-label={`Remove ${p.name}`} className="absolute -top-1 right-0 grid h-7 w-7 place-items-center rounded-full p-0 text-sm" onClick={() => room.act({ type: "remove", id: p.id })}>×</button>}
            </li>
          ))}
        </ul>
      </section>
      {hosting ? (
        <>
          <section className="imposter-panel px-5 py-2">
            <Choice name="Who can join" value={s.listed} options={[[true, "Anyone, from the lobby list"], [false, "Only with the code"]]} onPick={(v) => set({ listed: v })} />
            <Choice name="Imposters" value={imposters} options={Array.from({ length: Math.max(limit, 1) }, (_, i): [number, string] => [i + 1, String(i + 1)])} onPick={(v) => set({ imposters: v })} />
            <Choice name="Rounds of clues before each vote" value={s.rounds} options={[1, 2, 3, 4, 5].map((n) => [n, String(n)])} onPick={(v) => set({ rounds: v })} />
            <Choice name="Time for each clue" value={s.seconds} options={[[30, "30s"], [45, "45s"], [60, "60s"], [90, "90s"], [0, "No limit"]]} onPick={(v) => set({ seconds: v })} />
            <Choice name="Clues are" value={s.aloud} options={[[false, "Typed in"], [true, "Said out loud"]]} onPick={(v) => set({ aloud: v })} />
            <Choice name="Words from" value={s.category} options={[["", "Everything"], ...categories.map((c): [string, string] => [c, c])]} onPick={(v) => set({ category: v })} />
          </section>
          <button className="go w-full" disabled={here < fewest} onClick={() => room.act({ type: "start" })}>{here < fewest ? `Waiting for ${fewest - here} more` : "Start the game"}</button>
        </>
      ) : <p className="text-center text-white/75">{imposters} {imposters === 1 ? "imposter" : "imposters"}, {s.rounds} {s.rounds === 1 ? "round" : "rounds"} before each vote, words from {s.category || "everything"}. Waiting for the host to start.</p>}
    </div>
  );
}

/** Tap to look. During play it turns itself back over, in case someone is peeking. */
function Card({ view, small, onSeen }: { view: View; small?: boolean; onSeen?: () => void }) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!up || !small) return;
    const timer = setTimeout(() => setUp(false), 4000);
    return () => clearTimeout(timer);
  }, [up, small]);
  const bad = view.role === "imposter";
  return (
    <div className={`imposter-card mx-auto ${small ? "h-24 w-full max-w-sm" : "h-80 w-60"}`}>
      <button aria-pressed={up} aria-label={up ? "Hide your card" : "Look at your card"} onClick={() => { setUp(!up); onSeen?.(); }}>
        <span className="imposter-side imposter-back" aria-hidden={up}>
          {!small && <span className="text-7xl font-bold">?</span>}
          <span className="text-base font-semibold">{small ? "Tap to check your card" : "Tap to look"}</span>
          {!small && <span className="text-sm font-normal text-white/80">Don’t let anyone see</span>}
        </span>
        <span className="imposter-side imposter-front" aria-hidden={!up}>
          {up && <>
            <span className="text-sm font-normal text-white/70">{bad ? "You’re the imposter. Your hint is" : "The secret word is"}</span>
            <span className={`text-balance font-bold tracking-tight ${small ? "text-2xl" : "text-4xl"}`}>{bad ? view.hint : view.word}</span>
            {!small && <span className="mt-2 text-sm font-normal text-white/70">{bad ? "Blend in. Work out the word from everyone’s clues." : "Give clues that prove you know it, without giving it away."}</span>}
          </>}
        </span>
      </button>
    </div>
  );
}

function useCountdown(until: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? null : Math.max(0, (until - now) / 1000);
}

function Table({ view, until }: { view: View; until: number | null }) {
  const seated = view.players.filter((p) => p.playing), mine = Math.max(0, seated.findIndex((p) => p.id === view.you)), n = seated.length;
  const angle = (i: number) => 90 + ((i - mine) * 360) / n, size = n > 8 ? 42 : n > 6 ? 52 : 62;
  const speaker = seated.findIndex((p) => p.id === view.turn), left = useCountdown(until);
  // The light takes the short way round
  const beam = useRef(90);
  if (speaker >= 0) beam.current += ((angle(speaker) - beam.current + 540) % 360 + 360) % 360 - 180;
  const said = new Map(view.clues.filter((c) => c.round === view.round).map((c) => [c.by, c.text]));
  const within = ((view.round - 1) % view.settings.rounds) + 1, name = seated[speaker]?.name, ring = 2 * Math.PI * 47;

  return (
    <div className="imposter-table" style={{ aspectRatio: n > 8 ? "1 / 1.12" : undefined }}>
      {speaker >= 0 && <div className="imposter-beam" style={{ rotate: `${beam.current}deg` }} />}
      <div className="imposter-felt" />
      {left !== null && view.settings.seconds > 0 && (
        <svg viewBox="0 0 100 100" className="absolute left-[16%] top-1/2 w-[68%] -translate-y-1/2 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="47" fill="none" stroke={left < 10 ? "#ff4d67" : "#c4b1ff"} strokeWidth="1.6" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - left / view.settings.seconds)} style={{ transition: "stroke-dashoffset 0.25s linear" }} />
        </svg>
      )}
      <div className="absolute inset-[24%] flex flex-col items-center justify-center text-center">
        {view.phase === "clue" ? (
          <>
            <p className="text-xs text-white/65 sm:text-sm">Round {within} of {view.settings.rounds}</p>
            <p key={view.turn} aria-live="polite" className="imposter-pop mt-1 max-w-full truncate text-xl font-bold sm:text-3xl">{view.turn === view.you ? "Your turn" : name}</p>
            {left !== null ? <p className={`text-lg tabular-nums ${left < 10 ? "text-red-300" : "text-white/70"}`}>{Math.ceil(left)}</p> : <p className="text-sm text-white/65">{view.turn === view.you ? "Give a clue" : "is thinking"}</p>}
          </>
        ) : (
          <>
            <p className="text-xs text-white/65 sm:text-sm">{view.imposterCount} {view.imposterCount === 1 ? "imposter" : "imposters"} at this table</p>
            <p className="mt-1 text-xl font-bold sm:text-3xl">{view.phase === "vote" ? "Time to vote" : "Check your card"}</p>
          </>
        )}
      </div>
      {seated.map((p, i) => {
        const a = (angle(i) * Math.PI) / 180, clue = view.phase === "clue" ? said.get(p.id) : undefined;
        return (
          <div key={p.id} className="imposter-seat" data-speaking={i === speaker} data-out={p.out} style={{ left: `${50 + (n > 8 ? 43 : 41) * Math.cos(a)}%`, top: `${49 + (n > 8 ? 43 : 40) * Math.sin(a)}%` }}>
            <div className="imposter-face">
              <Face look={p.look} size={size} />
              {p.done && <span className="imposter-pop absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-emerald-400 text-xs font-bold text-[#04231b]" aria-label="Ready">✓</span>}
            </div>
            <span className="relative mt-1 max-w-full truncate rounded-md bg-[#0c0819]/80 px-1.5 text-xs font-semibold">{p.id === view.you ? "You" : p.name}{p.away && !p.out ? " (away)" : ""}</span>
            {clue !== undefined && <span className={`imposter-say ${n > 6 ? "max-sm:hidden" : ""}`} title={clue ?? undefined}>{clue === null ? "…" : clue || "✓ said it"}</span>}
          </div>
        );
      })}
    </div>
  );
}

const words = (clues: Clue[], id: string) => clues.filter((c) => c.by === id);
const Said = ({ clues }: { clues: Clue[] }) => (
  <span className="flex flex-wrap gap-1.5">
    {clues.map((c) => <span key={c.round} className={`rounded-lg px-2 py-0.5 text-sm font-normal ${c.text ? "bg-white/12" : "text-white/45"}`}>{c.text === null ? "missed" : c.text || "said out loud"}</span>)}
    {!clues.length && <span className="text-sm font-normal text-white/45">No clues yet</span>}
  </span>
);

function ClueForm({ room, view, tick }: { room: Room; view: View; tick: number }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const mine = view.turn === view.you;
  useEffect(() => {
    if (!mine) return setText("");
    input.current?.focus();
    navigator.vibrate?.(120);
  }, [mine, view.round]);
  void tick;
  if (!mine) return null;
  if (view.settings.aloud) return <button className="go w-full" onClick={() => room.act({ type: "clue", text: "" })}>I’ve said my clue</button>;
  return (
    <form className="imposter-pop flex gap-2" onSubmit={(e) => { e.preventDefault(); room.act({ type: "clue", text }); }}>
      <input ref={input} value={text} maxLength={longestClue} onChange={(e) => setText(e.target.value)} placeholder="Your sneaky clue" aria-label="Your clue" autoComplete="off" enterKeyHint="send" />
      <button className="go shrink-0" disabled={!text.trim()}>Say it</button>
    </form>
  );
}

function Voting({ room, view }: { room: Room; view: View }) {
  const [pick, setPick] = useState("");
  const me = view.players.find((p) => p.id === view.you), can = Boolean(me?.playing && !me.out && !me.done);
  const running = view.players.filter((p) => p.playing && !p.out), voted = running.filter((p) => p.done).length, chosen = running.find((p) => p.id === pick);
  return (
    <section className="imposter-panel p-4">
      <h2 className="text-lg font-semibold">{can ? "Who’s bluffing?" : me?.done ? "Vote locked in" : "They’re voting"}</h2>
      <p className="text-sm text-white/65">{voted} of {running.length} have voted</p>
      <ul className="mt-3 space-y-2">
        {running.map((p) => (
          <li key={p.id}>
            <button disabled={!can || p.id === view.you} aria-pressed={pick === p.id} onClick={() => setPick(p.id)}
              className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left disabled:!opacity-100 ${pick === p.id ? "!border-red-400 !bg-red-500/25" : ""}`}>
              <Face look={p.look} size={44} />
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{p.name}{p.id === view.you && " (you)"}</span><Said clues={words(view.clues, p.id)} /></span>
              {p.done && <span className="text-emerald-300" aria-label="Has voted">✓</span>}
            </button>
          </li>
        ))}
      </ul>
      {can && <button className="go mt-4 w-full" disabled={!chosen} onClick={() => room.act({ type: "vote", for: pick })}>{chosen ? `Vote out ${chosen.name}` : "Pick someone"}</button>}
    </section>
  );
}

function Result({ view }: { view: View }) {
  const { votes, out, caught } = view.verdict!, by = (id: string) => view.players.find((p) => p.id === id);
  const tally = Object.entries(Object.groupBy(Object.entries(votes), ([, id]) => id)).map(([id, list]) => ({ p: by(id), voters: (list ?? []).map(([v]) => by(v)) })).sort((a, b) => b.voters.length - a.voters.length);
  const gone = out ? by(out) : undefined;
  return (
    <div className="mx-auto max-w-xl py-6 text-center">
      <h2 className="text-sm text-white/70">The votes are in</h2>
      <ul className="mt-4 space-y-2">
        {tally.map(({ p, voters }, i) => p && (
          <li key={p.id} className="imposter-panel imposter-late flex items-center gap-3 p-2.5 text-left" style={{ "--after": `${i * 0.18}s` } as React.CSSProperties}>
            <Face look={p.look} size={44} /><span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
            <span className="flex -space-x-2">{voters.map((v, j) => v && <span key={v.id} className="imposter-late" title={v.name} style={{ "--after": `${0.5 + j * 0.22}s` } as React.CSSProperties}><Face look={v.look} size={28} /></span>)}</span>
            <b className="w-6 text-right text-xl tabular-nums">{voters.length}</b>
          </li>
        ))}
      </ul>
      {gone ? (
        <div className="mt-8" role="status">
          <span className="imposter-late mx-auto block w-fit" style={{ "--after": "1.8s" } as React.CSSProperties}><Face look={gone.look} size={120} masked={caught} /></span>
          <p className="imposter-late mt-3 text-xl text-white/80" style={{ "--after": "2s" } as React.CSSProperties}>{gone.id === view.you ? "You were" : `${gone.name} was`}</p>
          <p className={`imposter-stamp text-balance text-5xl font-bold tracking-tight sm:text-6xl ${caught ? "text-[#ff5a72]" : "text-emerald-300"}`} style={{ "--after": "3s" } as React.CSSProperties}>{caught ? (view.imposterCount > 1 ? "an imposter" : "the imposter") : "innocent"}</p>
        </div>
      ) : <p role="status" className="imposter-stamp mt-10 text-4xl font-bold" style={{ "--after": "1.8s" } as React.CSSProperties}>{tally.length ? "It’s a tie. Nobody goes." : "No votes. Nobody goes."}</p>}
    </div>
  );
}

function Over({ view }: { view: View }) {
  const group = view.winner === "group", bad = view.players.filter((p) => view.imposters!.includes(p.id));
  const pieces = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ left: `${(i * 37) % 100}%`, background: ["#7a45ff", "#ff7a3d", "#34d399", "#f9d65c", "#ff5a9e"][i % 5], animationDuration: `${3 + ((i * 7) % 30) / 10}s`, animationDelay: `-${(i * 13) % 60 / 10}s` })), []);
  const scores = view.players.filter((p) => p.points).sort((a, b) => b.points - a.points);
  return (
    <div className="relative mx-auto max-w-xl py-6 text-center">
      {group && <div className="imposter-confetti">{pieces.map((style, i) => <span key={i} style={style} />)}</div>}
      <h2 role="status" className="imposter-stamp text-balance text-5xl font-bold tracking-tight sm:text-6xl" style={{ "--after": "0.1s" } as React.CSSProperties}>{group ? "The group wins" : bad.length > 1 ? "The imposters win" : "The imposter wins"}</h2>
      <div className="imposter-late mt-7 flex flex-wrap justify-center gap-5" style={{ "--after": "0.7s" } as React.CSSProperties}>
        {bad.map((p) => <div key={p.id}><span className="mx-auto block w-fit"><Face look={p.look} size={104} masked /></span><p className="mt-2 text-lg font-semibold">{p.id === view.you ? "You" : p.name}</p></div>)}
      </div>
      <div className="imposter-panel imposter-late mt-7 p-5" style={{ "--after": "1.3s" } as React.CSSProperties}>
        <p className="text-sm text-white/70">The secret word was</p>
        <p className="text-balance text-4xl font-bold tracking-tight">{view.word}</p>
        <p className="mt-1 text-sm text-white/70">The hint was “{view.hint}”</p>
      </div>
      {scores.length > 0 && (
        <ol className="imposter-late mt-4 flex flex-wrap justify-center gap-2" style={{ "--after": "1.8s" } as React.CSSProperties} aria-label="Scores">
          {scores.map((p) => <li key={p.id} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm"><Face look={p.look} size={26} />{p.name} <b>{p.points}</b></li>)}
        </ol>
      )}
    </div>
  );
}

function Play({ room, view, snap }: { room: Room; view: View; snap: Snapshot }) {
  const [seen, setSeen] = useState(false);
  const hosting = view.you === view.host, me = view.players.find((p) => p.id === view.you) as Someone | undefined;
  const watching = !me?.playing || me.out;
  const tell = (action: Action) => () => room.act(action);

  if (view.phase === "result" || view.phase === "over") return (
    <div className="pb-28">
      {view.phase === "result" ? <Result key={view.round} view={view} /> : <Over view={view} />}
      <div className="imposter-late mx-auto flex max-w-xl flex-wrap justify-center gap-3" style={{ "--after": view.phase === "result" ? "4s" : "2.2s" } as React.CSSProperties}>
        {!hosting ? <p className="text-white/70">Waiting for the host</p> : view.phase === "result" ? <button className="go" onClick={tell({ type: "next" })}>Continue</button> : (
          <><button className="go" onClick={tell({ type: "start" })}>Play again</button><button className="px-5 text-base" onClick={tell({ type: "lobby" })}>Back to lobby</button></>
        )}
      </div>
    </div>
  );

  if (view.phase === "reveal" && !watching) return (
    <div className="mx-auto max-w-xl pb-10 text-center">
      <p className="mb-5 mt-2 text-white/75">{view.imposterCount === 1 ? "One of you is" : `${view.imposterCount} of you are`} about to lie to everyone.</p>
      <Card view={view} onSeen={() => setSeen(true)} />
      <button className="go mt-7 min-w-60" disabled={!seen || me!.done} onClick={tell({ type: "ready" })}>{me!.done ? "Waiting for the others" : "I’m ready"}</button>
      <ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Who is ready">
        {view.players.filter((p) => p.playing).map((p) => <li key={p.id} title={p.name} className={`transition-opacity ${p.done ? "" : "opacity-30"}`}><Face look={p.look} size={36} /></li>)}
      </ul>
      {hosting && me!.done && <button className="mt-5" onClick={tell({ type: "skip" })}>Start without them</button>}
    </div>
  );

  return (
    <div className="grid items-start gap-5 pb-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10">
      <div className={view.phase === "vote" ? "max-lg:hidden" : ""}><Table view={view} until={snap.until} /></div>
      <div className="space-y-4 lg:pt-6">
        {me?.out && <p className="imposter-panel p-4 text-center">You were voted out. Keep a straight face and watch.</p>}
        {!me?.playing && <p className="imposter-panel p-4 text-center">You’ll be dealt in when the next game starts.</p>}
        {view.phase === "clue" && !watching && <ClueForm room={room} view={view} tick={snap.tick} />}
        {view.role && !me?.out && view.phase !== "vote" && <Card view={view} small />}
        {view.phase === "vote" ? <><Voting key={view.round} room={room} view={view} />{view.role && !me?.out && <Card view={view} small />}</> : view.phase === "clue" && view.clues.length > 0 && (
          <section className="imposter-panel p-4">
            <h2 className="mb-1 text-sm text-white/70">Clues so far</h2>
            <ul>{view.players.filter((p) => p.playing && !p.out).map((p) => <li key={p.id} className="flex items-center gap-3 border-t border-white/10 py-2 first:border-0"><Face look={p.look} size={32} /><span className="w-20 shrink-0 truncate text-sm font-semibold">{p.name}</span><Said clues={words(view.clues, p.id)} /></li>)}</ul>
          </section>
        )}
        {hosting && (view.phase === "clue" ? <button onClick={tell({ type: "skip" })}>Skip this turn</button> : view.phase === "vote" && <button onClick={() => confirm("Close the vote before everyone has voted?") && room.act({ type: "close" })}>Close the vote now</button>)}
      </div>
    </div>
  );
}

export default function Imposter({ code = "" }: { code?: string }) {
  const [snap, setSnap] = useState<Snapshot>(blank);
  const [room, setRoom] = useState<Room | null>(null);
  const [note, setNote] = useState("");
  const current = useRef<Room | null>(null);
  const given = cleanCode(code), playing = snap.view !== null;

  const enter = useCallback((make: (update: (change: Partial<Snapshot>) => void) => Room) => {
    setNote("");
    setSnap(blank);
    let mine: Room | null = null;
    // A room that has been left can still have news on the way
    const live = () => mine === null || current.current === mine;
    mine = make((change) => {
      if (!live()) return;
      if (change.status === "ended") {
        current.current = null;
        setRoom(null);
        setSnap(blank);
        setNote(change.note ?? "");
      } else setSnap((old) => ({ ...old, ...change }));
    });
    current.current = mine;
    setRoom(mine);
  }, []);

  // After a reload, goes straight back to the same seat
  useEffect(() => {
    const saved = savedRoom();
    if (saved && (!given || given === saved.code)) {
      if (saved.kind === "host") enter((update) => host({ name: "", look: 0 }, update, saved));
      else enter((update) => join(saved.code, saved.me, update, saved));
    }
    return () => { current.current?.close(); current.current = null; };
  }, [enter, given]);

  // Keeps phones from going to sleep in the middle of a game
  useEffect(() => {
    if (!playing) return;
    let lock: WakeLockSentinel | undefined;
    const ask = () => { if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {}); };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => { document.removeEventListener("visibilitychange", ask); lock?.release(); };
  }, [playing]);

  function leave() {
    if (room && playing && !confirm(snap.hosting ? "End the game for everyone?" : "Leave this game?")) return;
    current.current?.leave();
    current.current = null;
    setRoom(null);
    setSnap(blank);
    if (!room) location.hash = "";
  }

  const view = snap.view;
  const mood = view?.phase === "over" ? (view.winner === "group" ? "win" : "danger") : view?.phase === "vote" || view?.phase === "result" ? "danger" : "calm";
  return (
    <div data-theme="dark" data-mood={mood} className="imposter fixed inset-0 z-40 overflow-y-auto overscroll-contain">
      <div className="imposter-sky" />
      <div className="relative mx-auto max-w-6xl px-4 pb-[env(safe-area-inset-bottom)]">
        <header className="flex h-16 items-center justify-between gap-3">
          <button className="px-4 py-2" onClick={leave}>{room ? "Leave" : "Back"}</button>
          {view && view.phase !== "lobby" && <p className="font-mono text-sm font-bold tracking-[0.25em] text-white/60" aria-label="Game code">{snap.code}</p>}
        </header>
        {snap.status === "lost" && <p role="status" className="mb-3 rounded-xl bg-amber-400/20 px-4 py-2.5 text-center text-sm text-amber-100">Lost the host. Trying to get back in…</p>}
        {snap.note && room && <p key={snap.note} role="alert" className="imposter-pop mb-3 rounded-xl bg-red-500/25 px-4 py-2.5 text-center text-sm text-red-50">{snap.note}</p>}
        {!room ? <Home key={given} start={(me, to) => enter((update) => (to ? join(to, me, update) : host(me, update)))} code={given} note={note} />
          : !view || (snap.status === "opening" && snap.hosting) ? <p role="status" className="grid min-h-[60vh] place-items-center text-lg text-white/75">{snap.hosting ? "Setting the table…" : "Finding the game…"}</p>
          : view.phase === "lobby" ? <Lobby room={room} view={view} code={snap.code} />
          : <Play key={view.phase === "reveal" ? `deal-${view.players.map((p) => p.points)}` : "play"} room={room} view={view} snap={snap} />}
      </div>
    </div>
  );
}
