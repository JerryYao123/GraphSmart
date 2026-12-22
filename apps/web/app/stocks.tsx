"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { askClaude, claudeModels, type ClaudeMessage } from "@graphsmart/shared/claude";
import { average, backtest, change, dailyPrices, extend, findStocks, holdings, indexGain, newAccount, risk, startingCash, trade, worth, type Account, type Bar, type Match } from "@graphsmart/shared/stocks";
import { unseal, type Sealed } from "@graphsmart/shared/vault";
import Chart from "./chart";
import { KeyForm, RemoveKey, useKey } from "./key";
import Rich from "./rich";
import { Icon, Slider } from "./ui";

interface Club { watchlist: string[]; notes: string }

const market = "SPY"; // a fund that owns the whole S&P 500
const mostWatched = 7; // with the fund, the eight prices a free key can ask for each minute
const starters = ["AAPL", "MSFT", "NVDA", "KO", "TSLA"];
const slots = { code: "graphsmart.stocks.code", key: "graphsmart.stocks.key", list: "graphsmart.stocks.list", account: "graphsmart.stocks.account", prices: "graphsmart.stocks.prices" };

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const percent = (n: number, digits = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(100 * n).toFixed(digits)}%`;
const tone = (n: number) => (n > 0 ? "text-green-700 dark:text-green-400" : n < 0 ? "text-red-700 dark:text-red-400" : "text-mute");
const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function recall<T>(slot: string, otherwise: T, from: () => Storage = () => localStorage): T {
  try {
    return JSON.parse(from().getItem(slot) ?? "null") ?? otherwise;
  } catch {
    return otherwise;
  }
}
function remember(slot: string, value: unknown, where: () => Storage = () => localStorage) {
  try {
    where().setItem(slot, JSON.stringify(value));
  } catch { /* kept for this visit only */ }
}

/** The date in New York, and whether the exchanges are in their regular hours. Holidays show up as a day without prices. */
function newYork() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts().map((p) => [p.type, p.value]));
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, open: !/Sat|Sun/.test(parts.weekday) && minutes >= 570 && minutes < 960 };
}

const digits = 6;

function Gate({ onOpen }: { onOpen: (club: Club) => void }) {
  const [sealed, setSealed] = useState<Sealed | null | undefined>();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let current = true;
    (async () => {
      try {
        const response = await fetch("stocks/lock.json", { cache: "no-cache" });
        if (!response.ok) throw new Error();
        const lock: Sealed | null = await response.json();
        const saved = recall(slots.code, "", () => sessionStorage);
        const club = lock && saved ? await unseal<Club>(lock, saved) : null;
        if (!current) return;
        if (club) return onOpen(club);
        setSealed(lock);
      } catch {
        if (current) setProblem("This page couldn’t be loaded. Check your connection and reload.");
      }
    })();
    return () => { current = false; };
  }, [onOpen]);

  // The last digit submits the code
  useEffect(() => {
    if (!sealed || code.length < digits) return;
    let current = true;
    unseal<Club>(sealed, code).then((club) => {
      if (!current) return;
      if (club) {
        remember(slots.code, code, () => sessionStorage);
        return onOpen(club);
      }
      setProblem("Wrong code. Try again.");
      setCode("");
    });
    return () => { current = false; };
  }, [sealed, code, onOpen]);

  const press = useCallback((key: string) => {
    setProblem("");
    setCode((old) => (key === "back" ? (old.length < digits ? old.slice(0, -1) : old) : (old + key).slice(0, digits)));
  }, []);

  useEffect(() => {
    if (!sealed) return;
    const type = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea, dialog, [role=dialog]")) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("back");
    };
    addEventListener("keydown", type);
    return () => removeEventListener("keydown", type);
  }, [sealed, press]);

  const round = "grid h-[72px] w-[72px] place-items-center justify-self-center rounded-full p-0 text-2xl font-medium";
  return (
    <section className="card rise mx-auto my-5 max-w-sm p-6 text-center sm:my-12 sm:p-7">
      <span className="mx-auto mb-4 hidden h-14 w-14 place-items-center rounded-2xl bg-tint text-brand sm:grid"><Icon name="lock" className="h-7 w-7" /></span>
      <h1 className="text-2xl font-semibold tracking-tight">Members only</h1>
      {sealed === null ? <p className="mt-2 text-mute">This section isn’t open yet. Its owner has to set a code first.</p> : (
        <>
          <p role="status" className={`mt-2 min-h-6 ${problem ? "text-red-700 dark:text-red-400" : "text-mute"}`}>{problem || (code.length === digits ? "Checking…" : "Enter the code")}</p>
          <div role="img" aria-label={`${code.length} of ${digits} digits entered`} className="mt-4 flex justify-center gap-3.5">
            {Array.from({ length: digits }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 transition-colors ${i < code.length ? "border-brand bg-brand" : "border-neutral-400"}`} />)}
          </div>
          <div className="mx-auto mt-6 grid max-w-[17rem] touch-manipulation select-none grid-cols-3 gap-3">
            {[..."123456789"].map((n) => <button key={n} type="button" className={round} onClick={() => press(n)}>{n}</button>)}
            <span />
            <button type="button" className={round} onClick={() => press("0")}>0</button>
            <button type="button" aria-label="Delete" className={`${round} border-transparent bg-transparent text-mute shadow-none`} onClick={() => press("back")}><Icon name="erase" className="h-6 w-6" /></button>
          </div>
        </>
      )}
    </section>
  );
}

