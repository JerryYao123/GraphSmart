"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gradesIn, mergeEvents, player, season, status, vexSite, worldSkills, type EventFile, type Grade, type SkillsRow, type Status, type VexEvent } from "@graphsmart/shared/vex";
import { Icon } from "./ui";

const tabs = [["skills", "World Skills"], ["live", "Livestreams"], ["events", "Events"]] as const;
const grades: [Grade, string][] = [["High School", "High school"], ["Middle School", "Middle school"]];
const pinKey = "graphsmart.vex.team";
const refresh = 5 * 60000;

/** Today where the visitor is, as YYYY-MM-DD. */
const today = () => new Date().toLocaleDateString("en-CA");
const day = (date: string, year = false) => new Date(`${date}T12:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: year ? "numeric" : undefined });
const dates = (e: VexEvent) => (e.start === e.end ? day(e.start, true) : `${day(e.start)} – ${day(e.end, true)}`);
const place = (e: VexEvent) => [...new Set([e.city, e.region, e.country].filter(Boolean))].join(", ");
const options = (values: (string | undefined)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b));

function Pick({ label, value, all, list, onChange }: { label: string; value: string; all: string; list: string[]; onChange: (v: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="field w-auto max-w-48 pr-2">
      <option value="">{all}</option>
      {list.map((x) => <option key={x}>{x}</option>)}
    </select>
  );
}

/** How many teams reached each score, with the pinned team's bar picked out. */
function Spread({ rows, mine }: { rows: SkillsRow[]; mine?: SkillsRow }) {
  const top = rows.reduce((n, r) => Math.max(n, r.score), 1), width = Math.max(1, Math.ceil((top + 1) / 28));
  const bars = Array.from({ length: Math.ceil((top + 1) / width) }, (_, i) => rows.filter((r) => Math.floor(r.score / width) === i).length);
  const tallest = Math.max(...bars), at = mine && Math.floor(mine.score / width);
  return (
    <figure className="card p-5">
      <h2 className="kicker">How the scores spread</h2>
      <div className="mt-4 flex h-28 items-end gap-0.5" role="img" aria-label={`Scores from 0 to ${top} among ${rows.length} teams`}>
        {bars.map((n, i) => (
          <span key={i} title={`${i * width}–${i * width + width - 1} points: ${n} ${n === 1 ? "team" : "teams"}`} className={`flex-1 rounded-t-sm ${i === at ? "bg-[#ff7a3d]" : "bg-brand/70 hover:bg-brand"}`} style={{ height: n ? `${Math.max(3, (100 * n) / tallest)}%` : 0 }} />
        ))}
      </div>
      <figcaption className="label mt-2 flex justify-between"><span>0</span>{mine && <span className="font-medium text-ink">{mine.team} beats {Math.round((100 * rows.filter((r) => r.score < mine.score).length) / rows.length)}% of teams</span>}<span>{top} points</span></figcaption>
    </figure>
  );
}

function Skills() {
  const [grade, setGrade] = useState<Grade>("High School");
  const [data, setData] = useState<Partial<Record<Grade, { rows: SkillsRow[]; at: Date }>>>({});
  const [problem, setProblem] = useState("");
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [sort, setSort] = useState<"score" | "driver" | "auton">("score");
  const [count, setCount] = useState(50);
  const [open, setOpen] = useState("");
  const [pin, setPin] = useState("");
  const current = data[grade], rows = current?.rows ?? [];

  useEffect(() => {
    try {
      setPin(localStorage.getItem(pinKey) ?? "");
    } catch { /* no team is pinned */ }
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const fresh = await worldSkills(grade, fetch, signal);
      setData((old) => ({ ...old, [grade]: { rows: fresh, at: new Date() } }));
      setProblem("");
    } catch (e) {
      if (!signal?.aborted) setProblem(`The standings couldn’t be loaded. ${e instanceof TypeError ? "Check your connection. A school network may be blocking events.vex.com." : (e as Error).message}`);
    }
  }, [grade]);

  // Kept fresh while the page is being looked at
  useEffect(() => {
    const control = new AbortController();
    load(control.signal);
    const timer = setInterval(() => { if (!document.hidden) load(control.signal); }, refresh);
    return () => { control.abort(); clearInterval(timer); };
  }, [load]);

  const countries = useMemo(() => options(rows.map((r) => r.country)), [rows]);
  const regions = useMemo(() => options(rows.filter((r) => !country || r.country === country).map((r) => r.region)), [rows, country]);
  const local = useMemo(() => {
    const list = rows.filter((r) => (!country || r.country === country) && (!region || r.region === region));
    const sorted = sort === "score" ? list : [...list].sort((a, b) => b[sort] - a[sort] || a.rank - b.rank);
    return sorted.map((row, i) => ({ row, place: i + 1 }));
  }, [rows, country, region, sort]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? local.filter(({ row }) => words.every((w) => `${row.team} ${row.name} ${row.organization} ${row.city}`.toLowerCase().includes(w))) : local;
  const mine = rows.find((r) => r.team === pin), narrowed = Boolean(country || region || sort !== "score");

  function setTeam(team: string) {
    setPin(team);
    try {
      localStorage.setItem(pinKey, team);
    } catch { /* pinned for this visit */ }
  }

  const line = ({ row, place }: { row: SkillsRow; place: number }) => (
    <li key={row.team} className={`border-t border-rule ${row.team === pin ? "bg-tint/60" : ""}`}>
      <button aria-expanded={open === row.team} onClick={() => setOpen(open === row.team ? "" : row.team)} className="grid w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-none border-0 bg-transparent px-4 py-3 text-left font-normal shadow-none sm:grid-cols-[3.5rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem] active:scale-100">
        <span className={`text-lg font-semibold tabular-nums ${place <= 3 ? "text-brand" : "text-mute"}`}>{place}</span>
        <span className="min-w-0">
          <span className="block truncate text-base"><b className="font-semibold">{row.team}</b> <span className="text-mute">{row.name}</span></span>
          <span className="block truncate text-[13px] text-mute">{narrowed && <>World #{row.rank} · </>}{[row.region, row.country].filter(Boolean).join(", ")}</span>
          <span className="block text-[13px] tabular-nums text-mute sm:hidden">Driver {row.driver} · Auto {row.auton}</span>
        </span>
        <span className="hidden text-right tabular-nums sm:block">{row.driver}</span>
        <span className="hidden text-right tabular-nums sm:block">{row.auton}</span>
        <span className="text-right text-xl font-semibold tabular-nums">{row.score}</span>
      </button>
      {open === row.team && (
        <div className="rise px-4 pb-4 text-sm sm:pl-[4.5rem]">
          <p>{[row.organization, row.city].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 text-mute">Highest driver run {row.bestDriver}, highest autonomous run {row.bestAuton}. Ranked score set {row.date && `at an event starting ${day(row.date, true)}`}.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setTeam(row.team === pin ? "" : row.team)} className="flex items-center gap-1.5"><Icon name="star" filled={row.team === pin} className="h-4 w-4" />{row.team === pin ? "Unpin" : "Pin this team"}</button>
            <a className="button" href={`${vexSite}/teams/V5RC/${encodeURIComponent(row.team)}`} target="_blank" rel="noreferrer">Team page</a>
            {row.event && <a className="button" href={`${vexSite}/${row.event}.html`} target="_blank" rel="noreferrer">Event</a>}
          </div>
        </div>
      )}
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="segments" role="group" aria-label="Grade">
          {grades.map(([g, name]) => <button key={g} className="py-2" aria-pressed={grade === g} onClick={() => { setGrade(g); setQuery(""); setCountry(""); setRegion(""); setCount(50); setProblem(""); }}>{name}</button>)}
        </div>
        <p className="label ml-auto flex items-center gap-2" aria-live="polite">
          {current && <>Updated {current.at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}<button className="px-2.5 py-1 text-[13px]" onClick={() => load()}>Refresh</button></>}
        </p>
      </div>
      {problem && <p role="alert" className="card flex flex-wrap items-center gap-3 p-4 text-sm text-red-700 dark:text-red-400">{problem}<button className="ml-auto" onClick={() => load()}>Try again</button></p>}
      {!current && !problem && <p className="card p-10 text-center text-mute">Loading the world standings from VEX Events…</p>}

      {current && (
        <>
          <div className="grid gap-4 lg:grid-cols-[5fr_7fr]">
            <section className="glow flex flex-col justify-between rounded-xl p-6 text-white shadow-sm">
              {mine ? (
                <>
                  <p className="text-sm text-white/85">Your team · {mine.name}</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight">{mine.team}</p>
                  <p className="mt-5 text-lg"><b className="text-3xl font-semibold">#{mine.rank}</b> in the world with <b>{mine.score}</b></p>
                </>
              ) : (
                <>
                  <p className="text-sm text-white/85">Top score in the world</p>
                  <p className="mt-1 text-5xl font-semibold tracking-tight">{rows[0]?.score ?? "–"}</p>
                  <p className="mt-5 text-lg"><b>{rows[0]?.team}</b> {rows[0]?.name}</p>
                </>
              )}
              <p className="mt-1 text-sm text-white/85">{rows.length.toLocaleString()} teams from {countries.length} countries</p>
            </section>
            <Spread rows={rows} mine={mine} />
          </div>

          <section className="card">
            <div className="flex flex-wrap gap-2 p-4">
              <input type="search" className="field min-w-52 flex-1" placeholder="Team number, name or school" aria-label="Find a team" value={query} onChange={(e) => { setQuery(e.target.value); setCount(50); }} />
              <Pick label="Country" all="Every country" value={country} list={countries} onChange={(v) => { setCountry(v); setRegion(""); setCount(50); }} />
              <Pick label="Region" all="Every region" value={region} list={regions} onChange={(v) => { setRegion(v); setCount(50); }} />
              <select aria-label="Rank by" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="field w-auto pr-2"><option value="score">By total</option><option value="driver">By driver</option><option value="auton">By autonomous</option></select>
            </div>
            <div className="label hidden grid-cols-[3.5rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem] gap-x-2 px-4 pb-2 sm:grid" aria-hidden><span>Rank</span><span>Team</span><span className="text-right">Driver</span><span className="text-right">Auto</span><span className="text-right">Total</span></div>
            <ol>{found.slice(0, count).map(line)}</ol>
            {!found.length && <p className="border-t border-rule p-8 text-center text-mute">No team matches. Teams appear once they have a skills score this season.</p>}
            {found.length > count && <button className="w-full rounded-none border-x-0 border-b-0 py-3 shadow-none" onClick={() => setCount(count + 100)}>Show more ({(found.length - count).toLocaleString()} left)</button>}
          </section>
        </>
      )}
    </div>
  );
}

const names: Record<Status, string> = { today: "Today", league: "League under way", upcoming: "Upcoming", past: "Finished" };

function EventRow({ event, now, onWatch }: { event: VexEvent; now: string; onWatch: (e: VexEvent, url: string) => void }) {
  const s = status(event, now), meant = gradesIn(event.name);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-rule px-4 py-3.5 sm:px-5">
      <div className="min-w-0 flex-[1_1_17rem]">
        <a href={`${vexSite}/${event.sku}.html`} target="_blank" rel="noreferrer" className="font-medium text-brand hover:underline">{event.name}</a>
        <p className="mt-0.5 text-[13px] text-mute">{dates(event)}{place(event) && ` · ${place(event)}`}</p>
        <p className="mt-1.5 flex flex-wrap gap-1.5">
          <span className={`chip ${s === "today" ? "bg-red-600 text-white" : s === "league" ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300" : "bg-wash text-mute"}`}>{names[s]}</span>
          {meant.map((g) => <span key={g} className="chip bg-tint text-brand">{g}</span>)}
          {event.level && event.level !== "Other" && <span className="chip bg-green-100 text-green-800 dark:bg-green-400/15 dark:text-green-300">{event.level}</span>}
        </p>
      </div>
      {event.streams?.map((url) => {
        const inside = player(url, location.hostname), site = new URL(url).hostname.replace(/^www\./, "");
        return inside
          ? <button key={url} className="primary flex items-center gap-2 px-4 py-2" onClick={() => onWatch(event, url)}><Icon name="play" filled className="h-4 w-4" />Watch</button>
          : <a key={url} className="button flex items-center gap-2 px-4 py-2" href={url} target="_blank" rel="noreferrer"><Icon name="play" className="h-4 w-4" />{/youtu|twitch|vimeo/.test(site) ? "Open channel" : `Open ${site}`}</a>;
      })}
    </li>
  );
}

