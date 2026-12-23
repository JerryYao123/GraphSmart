"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Newsreader } from "next/font/google";
import qrcode from "qrcode-generator";
import { fewest, longestClue, longestGuess, looks, most, mostImposters, type Action, type Clue, type Listing, type View } from "@graphsmart/shared/imposter";
import { categories } from "@graphsmart/shared/imposter-words";
import { browse, cleanCode, codeLength, host, join, savedRoom, type Me, type Room, type Snapshot } from "./imposter-room";
import { Chat } from "./imposter-chat";
import { Face, FaceEditor, palette } from "./imposter-face";
import { toggleTheme, useDark } from "./theme";
import { Icon } from "./ui";
import "./imposter.css";

const news = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-news", display: "swap", preload: false });

type Someone = View["players"][number];
const meSlot = "graphsmart.imposter.me";
function readMe(): Me | null {
  try {
    const saved = JSON.parse(localStorage.getItem(meSlot) ?? "null");
    return saved?.name === undefined ? null : { name: String(saved.name), look: Number(saved.look) || 0 };
  } catch {
    return null;
  }
}
function keepMe(me: Me) {
  try {
    localStorage.setItem(meSlot, JSON.stringify(me));
  } catch { /* asked again next time */ }
}
const blank: Snapshot = { code: "", hosting: false, status: "opening", view: null, until: null, note: "", tick: 0 };

/** Open lobbies anywhere, as they come and go. */
function Lobbies({ onJoin }: { onJoin: (code: string) => void }) {
  const [list, setList] = useState<Listing[]>([]);
  const [looked, setLooked] = useState(false);
  useEffect(() => {
    const stop = browse(setList), timer = setTimeout(() => setLooked(true), 5000);
    return () => { stop(); clearTimeout(timer); };
  }, []);
  return (
    <section className="imposter-panel text-left">
      <h2 className="serif flex items-baseline justify-between text-2xl font-semibold">Open lobbies{list.length > 0 && <span className="font-sans text-sm font-normal tracking-normal text-mute">{list.length}</span>}</h2>
      {list.length ? (
        <ul className="mt-2 max-h-96 overflow-y-auto">
          {list.map((l) => (
            <li key={l.code} className="imposter-pop flex items-center gap-3 border-t border-rule py-3 first:border-0">
              <Face look={l.look} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{l.name}’s lobby</span>
                <span className="block text-sm text-mute">{l.players} of {most} players{l.playing && ", game on now"}</span>
              </span>
              <button className="shrink-0 px-5 py-2 text-base" disabled={l.players >= most} aria-label={`Join ${l.name}’s lobby`} onClick={() => onJoin(l.code)}>{l.players >= most ? "Full" : "Join"}</button>
            </li>
          ))}
        </ul>
      ) : <p role="status" className="mt-2 text-mute">{looked ? "None right now. Host a game and it’ll show up here for everyone." : "Looking for lobbies…"}</p>}
    </section>
  );
}