function PriceKey({ onSave }: { onSave: (key: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form className="card p-5" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSave(value.trim()); }}>
      <h2 className="kicker">Connect live prices</h2>
      <p className="mt-1 text-sm leading-relaxed text-mute">
        Real US stock prices come from Twelve Data. Get your own free key from <a className="text-brand underline" href="https://twelvedata.com/pricing" target="_blank" rel="noreferrer">twelvedata.com</a> and paste it here. It’s saved in this browser and sent only to them.
      </p>
      <div className="mt-4 flex gap-2">
        <input type="password" className="field min-w-0 font-mono" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Twelve Data key" placeholder="Your key" autoComplete="off" spellCheck={false} />
        <button className="primary shrink-0 px-4 disabled:opacity-40" disabled={!value.trim()}>Connect</button>
      </div>
      <button type="button" className="mt-3" onClick={() => onSave("demo")}>Try it with Apple only, no key</button>
    </form>
  );
}

function AddStock({ full, taken, onAdd }: { full: boolean; taken: string[]; onAdd: (symbol: string) => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Match[] | null>(null);
  useEffect(() => {
    setFound(null);
    if (!text.trim()) return;
    let current = true;
    const timer = setTimeout(() => findStocks(text.trim()).then((m) => current && setFound(m), () => current && setFound([])), 350);
    return () => { current = false; clearTimeout(timer); };
  }, [text]);

  if (full) return <p className="label border-t border-rule px-4 py-3">The free plan has room for {mostWatched}. Remove one to add another.</p>;
  return (
    <div className="border-t border-rule p-3">
      <input type="search" className="field" value={text} onChange={(e) => setText(e.target.value)} aria-label="Add a stock" placeholder="Add a company or symbol" />
      {found && (found.length ? (
        <ul className="mt-2">{found.map((m) => (
          <li key={m.symbol}><button disabled={taken.includes(m.symbol)} className="w-full truncate border-0 bg-transparent px-2 text-left font-normal shadow-none disabled:opacity-40" onClick={() => { onAdd(m.symbol); setText(""); }}><b className="font-semibold">{m.symbol}</b> <span className="text-mute">{m.name}</span></button></li>
        ))}</ul>
      ) : <p className="label px-2 pt-2">No US stock matches.</p>)}
    </div>
  );
}

const ranges = [["1M", 21], ["6M", 126], ["1Y", 252], ["5Y", 1300]] as const;

function Price({ symbol, bars }: { symbol: string; bars: Bar[] }) {
  const [range, setRange] = useState<number>(252);
  const mean = useMemo(() => [50, 200].map((n) => average(bars, n)), [bars]);
  const from = Math.max(0, bars.length - 1 - range), now = bars[bars.length - 1], today = change(bars, 1) ?? 0;
  const [fifty, twoHundred] = mean.map((m) => m[m.length - 1]);
  const side = (n: number | null) => (n === null ? "" : now.close > n ? "above" : "below");
  const clock = newYork();
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{symbol}</h2>
          <p className="text-4xl font-semibold tracking-tight tabular-nums">{money(now.close)}</p>
          <p className="mt-1 text-sm"><span className={`font-medium ${tone(today)}`}>{percent(today, 2)}</span> <span className="text-mute">{clock.open && now.date === clock.date ? "today, market open" : `on ${day(now.date)}, last close`}</span></p>
        </div>
        <div className="segments" role="group" aria-label="Range">{ranges.map(([name, days]) => <button key={name} aria-pressed={range === days} onClick={() => setRange(days)}>{name}</button>)}</div>
      </div>
      <div className="mt-4">
        <Chart label={`${symbol} price`} format={money} dates={bars.slice(from).map((b) => b.date)} lines={[
          { name: "Price", color: "var(--brand)", values: bars.slice(from).map((b) => b.close) },
          { name: "50-day average", color: "#e0752d", dashed: true, values: mean[0].slice(from) },
        ]} />
      </div>
      {fifty !== null && twoHundred !== null && (
        <p className="mt-4 border-t border-rule pt-4 text-sm leading-relaxed">
          <b className="font-semibold">Trend so far:</b> {side(fifty) === side(twoHundred)
            ? `the price is ${side(fifty)} both its 50-day and 200-day averages, so it has been trending ${side(fifty) === "above" ? "up" : "down"}.`
            : `the price is ${side(fifty)} its 50-day average but ${side(twoHundred)} its 200-day one, so there’s no clear trend.`} <span className="text-mute">Trends can turn without warning.</span>
        </p>
      )}
    </section>
  );
}