function Player({ event, url, onClose }: { event: VexEvent; url: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current!.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()} aria-label={event.name} className="card m-auto w-[min(64rem,calc(100vw-1.5rem))] p-0 text-ink">
      <iframe src={player(url, location.hostname)!} title={event.name} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="block aspect-video w-full border-0 bg-black" />
      <div className="flex items-center gap-3 p-4">
        <p className="min-w-0 flex-1"><span className="block truncate font-medium">{event.name}</span><span className="label">{dates(event)}</span></p>
        <a className="button shrink-0" href={url} target="_blank" rel="noreferrer">Open original</a>
        <button className="shrink-0" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}

interface Lists { events: VexEvent[]; listed: string; streamed: string }

/** Both event tabs: every event, or only the ones with a livestream. */
function Events({ live }: { live: boolean }) {
  const [lists, setLists] = useState<Lists | null>(null);
  const [problem, setProblem] = useState(false);
  const [when, setWhen] = useState<"next" | "past">("next");
  const [grade, setGrade] = useState<Grade | "">("");
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [level, setLevel] = useState("");
  const [count, setCount] = useState(40);
  const [watching, setWatching] = useState<{ event: VexEvent; url: string } | null>(null);
  const now = today();

  useEffect(() => {
    let current = true;
    const read = async (name: string): Promise<EventFile> => {
      const response = await fetch(`vex/${name}.json`, { cache: "no-cache" });
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    };
    Promise.all([read("events"), read("streams")]).then(
      ([all, streamed]) => { if (current) setLists({ events: mergeEvents(all.events, streamed.events), listed: all.updated, streamed: streamed.updated }); },
      () => { if (current) setProblem(true); },
    );
    return () => { current = false; };
  }, []);

  if (problem) return <p role="alert" className="card p-6 text-red-700 dark:text-red-400">The events couldn’t be loaded. Check your connection and reload the page.</p>;
  if (!lists) return <p className="card p-10 text-center text-mute">Loading events…</p>;

  const pool = live ? lists.events.filter((e) => e.streams) : lists.events;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = pool.filter((e) => {
    const meant = gradesIn(e.name);
    return (!grade || !meant.length || meant.includes(grade)) && (!country || e.country === country) && (!region || e.region === region) && (!level || e.level === level)
      && words.every((w) => `${e.name} ${e.sku} ${e.venue ?? ""} ${place(e)}`.toLowerCase().includes(w));
  });
  const of = (...wanted: Status[]) => matches.filter((e) => wanted.includes(status(e, now)));
  const on = of("today"), leagues = of("league"), rest = when === "past" ? of("past").reverse() : [...of("upcoming"), ...(live ? leagues : [])];
  const countries = options(pool.map((e) => e.country)), regions = options(pool.filter((e) => !country || e.country === country).map((e) => e.region)), levels = options(pool.map((e) => e.level)).filter((l) => l !== "Other");
  const row = (e: VexEvent) => <EventRow key={e.sku} event={e} now={now} onWatch={(event, url) => setWatching({ event, url })} />;
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setCount(40); };

  return (
    <div className="space-y-4">
      {!live && !lists.listed && (
        <p className="card border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
          This list only has events with a livestream for now. <a className="font-medium underline" href={`${vexSite}/robot-competitions/vex-robotics-competition`} target="_blank" rel="noreferrer">See every event on VEX Events</a>.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <div className="segments" role="group" aria-label="Grade">
          <button className="py-2" aria-pressed={!grade} onClick={() => reset(setGrade)("")}>All</button>
          {grades.map(([g, name]) => <button key={g} className="py-2" aria-pressed={grade === g} onClick={() => reset(setGrade)(g)}>{name}</button>)}
        </div>
        <input type="search" className="field min-w-52 flex-1" placeholder="Event, city or event code" aria-label="Find an event" value={query} onChange={(e) => reset(setQuery)(e.target.value)} />
        {countries.length > 1 && <Pick label="Country" all="Every country" value={country} list={countries} onChange={(v) => { reset(setCountry)(v); setRegion(""); }} />}
        {regions.length > 1 && <Pick label="Region" all="Every region" value={region} list={regions} onChange={reset(setRegion)} />}
        {levels.length > 1 && <Pick label="Level" all="Every level" value={level} list={levels} onChange={reset(setLevel)} />}
      </div>

      <section className="card">
        <h2 className="kicker flex items-center gap-2.5 px-4 py-4 sm:px-5">
          <span className={`h-2.5 w-2.5 rounded-full ${on.length ? "live-dot bg-red-600" : "bg-rule"}`} />{on.length ? `On today (${on.length})` : live ? "No streamed events today" : "No events today"}
        </h2>
        {on.length > 0 && <ul>{on.map(row)}</ul>}
      </section>

      {!live && leagues.length > 0 && (
        <details className="card">
          <summary className="kicker cursor-pointer px-4 py-4 sm:px-5">Leagues under way ({leagues.length})</summary>
          <ul>{leagues.map(row)}</ul>
        </details>
      )}

      <section className="card">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="segments" role="group" aria-label="When">
            <button aria-pressed={when === "next"} onClick={() => reset(setWhen)("next")}>Coming up</button>
            <button aria-pressed={when === "past"} onClick={() => reset(setWhen)("past")}>{live ? "Replays" : "Finished"}</button>
          </div>
          <span className="label ml-auto">{rest.length.toLocaleString()} {rest.length === 1 ? "event" : "events"}</span>
        </div>
        <ul>{rest.slice(0, count).map(row)}</ul>
        {!rest.length && <p className="border-t border-rule p-8 text-center text-mute">Nothing matches.</p>}
        {rest.length > count && <button className="w-full rounded-none border-x-0 border-b-0 py-3 shadow-none" onClick={() => setCount(count + 80)}>Show more ({(rest.length - count).toLocaleString()} left)</button>}
      </section>

      <p className="label">
        {!live && lists.listed && <>Event list from {new Date(lists.listed).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}. </>}
        Livestream links from {day(lists.streamed, true)}, as posted by each organizer. Dates can change, so check the event’s page. <a className="underline hover:text-ink" href={`${vexSite}/webcasts`} target="_blank" rel="noreferrer">Newest webcasts on VEX Events</a>
      </p>
      {watching && <Player {...watching} onClose={() => setWatching(null)} />}
    </div>
  );
}

export default function Robotics({ tab = "skills" }: { tab?: string }) {
  const shown = tabs.some(([key]) => key === tab) ? tab : "skills";
  return (
    <article className="rise mx-auto max-w-5xl py-8">
      <header>
        <span className="chip bg-tint text-brand">{season.game} · {season.years}</span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">VEX V5 Robotics</h1>
        <p className="mt-2 leading-relaxed text-mute">World Skills standings, events and livestreams for middle and high school teams.</p>
      </header>
      <nav aria-label="Robotics" className="my-5 flex gap-1 overflow-x-auto border-b border-rule">
        {tabs.map(([key, name]) => (
          <a key={key} href={`#robotics/${key}`} aria-current={shown === key ? "page" : undefined} className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 font-medium sm:px-4 ${shown === key ? "border-brand text-brand" : "border-transparent text-mute hover:text-ink"}`}>{name}</a>
        ))}
      </nav>
      {shown === "skills" ? <Skills /> : <Events key={shown} live={shown === "live"} />}
      <p className="label mt-6">Data from <a className="underline hover:text-ink" href={vexSite} target="_blank" rel="noreferrer">events.vex.com</a>. GraphSmart isn’t affiliated with VEX Robotics.</p>
    </article>
  );
}