function Home({ start, code: given, note }: { start: (me: Me, code?: string) => void; code: string; note: string }) {
  const [me, setMe] = useState<Me>(() => readMe() ?? { name: "", look: Math.floor(Math.random() * looks) });
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(given);
  const [nameless, setNameless] = useState(false);
  const nameBox = useRef<HTMLInputElement>(null);
  const named = me.name.trim().length > 0;

  function go(to?: string) {
    keepMe(me);
    start(me, to);
  }

  return (
    <div className={`mx-auto pb-10 pt-6 sm:pt-12 ${given ? "max-w-md" : "max-w-md md:max-w-4xl"}`}>
      <div className="text-center">
        <h1 className="imposter-title serif text-7xl font-bold leading-none sm:text-8xl" aria-label="Imposter">Imp<i>o</i>ster</h1>
        <p className="serif mx-auto mt-4 max-w-md text-balance text-xl leading-snug tracking-normal text-mute">Everyone gets the secret word, except the imposter, who only gets a hint. Spot the bluff.</p>
      </div>
      <div className={`mt-9 grid gap-9 ${given ? "" : "md:grid-cols-2 lg:gap-12"}`}>
        <div className="imposter-panel">
          <div className="flex items-center gap-5">
            <button className="bare shrink-0 p-0 text-center" onClick={() => setEditing(true)}>
              <Face look={me.look} size={96} />
              <span className="mt-1.5 block text-sm font-medium underline underline-offset-4">Customize</span>
            </button>
            <label className="min-w-0 flex-1 text-sm font-medium">Your name
              <input ref={nameBox} value={me.name} maxLength={14} className="mt-1.5 font-normal" autoComplete="off" aria-invalid={nameless} onChange={(e) => { setMe({ ...me, name: e.target.value }); setNameless(false); }} />
            </label>
          </div>
          {nameless && <p role="alert" className="mt-3 text-sm text-(--alarm)">Type your name first, then join.</p>}
          {!given && <button className="go mt-6 w-full" disabled={!named} onClick={() => go()}>Host a game</button>}
          {!given && <p className="my-4 flex items-center gap-3 text-sm text-mute before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">or join with a code</p>}
          <form className={`flex gap-2 ${given ? "mt-6" : ""}`} onSubmit={(e) => { e.preventDefault(); if (named && code.length === codeLength) go(code); }}>
            <input value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="CODE" aria-label="Game code" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="min-w-0 text-center font-bold uppercase tracking-[0.35em]" />
            <button className={given ? "go shrink-0" : "shrink-0 px-7 text-base"} disabled={!named || code.length < codeLength}>Join</button>
          </form>
          {note && <p role="alert" className="imposter-pop mt-4 text-sm text-(--alarm)">{note}</p>}
        </div>
        {!given && <Lobbies onJoin={(to) => {
          if (named) return go(to);
          setNameless(true);
          nameBox.current?.focus();
        }} />}
      </div>
      <p className="mt-9 text-center text-sm text-mute">{fewest} to {most} players, one device each. New lobbies are listed for anyone using GraphSmart, unless the host switches that off.</p>
      {editing && <FaceEditor look={me.look} onSave={(look) => { setMe({ ...me, look }); keepMe({ ...me, look }); }} onClose={() => setEditing(false)} />}
    </div>
  );
}

function Choice<T extends string | number | boolean>({ name, value, options, onPick }: { name: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="border-t border-rule py-3.5 text-left first:border-0">
      <legend className="float-left w-full pb-2 text-sm font-medium">{name}</legend>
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
    <section className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5 py-4">
      <div className="text-center">
        <p className="serif text-2xl font-semibold">Join with the code</p>
        <p className="mt-3 flex justify-center gap-1.5" aria-label={code.split("").join(" ")}>
          {[...code].map((c, i) => <span key={i} className="imposter-tile" style={{ animationDelay: `${i * 140}ms` }}>{c}</span>)}
        </p>
        <button className="mt-4 px-5 py-2" onClick={share}>{copied ? "Link copied" : "Share link"}</button>
      </div>
      <svg viewBox={`-2 -2 ${squares.n + 4} ${squares.n + 4}`} className="h-36 w-36 bg-white" role="img" aria-label="QR code to join" shapeRendering="crispEdges"><path d={squares.path} fill="#121212" /></svg>
    </section>
  );
}