function Practice({ symbol, bars, account, total, prices, onTrade }: { symbol: string; bars: Bar[]; account: Account; total: number | null; prices: Record<string, Bar[]>; onTrade: (a: Account) => void }) {
  const [text, setText] = useState("500");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  useEffect(() => { setProblem(""); setDone(""); }, [symbol]);
  const price = bars[bars.length - 1].close, amount = Number(text) || 0, owned = (holdings(account)[symbol]?.shares ?? 0) * price;
  const danger = useMemo(() => risk(bars), [bars]);
  const share = total ? (owned + amount) / total : 0;

  function place(dollars: number) {
    setProblem("");
    setDone("");
    try {
      onTrade(trade(account, symbol, dollars, price, prices[market]?.at(-1)?.close));
      setDone(`${dollars > 0 ? "Bought" : "Sold"} ${money(Math.abs(dollars))} of ${symbol} with practice money.`);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="kicker">Risk check and practice trade</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="flex min-w-32 flex-1 items-center gap-2"><span className="text-mute">$</span><input className="field" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Amount in dollars" /></label>
        <button className="primary px-5" onClick={() => place(amount)}>Practice buy</button>
        <button className="px-5 disabled:opacity-40" disabled={!owned} onClick={() => place(-amount)}>Sell</button>
        {owned > 0 && <button onClick={() => place(-owned)}>Sell all</button>}
      </div>
      {problem && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{problem}</p>}
      {done && <p role="status" className="mt-2 text-sm text-green-700 dark:text-green-400">{done}</p>}
      {danger ? (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {[["A normal day", `± ${money(amount * danger.day)}`, "Most days move less than this"], ["A bad month", `−${money(amount * -danger.badMonth)}`, "1 month in 20 was at least this bad"], ["Its worst fall", `−${money(amount * -danger.fall)}`, `${percent(danger.fall, 0)}, ${day(danger.from)} to ${day(danger.to)}`]].map(([name, value, note]) => (
              <div key={name} className="rounded-lg bg-wash p-3"><dt className="label">{name}</dt><dd className="text-xl font-semibold tabular-nums">{value}</dd><dd className="text-xs text-mute">{note}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-mute">Holding {symbol} for a month lost money {Math.round(100 * danger.losing)}% of the time since {day(bars[0].date)}. The future can be worse than the past.</p>
        </>
      ) : <p className="mt-3 text-sm text-mute">There’s under a year of prices, too little to judge the risk. That is a risk in itself.</p>}
      {share > 0.25 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">Buying this would put {Math.round(100 * Math.min(1, share))}% of your practice money in {symbol}. One bad week for one company would hurt a lot.</p>}
    </section>
  );
}

function Portfolio({ account, total, prices, onReset }: { account: Account; total: number | null; prices: Record<string, Bar[]>; onReset: () => void }) {
  const owned = Object.entries(holdings(account));
  const gain = total === null ? null : total / startingCash - 1, index = indexGain(account, prices[market]);
  return (
    <section className="card">
      <div className="glow p-5 text-white">
        <p className="text-sm text-white/85">Your practice money</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{total === null ? "–" : money(total)}</p>
        <p className="mt-3 text-sm">{account.trades.length ? <>You {gain === null ? "–" : percent(gain, 2)}{index !== null && <> · S&P 500 {percent(index, 2)}</>}</> : "Pick a stock and make a practice trade."}</p>
      </div>
      <dl className="px-5 py-3 text-sm">
        <div className="flex justify-between py-1.5"><dt className="text-mute">Cash</dt><dd className="tabular-nums">{money(account.cash)}</dd></div>
        {owned.map(([symbol, h]) => {
          const p = prices[symbol]?.at(-1)?.close;
          return <div key={symbol} className="flex justify-between py-1.5"><dt className="font-medium">{symbol}</dt><dd className="tabular-nums">{p ? <>{money(h.shares * p)} <span className={tone(p - h.cost)}>{percent(p / h.cost - 1)}</span></> : "–"}</dd></div>;
        })}
      </dl>
      {account.trades.length > 0 && <button className="mb-4 ml-5" onClick={() => confirm("Start over with $10,000 of practice money?") && onReset()}>Start over</button>}
    </section>
  );
}

function Tester({ symbol, bars }: { symbol: string; bars: Bar[] }) {
  const [n, setN] = useState(100);
  const test = useMemo(() => backtest(bars, n), [bars, n]);
  if (!test) return null;
  const rule = test.rule.at(-1)!, hold = test.hold.at(-1)!;
  return (
    <section className="card p-5">
      <h2 className="kicker">Strategy tester</h2>
      <p className="mt-1 text-sm text-mute">Own {symbol} only while it’s above its average. What would $1,000 have become?</p>
      <label className="mt-3 block text-sm">Average of the last <b className="font-semibold tabular-nums">{n}</b> days<Slider min={10} max={200} step={5} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="Days in the average" /></label>
      <Chart label="Strategy against holding" format={money} dates={test.dates} lines={[
        { name: "This rule", color: "var(--brand)", values: test.rule.map((v) => 1000 * v) },
        { name: "Just holding", color: "#e0752d", values: test.hold.map((v) => 1000 * v) },
      ]} />
      <p className="mt-3 text-sm leading-relaxed"><b className="font-semibold">{Math.abs(rule - hold) < 0.005 ? "They tied." : rule > hold ? "The rule won here." : "Just holding won here."}</b> The rule traded {test.trades} times, with 0.1% lost on each. <span className="text-mute">Sliding until it wins only finds what fit the past. Before trusting a rule, see if it also works on other stocks. Taxes and dividends are left out.</span></p>
    </section>
  );
}

const coach = `You are the investing coach in a private practice area of GraphSmart, a website for students. The person is probably a teenager and trades with pretend money at real prices.
Teach them to think: explain terms simply, question their reasoning, and point out risks such as too much in one stock, chasing something that has already risen, and short-term trading. Be candid when an idea is weak.
Never predict a price, promise a return, or tell them to buy or sell a particular stock. If asked for picks or quick money, say plainly why nobody can offer that reliably, then help them weigh their own idea or compare it with a broad index fund. If they mention real money, mention that anyone under 18 needs a parent or guardian, and never to use borrowed money or money they need soon.
You can see only the numbers given with the question. You have no news or company reports, so say so when it matters. Keep answers under 200 words unless asked for more.`;
const questions = ["What should I notice about this stock?", "What could go wrong if I bought this?", "How risky is my practice portfolio?"];

function Coach({ facts }: { facts: string }) {
  const key = useKey();
  const [turns, setTurns] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    const asked = [...turns, { role: "user" as const, text: text.trim() }];
    let answer = "";
    const show = () => setTurns([...asked, { role: "assistant", text: answer }]);
    show();
    setDraft("");
    setBusy(true);
    setProblem("");
    const control = stop.current = new AbortController();
    try {
      const messages: ClaudeMessage[] = asked.map((t) => ({ role: t.role, content: t.text }));
      for await (const piece of askClaude({ key, model: claudeModels.fast, system: `${coach}\n\nCurrent numbers:\n${facts}`, messages, signal: control.signal })) {
        answer += piece;
        show();
      }
    } catch (e) {
      if (!control.signal.aborted) setProblem((e as Error).message);
    }
    if (!answer) {
      setTurns(turns);
      setDraft(text);
    }
    setBusy(false);
  }

  if (!key) return <section><h2 className="kicker mb-1">Coach</h2><p className="label mb-3">Claude explains, questions your thinking and points out risks.</p><KeyForm /></section>;
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between"><h2 className="kicker">Coach</h2><RemoveKey /></div>
      {!turns.length && <div className="mt-3 flex flex-wrap gap-2">{questions.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}</div>}
      <div className="mt-3 space-y-3">
        {turns.map((t, i) => t.role === "user"
          ? <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-tint px-4 py-2.5">{t.text}</p>
          : <div key={i} className="leading-relaxed">{t.text ? <Rich text={t.text} live={busy && i === turns.length - 1} /> : <p className="text-mute">Thinking…</p>}</div>)}
      </div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">{problem}</p>}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
        <input className="field min-w-0" value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} aria-label="Ask the coach" placeholder="Explain your idea, or ask anything" />
        {busy ? <button type="button" className="px-4" onClick={() => stop.current?.abort()}>Stop</button> : <button className="primary px-4 disabled:opacity-40" disabled={!draft.trim()}>Ask</button>}
      </form>
      <p className="label mt-2">Your question and these numbers go to Anthropic. Claude can be wrong.</p>
    </section>
  );
}

function Desk({ club, onLock }: { club: Club; onLock: () => void }) {
  const [key, setKey] = useState(() => recall(slots.key, ""));
  const [list, setList] = useState<string[]>(() => recall(slots.list, club.watchlist.length ? club.watchlist : starters));
  const [account, setAccount] = useState<Account>(() => recall(slots.account, newAccount()));
  const [prices, setPrices] = useState<Record<string, Bar[]>>(() => {
    const saved = recall(slots.prices, { date: "", bars: {} }, () => sessionStorage);
    return saved.date === newYork().date ? saved.bars : {};
  });
  const [missing, setMissing] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState("");
  const [sort, setSort] = useState(1);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const demo = key === "demo";
  const symbols = useMemo(() => (demo ? ["AAPL"] : list), [demo, list]);
  const latest = useRef(prices);
  latest.current = prices;

  const load = useCallback(async (wanted: string[], days: number) => {
    if (!wanted.length) return;
    setBusy(true);
    try {
      const fresh = await dailyPrices(wanted, key, days);
      const next = { ...latest.current };
      for (const [symbol, bars] of Object.entries(fresh.bars)) next[symbol] = days < 1000 && next[symbol] ? extend(next[symbol], bars) : bars;
      latest.current = next;
      setPrices(next);
      setMissing((old) => ({ ...old, ...fresh.missing }));
      setUpdated(new Date());
      setProblem("");
      remember(slots.prices, { date: newYork().date, bars: next }, () => sessionStorage);
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  }, [key]);

  const everything = useCallback(() => (demo ? symbols : [...symbols, market]), [demo, symbols]);
  const fill = useCallback(() => load(everything().filter((s) => !latest.current[s]), 1300), [load, everything]);
  const refresh = useCallback(() => load(everything().filter((s) => latest.current[s]), 30), [load, everything]);

  // Prices kept from earlier today are brought up to date once, on opening
  useEffect(() => { if (key && newYork().open) refresh(); }, [key]);
  useEffect(() => { if (key) fill(); }, [key, fill]);
  // A free key allows 800 prices a day, which at this pace lasts about five hours
  useEffect(() => {
    if (!key) return;
    const timer = setInterval(() => { if (!document.hidden && newYork().open) refresh(); }, 3 * 60000);
    return () => clearInterval(timer);
  }, [key, refresh]);

  function saveKey(next: string) {
    setKey(next);
    remember(slots.key, next);
    setProblem("");
    setMissing({});
  }
  function saveList(next: string[]) {
    setList(next);
    remember(slots.list, next);
  }
  function saveAccount(next: Account) {
    setAccount(next);
    remember(slots.account, next);
  }

  const symbol = symbols.includes(chosen) ? chosen : symbols.find((s) => prices[s]) ?? "", bars = prices[symbol];
  const owned = holdings(account), total = worth(account, (s) => prices[s]?.at(-1)?.close);
  const rows = [...symbols].sort((a, b) => ((prices[b] && change(prices[b], sort)) ?? -9) - ((prices[a] && change(prices[a], sort)) ?? -9));
  const facts = useMemo(() => {
    const sum = (s: string, b: Bar[]) => ({ symbol: s, price: b.at(-1)!.close, asOf: b.at(-1)!.date, changeDay: change(b, 1), changeMonth: change(b, 21), changeYear: change(b, 252), risk: risk(b) });
    return JSON.stringify({ looking_at: bars && sum(symbol, bars), sp500_fund: prices[market] && sum(market, prices[market]), practice: { total, cash: account.cash, holdings: holdings(account) } });
  }, [symbol, bars, prices, account, total]);

  return (
    <article className="rise py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="chip bg-tint text-brand">Private</span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Stocks</h1>
          <p className="mt-2 leading-relaxed text-mute">Real market prices, pretend money. Test an idea here before it costs you anything.</p>
        </div>
        <button onClick={onLock} className="flex items-center gap-1.5"><Icon name="lock" className="h-4 w-4" />Lock</button>
      </header>

      {club.notes && <section className="card mt-5 p-5"><h2 className="kicker">Group notes</h2><p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{club.notes}</p></section>}

      {!key ? <div className="mt-5"><PriceKey onSave={saveKey} /></div> : (
        <>
          <p className="label mt-5 flex flex-wrap items-center gap-x-3 gap-y-2" aria-live="polite">
            {busy ? "Getting prices…" : updated ? `Checked ${updated.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "Prices from earlier"}
            <button className="px-2.5 py-1 text-[13px] disabled:opacity-40" disabled={busy} onClick={refresh}>Refresh</button>
            <button className="px-2.5 py-1 text-[13px]" onClick={() => saveKey("")}>{demo ? "Use my own key" : "Change key"}</button>
          </p>
          {problem && <p role="alert" className="card mt-3 flex flex-wrap items-center gap-3 p-4 text-sm text-red-700 dark:text-red-400">{problem}<button className="ml-auto" onClick={fill}>Try again</button></p>}
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <div className="grid min-w-0 gap-4 sm:max-lg:grid-cols-2">
              <Portfolio account={account} total={total} prices={prices} onReset={() => saveAccount(newAccount())} />
              <section className="card">
                <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <h2 className="kicker">Your list, best to worst</h2>
                  <div className="segments" role="group" aria-label="Change over">{([["Day", 1], ["Month", 21], ["Year", 252]] as const).map(([name, days]) => <button key={name} aria-pressed={sort === days} onClick={() => setSort(days)}>{name}</button>)}</div>
                </div>
                <ul>
                  {rows.map((s) => {
                    const moved = prices[s] && change(prices[s], sort);
                    return (
                      <li key={s} className={`flex items-center border-t border-rule ${s === symbol ? "bg-tint/60" : ""}`}>
                        <button disabled={!prices[s]} aria-pressed={s === symbol} onClick={() => setChosen(s)} className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-none border-0 bg-transparent px-4 py-3 text-base shadow-none active:scale-100">
                          <b className="font-semibold">{s}</b>
                          {prices[s] ? <span className="text-right tabular-nums"><span className="font-normal">{money(prices[s].at(-1)!.close)}</span> <span className={`inline-block w-16 text-sm ${tone(moved ?? 0)}`}>{typeof moved === "number" ? percent(moved) : "–"}</span></span> : <span className="text-[13px] font-normal text-mute">{missing[s] ?? (problem ? "–" : "Loading…")}</span>}
                        </button>
                        {!demo && <button aria-label={`Remove ${s}`} disabled={Boolean(owned[s])} className="mr-2 h-8 w-8 border-0 bg-transparent p-0 text-mute shadow-none disabled:invisible" onClick={() => saveList(list.filter((x) => x !== s))}>×</button>}
                      </li>
                    );
                  })}
                </ul>
                {!demo && <AddStock full={list.length >= mostWatched} taken={list} onAdd={(s) => saveList([...list, s])} />}
              </section>
            </div>
            <div className="min-w-0 space-y-4">
              {bars ? (
                <>
                  <Price symbol={symbol} bars={bars} />
                  <Practice symbol={symbol} bars={bars} account={account} total={total} prices={prices} onTrade={saveAccount} />
                  <Tester symbol={symbol} bars={bars} />
                </>
              ) : !problem && <p className="card p-10 text-center text-mute">{busy ? "Loading five years of prices…" : "Add a stock to begin."}</p>}
              {bars && <Coach facts={facts} />}
            </div>
          </div>
        </>
      )}
      <p className="label mt-6">Prices from <a className="underline hover:text-ink" href="https://twelvedata.com" target="_blank" rel="noreferrer">Twelve Data</a>. This is for learning, not financial advice. No one can reliably predict which stocks will rise.</p>
    </article>
  );
}

export default function Stocks() {
  const [club, setClub] = useState<Club | null>(null);
  if (!club) return <Gate onOpen={setClub} />;
  return <Desk club={club} onLock={() => { try { sessionStorage.removeItem(slots.code); } catch { /* nothing was kept */ } setClub(null); }} />;
}