function Lobby({ room, view, code }: { room: Room; view: View; code: string }) {
  const s = view.settings, here = view.players.filter((p) => !p.away).length;
  const set = (settings: Partial<View["settings"]>) => room.act({ type: "settings", settings });
  const [editing, setEditing] = useState(false), me = view.players.find((p) => p.id === view.you);
  const limit = mostImposters(Math.max(here, fewest)), imposters = Math.min(s.imposters, limit);
  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-10">
      <Invite code={code} />
      <section className="imposter-panel">
        <div className="flex items-baseline justify-between">
          <h2 className="serif text-2xl font-semibold">{view.players.length} {view.players.length === 1 ? "player" : "players"}</h2>
          <button className="bare p-0 underline underline-offset-4" onClick={() => setEditing(true)}>Change your picture</button>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-3 gap-y-4">
          {view.players.map((p) => (
            <li key={p.id} className={`imposter-pop relative w-20 text-center ${p.away ? "opacity-40" : ""}`}>
              <span className="mx-auto block w-fit"><Face look={p.look} size={64} /></span>
              <span className="mt-1 block truncate text-sm font-medium">{p.name}</span>
              <span className="block text-xs text-mute">{p.away ? "Away" : p.id === view.host ? "Host" : p.id === view.you ? "You" : ""}{p.points > 0 && ` ${p.points} pts`}</span>
              {view.boss && p.id !== view.host && p.id !== view.you && <button aria-label={`Remove ${p.name}`} className="absolute -top-1 right-0 grid h-7 w-7 place-items-center bg-page p-0 text-sm" onClick={() => room.act({ type: "remove", id: p.id })}>×</button>}
            </li>
          ))}
        </ul>
      </section>
      {view.boss ? (
          <section className="imposter-panel !pt-0">
            <Choice name="Game mode" value={s.mode} options={[["classic", "Classic"], ["steal", "Steal the word"]]} onPick={(v) => set({ mode: v })} />
            {s.mode === "steal" && <p className="-mt-1 pb-3.5 text-sm text-mute">If an imposter types the secret word in the chat, they win on the spot. The words are harder to guess.</p>}
            <Choice name="Who can join" value={s.listed} options={[[true, "Anyone, from the lobby list"], [false, "Only with the code"]]} onPick={(v) => set({ listed: v })} />
            {s.mode !== "steal" && <Choice name="Chat" value={s.chat} options={[[true, "On"], [false, "Off"]]} onPick={(v) => set({ chat: v })} />}
            <Choice name="Imposters" value={imposters} options={Array.from({ length: Math.max(limit, 1) }, (_, i): [number, string] => [i + 1, String(i + 1)])} onPick={(v) => set({ imposters: v })} />
            <Choice name="Rounds of clues before each vote" value={s.rounds} options={[1, 2, 3, 4, 5].map((n) => [n, String(n)])} onPick={(v) => set({ rounds: v })} />
            <Choice name="Time for each clue" value={s.seconds} options={[[30, "30s"], [45, "45s"], [60, "60s"], [90, "90s"], [0, "No limit"]]} onPick={(v) => set({ seconds: v })} />
            <Choice name="Clues are" value={s.aloud} options={[[false, "Typed in"], [true, "Said out loud"]]} onPick={(v) => set({ aloud: v })} />
            <Choice name="Words from" value={s.category} options={[["", "Everything"], ...categories.map((c): [string, string] => [c, c])]} onPick={(v) => set({ category: v })} />
          </section>
      ) : <p className="imposter-panel serif text-balance text-center text-lg tracking-normal">{s.mode === "steal" && "Steal the word: an imposter who types it in the chat wins on the spot. "}{imposters} {imposters === 1 ? "imposter" : "imposters"}, {s.rounds} {s.rounds === 1 ? "round" : "rounds"} before each vote, words from {s.category || "everything"}. {view.leader ? `${view.leader} is in charge of the settings and players. You can still start, skip turns and end votes.` : "Waiting for the host to start."}</p>}
      {view.runs && <button className="go w-full" disabled={here < fewest} onClick={() => room.act({ type: "start" })}>{here < fewest ? `Waiting for ${fewest - here} more` : "Start the game"}</button>}
      {editing && me && <FaceEditor look={me.look} onSave={(look) => { room.act({ type: "look", look }); keepMe({ name: readMe()?.name ?? me.name, look }); }} onClose={() => setEditing(false)} />}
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
    <div className={`imposter-card mx-auto ${small ? "h-24 w-full" : "h-80 w-60"}`}>
      <button aria-pressed={up} aria-label={up ? "Hide your card" : "Look at your card"} onClick={() => { setUp(!up); onSeen?.(); }}>
        <span className="imposter-side imposter-back" aria-hidden={up}>
          {!small && <span className="serif text-8xl font-bold">?</span>}
          <span className="text-base font-semibold">{small ? "Tap to check your card" : "Tap to look"}</span>
          {!small && <span className="text-sm font-normal opacity-70">Don’t let anyone see</span>}
        </span>
        <span className="imposter-side imposter-front" aria-hidden={!up}>
          {up && <>
            <span className="text-sm font-normal text-mute">{bad ? `You’re the imposter. ${view.word ? "The word" : "Your hint"} is` : "The secret word is"}</span>
            <span className={`serif text-balance font-bold leading-tight ${small ? "text-2xl" : "text-4xl"}`}>{view.word ?? view.hint}</span>
            {!small && <span className="mt-2 text-sm font-normal text-mute">{view.settings.mode === "steal" ? (bad ? view.word ? "Type it in the chat whenever you like to win." : `Work out the word and type it in the chat to win. Use ${longestGuess} words or fewer.` : "Give careful clues. If an imposter types it in the chat, they win.") : bad ? view.word ? `Blend in. Other imposters only get the hint “${view.hint}”.` : "Blend in. Work out the word from everyone’s clues." : "Give clues that prove you know it, without giving it away."}</span>}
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
  const within = ((view.round - 1) % view.settings.rounds) + 1, name = seated[speaker]?.name;
  const share = left === null || !view.settings.seconds ? 1 : left / view.settings.seconds;

  return (
    <div className="imposter-table" style={{ aspectRatio: n > 8 ? "1 / 1.12" : undefined }}>
      {speaker >= 0 && <div className="imposter-beam" style={{ rotate: `${beam.current}deg` }} />}
      <svg viewBox="-50 -50 100 100" className="imposter-dial" aria-hidden>
        {Array.from({ length: 60 }, (_, i) => <line key={i} x1={i % 5 ? 46 : 43.5} x2="49" stroke="currentColor" strokeWidth={i % 5 ? 0.5 : 1} transform={`rotate(${i * 6})`} opacity={i < share * 60 ? 1 : 0.18} />)}
      </svg>
      <div className="absolute inset-[24%] flex flex-col items-center justify-center text-center">
        {view.phase === "clue" ? (
          <>
            <p className="text-xs text-mute sm:text-sm">Round {within} of {view.settings.rounds}</p>
            <p key={view.turn} aria-live="polite" className="imposter-pop serif mt-1 max-w-full truncate px-1 text-2xl font-bold sm:text-4xl">{view.turn === view.you ? "Your turn" : name}</p>
            {left !== null ? <p className={`text-lg tabular-nums ${left < 10 ? "font-bold text-(--alarm)" : "text-mute"}`}>{Math.ceil(left)}</p> : <p className="text-sm text-mute">{view.turn === view.you ? "Give a clue" : "is thinking"}</p>}
          </>
        ) : (
          <>
            <p className="text-xs text-mute sm:text-sm">{view.imposterCount} {view.imposterCount === 1 ? "imposter" : "imposters"} at this table</p>
            <p className="serif mt-1 text-2xl font-bold sm:text-4xl">{view.phase === "vote" ? "Time to vote" : "Check your card"}</p>
          </>
        )}
      </div>
      {seated.map((p, i) => {
        const a = (angle(i) * Math.PI) / 180, clue = view.phase === "clue" ? said.get(p.id) : undefined;
        return (
          <div key={p.id} className="imposter-seat" data-speaking={i === speaker} data-out={p.out} style={{ left: `${50 + (n > 8 ? 43 : 41) * Math.cos(a)}%`, top: `${50 + (n > 8 ? 43 : 41) * Math.sin(a)}%`, "--face": `${size}px` } as React.CSSProperties}>
            <div className="imposter-face">
              <Face look={p.look} size={size} />
              {p.done && <span className="imposter-pop absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-bold text-page" aria-label="Ready">✓</span>}
            </div>
            <span className="relative mt-1 max-w-full truncate rounded-md bg-page px-1.5 text-xs font-semibold">{p.id === view.you ? "You" : p.name}{p.away && !p.out ? " (away)" : ""}</span>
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
    {clues.map((c) => <span key={c.round} className={`rounded-full text-sm font-normal ${c.text ? "bg-wash px-2.5 py-0.5 text-ink" : "py-0.5 opacity-60"}`}>{c.text === null ? "missed" : c.text || "said out loud"}</span>)}
    {!clues.length && <span className="text-sm font-normal opacity-60">No clues yet</span>}
  </span>
);

function ClueForm({ room, view, tick }: { room: Room; view: View; tick: number }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const mine = view.turn === view.you;
  useEffect(() => {
    if (!mine) return setText("");
    // Someone halfway through a chat message shouldn't find the rest of it in their clue
    if (!(document.activeElement instanceof HTMLInputElement)) input.current?.focus();
    navigator.vibrate?.(120);
  }, [mine, view.round]);
  void tick;
  if (!mine) return null;
  if (view.settings.aloud) return <button className="go w-full" onClick={() => room.act({ type: "clue", text: "" })}>I’ve said my clue</button>;
  return (
    <form className="imposter-pop flex gap-2" onSubmit={(e) => { e.preventDefault(); room.act({ type: "clue", text }); }}>
      <input ref={input} value={text} maxLength={longestClue} onChange={(e) => setText(e.target.value)} placeholder="Your sneaky clue" aria-label="Your clue" autoComplete="off" enterKeyHint="send" className="min-w-0" />
      <button className="go shrink-0" disabled={!text.trim()}>Say it</button>
    </form>
  );
}

function Voting({ room, view }: { room: Room; view: View }) {
  const [pick, setPick] = useState("");
  const me = view.players.find((p) => p.id === view.you), can = Boolean(me?.playing && !me.out && !me.done);
  const running = view.players.filter((p) => p.playing && !p.out), voted = running.filter((p) => p.done).length, chosen = running.find((p) => p.id === pick);
  return (
    <section className="imposter-panel">
      <h2 className="serif text-3xl font-semibold">{can ? "Who’s bluffing?" : me?.done ? "Vote locked in" : "They’re voting"}</h2>
      <p className="text-sm text-mute">{voted} of {running.length} have voted</p>
      <ul className="mt-3 border-b border-rule">
        {running.map((p) => (
          <li key={p.id}>
            <button disabled={!can || p.id === view.you} aria-pressed={pick === p.id} onClick={() => setPick(p.id)}
              className={`flex w-full items-center gap-3 rounded-none border-0 border-t border-rule px-2 py-2.5 text-left disabled:opacity-100 ${pick === p.id ? "bg-ink text-page hover:bg-ink" : ""}`}>
              <Face look={p.look} size={44} />
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{p.name}{p.id === view.you && " (you)"}</span><Said clues={words(view.clues, p.id)} /></span>
              {p.done && <span aria-label="Has voted">✓</span>}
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
      <h2 className="serif text-3xl font-semibold">The votes are in</h2>
      <ul className="mt-5 border-y border-ink">
        {tally.map(({ p, voters }, i) => p && (
          <li key={p.id} className="imposter-late flex items-center gap-3 border-t border-rule px-1 py-2.5 text-left first:border-0" style={{ "--after": `${i * 0.18}s` } as React.CSSProperties}>
            <Face look={p.look} size={44} /><span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
            <span className="flex -space-x-2">{voters.map((v, j) => v && <span key={v.id} className="imposter-late" title={v.name} style={{ "--after": `${0.5 + j * 0.22}s` } as React.CSSProperties}><Face look={v.look} size={28} /></span>)}</span>
            <b className="w-6 text-right text-xl tabular-nums">{voters.length}</b>
          </li>
        ))}
      </ul>
      {gone ? (
        <div className="mt-8" role="status">
          <span className="imposter-late mx-auto block w-fit" style={{ "--after": "1.8s" } as React.CSSProperties}><Face look={gone.look} size={120} masked={caught} /></span>
          <p className="imposter-late serif mt-4 text-2xl" style={{ "--after": "2s" } as React.CSSProperties}>{gone.id === view.you ? "You were" : `${gone.name} was`}</p>
          <p className={`imposter-stamp serif mx-auto mt-1 w-fit px-5 pb-2 pt-1 text-5xl font-bold sm:text-6xl ${caught ? "bg-ink text-page" : "italic"}`} style={{ "--after": "3s" } as React.CSSProperties}>{caught ? (view.imposterCount > 1 ? "an imposter" : "the imposter") : "innocent"}</p>
        </div>
      ) : <p role="status" className="imposter-stamp serif mt-10 text-4xl font-bold" style={{ "--after": "1.8s" } as React.CSSProperties}>{tally.length ? "It’s a tie. Nobody goes." : "No votes. Nobody goes."}</p>}
    </div>
  );
}

function Over({ view }: { view: View }) {
  const group = view.winner === "group", bad = view.players.filter((p) => view.imposters!.includes(p.id)), thief = view.players.find((p) => p.id === view.thief);
  const pieces = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ left: `${(i * 37) % 100}%`, background: palette[i % palette.length], animationDuration: `${3 + ((i * 7) % 30) / 10}s`, animationDelay: `-${(i * 13) % 60 / 10}s` })), []);
  const scores = view.players.filter((p) => p.points).sort((a, b) => b.points - a.points);
  return (
    <div className="relative mx-auto max-w-xl py-6 text-center">
      {group && <div className="imposter-confetti">{pieces.map((style, i) => <span key={i} style={style} />)}</div>}
      <h2 role="status" className="imposter-stamp serif text-balance text-5xl font-bold sm:text-7xl" style={{ "--after": "0.1s" } as React.CSSProperties}>{group ? "The group wins" : bad.length > 1 ? "The imposters win" : "The imposter wins"}</h2>
      {thief && <p className="imposter-late serif mt-3 text-balance text-2xl" style={{ "--after": "0.5s" } as React.CSSProperties}>{thief.id === view.you ? "You" : thief.name} stole the word in the chat</p>}
      <div className="imposter-late mt-7 flex flex-wrap justify-center gap-5" style={{ "--after": "0.7s" } as React.CSSProperties}>
        {bad.map((p) => <div key={p.id}><span className="mx-auto block w-fit"><Face look={p.look} size={104} masked /></span><p className="mt-2 text-lg font-semibold">{p.id === view.you ? "You" : p.name}</p></div>)}
      </div>
      <div className="imposter-late mt-8 border-y border-ink py-5" style={{ "--after": "1.3s" } as React.CSSProperties}>
        <p className="text-sm text-mute">The secret word was</p>
        <p className="serif text-balance text-4xl font-bold">{view.word}</p>
        <p className="mt-1 text-sm text-mute">The hint was “{view.hint}”</p>
      </div>
      {scores.length > 0 && (
        <ol className="imposter-late mt-5 flex flex-wrap justify-center gap-2" style={{ "--after": "1.8s" } as React.CSSProperties} aria-label="Scores">
          {scores.map((p) => <li key={p.id} className="flex items-center gap-2 rounded-full border border-rule py-1 pl-1 pr-3 text-sm"><Face look={p.look} size={26} />{p.name} <b>{p.points}</b></li>)}
        </ol>
      )}
    </div>
  );
}

/** Mid-game controls for whoever is in charge. */
function Manage({ room, view }: { room: Room; view: View }) {
  return (
    <details className="imposter-panel">
      <summary className="cursor-pointer font-medium">Manage the game</summary>
      <ul className="mt-2">
        {view.players.filter((p) => p.id !== view.you).map((p) => {
          const quiet = view.silenced.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-2 border-t border-rule py-2 first:border-0">
              <Face look={p.look} size={32} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
              <button aria-label={`${quiet ? "Unmute" : "Mute"} ${p.name}`} onClick={() => room.act({ type: quiet ? "unmute" : "mute", id: p.id })}>{quiet ? "Unmute" : "Mute"}</button>
              {p.id !== view.host && <button aria-label={`Remove ${p.name}`} onClick={() => confirm(`Remove ${p.name} from the game?`) && room.act({ type: "remove", id: p.id })}>Remove</button>}
            </li>
          );
        })}
      </ul>
      <button className="mt-2" onClick={() => confirm("End this game and go back to the lobby?") && room.act({ type: "lobby" })}>End this game</button>
    </details>
  );
}

function Play({ room, view, snap }: { room: Room; view: View; snap: Snapshot }) {
  const [seen, setSeen] = useState(false);
  const hosting = view.runs, me = view.players.find((p) => p.id === view.you) as Someone | undefined;
  const watching = !me?.playing || me.out;
  const tell = (action: Action) => () => room.act(action);

  if (view.phase === "result" || view.phase === "over") return (
    <div className="pb-28">
      {view.phase === "result" ? <Result key={view.round} view={view} /> : <Over view={view} />}
      <div className="imposter-late mx-auto flex max-w-xl flex-wrap justify-center gap-3" style={{ "--after": view.phase === "result" ? "4s" : "2.2s" } as React.CSSProperties}>
        {!hosting ? <p className="text-mute">Waiting for the host</p> : view.phase === "result" ? <button className="go" onClick={tell({ type: "next" })}>Continue</button> : (
          <><button className="go" onClick={tell({ type: "start" })}>Play again</button><button className="px-5 text-base" onClick={tell({ type: "lobby" })}>Back to lobby</button></>
        )}
      </div>
    </div>
  );

  if (view.phase === "reveal" && !watching) return (
    <div className="mx-auto max-w-xl pb-10 text-center">
      <p className="serif mb-6 mt-4 text-2xl font-semibold">{view.imposterCount === 1 ? "One of you is" : `${view.imposterCount} of you are`} about to lie to everyone.</p>
      <Card view={view} onSeen={() => setSeen(true)} />
      <button className="go mt-7 min-w-60" disabled={!seen || me!.done} onClick={tell({ type: "ready" })}>{me!.done ? "Waiting for the others" : "I’m ready"}</button>
      <ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Who is ready">
        {view.players.filter((p) => p.playing).map((p) => <li key={p.id} title={p.name} className={`transition-opacity ${p.done ? "" : "opacity-30"}`}><Face look={p.look} size={36} /></li>)}
      </ul>
      {hosting && me!.done && <button className="mt-5" onClick={tell({ type: "skip" })}>Start without them</button>}
    </div>
  );

  return (
    <div className="grid items-start gap-6 pb-8 max-xl:mx-auto max-xl:max-w-xl xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-10">
      <div className={view.phase === "vote" ? "max-xl:hidden" : ""}><Table view={view} until={snap.until} /></div>
      <div className="space-y-5 xl:pt-6">
        {me?.out && <p className="imposter-panel text-center">You were voted out. Keep a straight face and watch.</p>}
        {!me?.playing && <p className="imposter-panel text-center">You’ll be dealt in when the next game starts.</p>}
        {view.phase === "clue" && view.turn === view.you && view.silenced?.includes(view.you) && <p role="status" className="text-sm text-(--alarm)">You’re muted in the chat for this game. Keep your clues clean.</p>}
        {view.phase === "clue" && !watching && <ClueForm room={room} view={view} tick={snap.tick} />}
        {view.role && !me?.out && view.phase !== "vote" && <Card view={view} small />}
        {view.phase === "vote" ? <><Voting key={view.round} room={room} view={view} />{view.role && !me?.out && <Card view={view} small />}</> : view.phase === "clue" && view.clues.length > 0 && (
          <section className="imposter-panel">
            <h2 className="serif mb-1 text-2xl font-semibold">Clues so far</h2>
            <ul>{view.players.filter((p) => p.playing && !p.out).map((p) => <li key={p.id} className="flex items-center gap-3 border-t border-rule py-2 first:border-0"><Face look={p.look} size={32} /><span className="w-20 shrink-0 truncate text-sm font-semibold">{p.name}</span><Said clues={words(view.clues, p.id)} /></li>)}</ul>
          </section>
        )}
        {hosting && (view.phase === "clue" ? <button onClick={tell({ type: "skip" })}>Skip this turn</button> : view.phase === "vote" && <button onClick={() => confirm("Close the vote before everyone has voted?") && room.act({ type: "close" })}>Close the vote now</button>)}
        {view.boss && <Manage room={room} view={view} />}
      </div>
    </div>
  );
}

const wide = "(min-width: 1024px)";
function watchWidth(changed: () => void) {
  const query = matchMedia(wide);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

export default function Imposter({ code = "" }: { code?: string }) {
  const [snap, setSnap] = useState<Snapshot>(blank);
  const [room, setRoom] = useState<Room | null>(null);
  const [note, setNote] = useState("");
  const current = useRef<Room | null>(null);
  const given = cleanCode(code), playing = snap.view !== null, dark = useDark();
  const [talking, setTalking] = useState(false); // the chat is open on a phone
  const [muted, setMuted] = useState<string[]>([]);
  const [readTo, setReadTo] = useState<number | null>(null);
  const beside = useSyncExternalStore(watchWidth, () => matchMedia(wide).matches, () => false);
  const messages = snap.view?.chat.filter((m) => !muted.includes(m.by)) ?? [], newest = messages.at(-1)?.n ?? 0;
  const unread = messages.filter((m) => m.n > (readTo ?? Infinity) && m.by !== snap.view!.you);
  const freeAt = useMemo(() => (snap.view?.timeout ? Date.now() + snap.view.timeout : null), [snap.view]), wait = useCountdown(freeAt) ?? 0;
  const hush = useCallback(() => setTalking(false), []);

  // What was said before you arrived doesn't count as unread
  useEffect(() => {
    if (!playing) setReadTo(null);
    else setReadTo((old) => (beside || talking || old === null ? newest : old));
  }, [playing, beside, talking, newest]);

  const enter = useCallback((make: (update: (change: Partial<Snapshot>) => void) => Room) => {
    setNote("");
    setSnap(blank);
    setTalking(false);
    setMuted([]);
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
  return (
    <div className={`imposter fixed inset-0 z-40 flex flex-col bg-page text-ink ${news.variable}`}>
      <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-ink px-4 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center gap-4"><button className="px-4 py-1.5" onClick={leave}>{room ? "Leave" : "Back"}</button></div>
        <p className="serif text-center text-xl font-bold leading-tight">{room ? "Imposter" : "GraphSmart"}{view && view.phase !== "lobby" && <span className="block font-sans text-xs font-medium tracking-[0.2em] text-mute" aria-label="Game code">{snap.code}</span>}</p>
        <div className="flex items-center justify-end gap-1">
          {view && (
            <button className="bare relative p-2 lg:hidden" aria-label={unread.length ? `Chat, ${unread.length} new` : "Chat"} onClick={() => setTalking(true)}>
              <Icon name="chat" className="h-6 w-6" />
              {unread.length > 0 && <span className="absolute -right-0.5 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-xs font-bold text-page">{unread.length}</span>}
            </button>
          )}
          <button className="bare -mr-2 p-2" aria-label={dark ? "Use light mode" : "Use dark mode"} onClick={toggleTheme}><Icon name={dark ? "sun" : "moon"} className="h-6 w-6" /></button>
        </div>
      </header>
      {unread.length > 0 && (
        <button key={unread.at(-1)!.n} className="imposter-peek absolute inset-x-4 top-[calc(4rem+env(safe-area-inset-top))] z-10 mx-auto flex max-w-sm items-center gap-2.5 bg-page py-1.5 pl-1.5 pr-4 text-left font-normal shadow-lg lg:hidden" onClick={() => setTalking(true)}>
          <Face look={unread.at(-1)!.look} size={32} /><span className="min-w-0 truncate"><b className="font-semibold">{unread.at(-1)!.name}</b> {unread.at(-1)!.text}</span>
        </button>
      )}
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-6xl px-4 pb-[env(safe-area-inset-bottom)] pt-4 sm:px-6">
            {snap.status === "lost" && <p role="status" className="mb-4 rounded-lg bg-wash px-4 py-2.5 text-center text-sm">Lost the host. Trying to get back in…</p>}
            {snap.note && room && <p key={snap.note} role="alert" className="imposter-pop mb-4 rounded-lg bg-wash px-4 py-2.5 text-center text-sm font-medium text-(--alarm)">{snap.note}</p>}
            {!room ? <Home key={given} start={(me, to) => enter((update) => (to ? join(to, me, update) : host(me, update)))} code={given} note={note} />
              : !view || (snap.status === "opening" && snap.hosting) ? <p role="status" className="serif grid min-h-[60vh] place-items-center text-2xl text-mute">{snap.hosting ? "Setting the table…" : "Finding the game…"}</p>
              : view.phase === "lobby" ? <Lobby room={room} view={view} code={snap.code} />
              : <Play key={view.phase === "reveal" ? `deal-${view.players.map((p) => p.points)}` : "play"} room={room} view={view} snap={snap} />}
          </div>
        </main>
        {room && view && <Chat room={room} view={view} messages={messages} muted={muted} onMute={setMuted} open={talking && !beside} onClose={hush} note={snap.note} wait={wait} />}
      </div>
    </div>
  );
}
