import { categories, hardSecrets, secrets, type Secret } from "./imposter-words.ts";
import { confessions, isNWord, isRude, isSpam } from "./manners.ts";

/** The rules of Imposter. The host's device keeps the Game; everyone, the host included, is shown only their own View of it. */
export type Phase = "lobby" | "reveal" | "clue" | "vote" | "result" | "over";
/** In "steal" the word is harder, and an imposter who types it in the chat wins on the spot. */
export type Mode = "classic" | "steal";
export interface Settings { mode: Mode; rounds: number; imposters: number; category: string; seconds: number; aloud: boolean; listed: boolean; chat: boolean }
export interface Player { id: string; name: string; look: number; points: number; away: boolean; playing: boolean; out: boolean; gone: boolean }
/** `text` is empty for a clue said out loud, and null for a missed turn. */
export interface Clue { by: string; round: number; text: string | null }
export interface Verdict { votes: Record<string, string>; out: string | null; caught: boolean }

/** `swapped` marks one that was rude and got replaced. `out` marks a message between people who are out or watching, which players still in the game can't see until it ends. */
export interface Message { n: number; by: string; name: string; look: number; text: string; at: number; out: boolean; swapped: boolean }

export interface Game {
  phase: Phase; host: string; players: Player[]; settings: Settings;
  secret: Secret | null; imposters: string[]; order: string[]; queue: string[]; round: number; deadline: number | null;
  clues: Clue[]; ready: string[]; votes: Record<string, string>; verdict: Verdict | null; winner: "group" | "imposters" | null; thief: string | null; used: string[]; chat: Message[];
  /** How many games have started, and the last of them that each muted player is muted for. */
  played: number; silenced: Record<string, number>;
  /** When each player's time-out for spamming ends. */
  timeouts: Record<string, number>;
  /** Players who outrank the host. */
  admins: string[];
}

export type Action =
  | { type: "join"; name: string; look: number }
  | { type: "settings"; settings: Partial<Settings> }
  | { type: "start" } | { type: "ready" } | { type: "clue"; text: string } | { type: "vote"; for: string }
  | { type: "skip" } | { type: "close" } | { type: "next" } | { type: "lobby" }
  | { type: "look"; look: number } | { type: "chat"; text: string }
  | { type: "crown"; id: string } | { type: "leave" } | { type: "mute"; id: string } | { type: "unmute"; id: string } | { type: "remove"; id: string } | { type: "away"; id: string; away: boolean };

/** How many choices there are for each part of a face. A look is one number that packs in a choice for each. */
export const faceParts = { colour: 12, eyes: 8, mouth: 8, hair: 8, hat: 8, extra: 6 };
export type FacePart = keyof typeof faceParts;
export type FaceChoices = Record<FacePart, number>;
const parts = Object.entries(faceParts) as [FacePart, number][];
export const looks = parts.reduce((n, [, size]) => n * size, 1), colours = faceParts.colour;

export function readFace(look: number): FaceChoices {
  const face = {} as FaceChoices;
  let rest = within(look, 0, looks - 1, 0);
  for (const [part, size] of parts) {
    face[part] = rest % size;
    rest = Math.floor(rest / size);
  }
  return face;
}
export const makeFace = (face: FaceChoices) => parts.reduceRight((n, [part, size]) => n * size + face[part], 0);

export const fewest = 3, most = 12, longestClue = 40, longestMessage = 140, longestGuess = 6;
export const timeout = 60_000;
const messagesKept = 40;
export const mostImposters = (players: number) => Math.max(1, Math.floor((players - 1) / 2));

const tidy = (text: unknown, length: number) => String(text ?? "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, length).trim();
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
// Short words have to match whole ones, or Pi would rule out "spinning"
const givesAway = (text: string, word: string) => (plain(word).length > 4 ? plain(text).includes(plain(word)) : text.split(/[^\p{L}\p{N}]+/u).some((w) => plain(w).replace(/s$/, "") === plain(word).replace(/s$/, "")));
const within = (n: unknown, low: number, high: number, otherwise: number) => (Number.isInteger(n) ? Math.min(high, Math.max(low, n as number)) : otherwise);

const cleanName = (name: unknown) => {
  const text = tidy(name, 14);
  // Ng is a common surname
  return text && !isRude(text) && (!isNWord(text) || /(^| )ng( |$)/i.test(text)) ? text : "Player";
};

export function newGame(host: string, name: string, look: number): Game {
  const empty: Game = {
    phase: "lobby", host, players: [], settings: { mode: "classic", rounds: 2, imposters: 1, category: "", seconds: 45, aloud: false, listed: true, chat: true },
    secret: null, imposters: [], order: [], queue: [], round: 0, deadline: null, clues: [], ready: [], votes: {}, verdict: null, winner: null, thief: null, used: [], chat: [], played: 0, silenced: {}, timeouts: {}, admins: [],
  };
  return act(empty, host, { type: "join", name, look });
}

const playing = (g: Game) => g.players.filter((p) => p.playing && !p.out);
const alive = (g: Game, id: string) => playing(g).some((p) => p.id === id);
const underWay = (g: Game) => g.phase !== "lobby" && g.phase !== "over";

/** Whoever is in charge of the settings and the players: an admin if one is here, and otherwise the host. */
const leader = (g: Game) => g.players.find((p) => g.admins.includes(p.id) && !p.away && !p.gone);
const isBoss = (g: Game, id: string) => g.admins.includes(id) || (id === g.host && !leader(g));
/** The host always keeps the game moving. */
const runs = (g: Game, id: string) => id === g.host || g.admins.includes(id);

const isSilenced = (g: Game, id: string) => g.silenced[id] > g.played || (g.silenced[id] === g.played && underWay(g));

function post(g: Game, p: Player, text: string, now: number, swapped = false) {
  g.chat = [...g.chat, { n: (g.chat.at(-1)?.n ?? 0) + 1, by: p.id, name: p.name, look: p.look, text, at: now, out: underWay(g) && !alive(g, p.id), swapped }].slice(-messagesKept);
}

/** Mutes someone for the rest of this game, or all of the next if none is being played. */
function silence(g: Game, p: Player, now: number) {
  g.silenced[p.id] = g.played + (underWay(g) ? 0 : 1);
  post(g, p, "I am muted for the whole game, and I deserve it.", now, true);
}

/** No two players look exactly alike. */
function ownLook(g: Game, by: string, wanted: unknown): number {
  let look = within(wanted, 0, looks - 1, 0);
  while (g.players.some((p) => p.id !== by && !p.gone && p.look === look)) look = look - (look % colours) + ((look + 1) % colours);
  return look;
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

const clock = (g: Game, now: number) => { g.deadline = g.settings.seconds ? now + g.settings.seconds * 1000 : null; };

function startRound(g: Game, now: number) {
  g.phase = "clue";
  g.round++;
  // Someone different opens each round
  const first = (g.round - 1) % g.order.length;
  g.queue = [...g.order.slice(first), ...g.order.slice(0, first)].filter((id) => alive(g, id));
  clock(g, now);
}

function endTurn(g: Game, now: number) {
  g.queue.shift();
  if (g.queue.length) return clock(g, now);
  if (g.round % g.settings.rounds) return startRound(g, now);
  g.phase = "vote";
  g.votes = {};
  g.deadline = null;
}

function leaders(g: Game): [string, number][] {
  const tally = new Map<string, number>();
  for (const id of Object.values(g.votes)) tally.set(id, (tally.get(id) ?? 0) + 1);
  const top = Math.max(0, ...tally.values());
  return [...tally].filter(([, n]) => n === top);
}

/** An admin is never voted out. As few votes as possible move to whoever is next, starting with the admin's own. */
function spare(g: Game) {
  const safe = leaders(g).length === 1 && g.admins.includes(leaders(g)[0][0]) ? leaders(g)[0][0] : null;
  if (!safe) return;
  const votesFor = (id: string) => Object.values(g.votes).filter((v) => v === id).length;
  const others = playing(g).map((p) => p.id).filter((id) => !g.admins.includes(id)).sort((a, b) => votesFor(b) - votesFor(a));
  const next = others[0];
  if (!next) return void (g.votes = {});
  if (g.votes[safe]) g.votes[safe] = next;
  while (votesFor(safe) > votesFor(next)) {
    const voter = Object.keys(g.votes).find((id) => g.votes[id] === safe && id !== next);
    if (!voter) return void delete g.votes[next];
    g.votes[voter] = next;
  }
}

function count(g: Game) {
  spare(g);
  const top = leaders(g);
  const out = top.length === 1 ? top[0][0] : null;
  g.verdict = { votes: g.votes, out, caught: out !== null && g.imposters.includes(out) };
  if (out) g.players.find((p) => p.id === out)!.out = true;
  g.phase = "result";
}

/** Ends the game if a side has won. Imposters win once they are at least half of those left. */
function finish(g: Game): boolean {
  const left = playing(g), bad = left.filter((p) => g.imposters.includes(p.id)).length;
  if (bad && bad < left.length - bad) return false;
  end(g, bad > 0);
  return true;
}

function end(g: Game, bad: boolean) {
  g.winner = bad ? "imposters" : "group";
  g.phase = "over";
  g.deadline = null;
  for (const p of g.players) if (p.playing && !p.gone && g.imposters.includes(p.id) === bad) p.points += bad ? 2 : 1;
}

/** Moves on once nobody present is being waited for. */
function settle(g: Game, now: number) {
  const here = playing(g).filter((p) => !p.away);
  if (!here.length) return;
  if (g.phase === "reveal" && here.every((p) => g.ready.includes(p.id))) startRound(g, now);
  else if (g.phase === "vote" && here.every((p) => g.votes[p.id])) count(g);
}

/** The game after someone does something. Throws, with a reason they can be shown, if they may not. */
export function act(old: Game, by: string, action: Action, now = Date.now(), random: () => number = Math.random): Game {
  const g = structuredClone(old), me = g.players.find((p) => p.id === by);
  if (action.type !== "join" && !me) throw new Error("You aren’t in this game.");
  if ((["crown", "away"].includes(action.type) && by !== g.host) || (["start", "skip", "close", "next", "lobby"].includes(action.type) && !runs(g, by))) throw new Error("Only the host can do that.");
  if (["settings", "mute", "unmute", "remove"].includes(action.type) && !isBoss(g, by)) throw new Error(by === g.host ? `${leader(g)!.name} is in charge of that.` : "Only the host can do that.");

  switch (action.type) {
    case "join": {
      const base = cleanName(action.name), others = g.players.filter((p) => p.id !== by && !p.gone);
      if (!me && others.length >= most) throw new Error("This game is full.");
      let name = base;
      const look = ownLook(g, by, action.look);
      for (let n = 2; others.some((p) => plain(p.name) === plain(name)); n++) name = `${base} ${n}`;
      if (me) Object.assign(me, { name, look, away: false });
      else g.players.push({ id: by, name, look, points: 0, away: false, playing: false, out: false, gone: false });
      break;
    }
    case "settings": {
      const s = action.settings;
      if (g.phase !== "lobby" && Object.keys(s).some((k) => k !== "chat")) throw new Error("Settings can change between games.");
      const mode = s.mode === "classic" || s.mode === "steal" ? s.mode : g.settings.mode;
      if (mode === "steal" && s.chat === false) throw new Error("Steal the word needs the chat on.");
      g.settings = {
        mode,
        rounds: within(s.rounds, 1, 5, g.settings.rounds), imposters: within(s.imposters, 1, 5, g.settings.imposters),
        seconds: [0, 30, 45, 60, 90].includes(s.seconds as number) ? s.seconds! : g.settings.seconds,
        category: s.category === "" || categories.includes(s.category as string) ? s.category! : g.settings.category,
        aloud: typeof s.aloud === "boolean" ? s.aloud : g.settings.aloud,
        chat: mode === "steal" || (typeof s.chat === "boolean" ? s.chat : g.settings.chat),
        listed: typeof s.listed === "boolean" ? s.listed : g.settings.listed,
      };
      break;
    }
    case "start": {
      if (g.phase !== "lobby" && g.phase !== "over") throw new Error("A game is already going.");
      g.players = g.players.filter((p) => !p.gone).map((p) => ({ ...p, playing: !p.away, out: false }));
      g.played++;
      for (const m of g.chat) m.out = false;
      const ids = playing(g).map((p) => p.id);
      if (ids.length < fewest) throw new Error(`You need at least ${fewest} players.`);
      const pool = (g.settings.mode === "steal" ? hardSecrets : secrets).filter((s) => !g.settings.category || s.category === g.settings.category), fresh = pool.filter((s) => !g.used.includes(s.word));
      if (!fresh.length) g.used = [];
      const from = fresh.length ? fresh : pool;
      g.secret = from[Math.floor(random() * from.length)];
      g.used.push(g.secret.word);
      g.imposters = shuffle(ids, random).slice(0, Math.min(g.settings.imposters, mostImposters(ids.length)));
      g.order = shuffle(ids, random);
      Object.assign(g, { phase: "reveal", round: 0, queue: [], clues: [], ready: [], votes: {}, verdict: null, winner: null, thief: null, deadline: null });
      break;
    }
    case "look":
      if (g.phase !== "lobby") throw new Error("You can change your face between games.");
      me!.look = ownLook(g, by, action.look);
      break;
    case "chat": {
      const text = tidy(action.text, longestMessage), last = g.chat.filter((m) => m.by === by).at(-5);
      if (!g.settings.chat) throw new Error("The host turned chat off.");
      if (isSilenced(g, by)) throw new Error("You’re muted for this game.");
      if (g.timeouts[by] > now) throw new Error(`You’re timed out for ${Math.ceil((g.timeouts[by] - now) / 1000)} more seconds.`);
      if (!text) throw new Error("Type a message first.");
      if (last && now - last.at < 8000) throw new Error("Slow down a little.");
      // Looks back over single letters too, in case it's being spelled out one message at a time
      const mine = g.chat.filter((m) => m.by === by), spelled = mine.slice(mine.findLastIndex((m) => m.text.length > 1) + 1).map((m) => m.text);
      if (isNWord(text) || (text.length === 1 && isNWord([...spelled, text].join(" ")))) {
        silence(g, me!, now);
        break;
      }
      const recent = mine.slice(mine.findLastIndex((m) => m.swapped || now - m.at > timeout) + 1).map((m) => m.text);
      if (isSpam([...recent, text])) {
        g.timeouts[by] = now + timeout;
        post(g, me!, "I am in time-out for spamming.", now, true);
        break;
      }
      // As with clues, an imposter isn't told that they've typed the word
      const named = underWay(g) && me!.playing && givesAway(text, g.secret!.word), bad = g.imposters.includes(by);
      if (named && !bad) throw new Error("That gives away the secret word, so it wasn’t sent.");
      const swapped = isRude(text), safe = confessions.filter((c) => !underWay(g) || !givesAway(c, g.secret!.word));
      post(g, me!, swapped ? safe[Math.floor(random() * safe.length)] : text, now, swapped);
      // Short messages only, or an imposter could paste in every word they can think of
      if (named && bad && alive(g, by) && g.settings.mode === "steal" && text.split(" ").length <= longestGuess) {
        end(g, true);
        g.thief = by;
      }
      break;
    }
    case "ready":
      if (g.phase === "reveal" && alive(g, by) && !g.ready.includes(by)) g.ready.push(by);
      settle(g, now);
      break;
    case "clue": {
      if (g.phase !== "clue" || g.queue[0] !== by) throw new Error("It isn’t your turn.");
      const text = g.settings.aloud ? "" : tidy(action.text, longestClue);
      if (!g.settings.aloud) {
        if (!plain(text)) throw new Error("Type a clue first.");
        if (isNWord(text)) {
          if (!isSilenced(g, by)) silence(g, me!, now);
          break;
        }
        if (isRude(text)) throw new Error("Keep it clean. Try a different clue.");
        // An imposter who types the word isn't told, because the warning would give it away
        if (!g.imposters.includes(by) && givesAway(text, g.secret!.word)) throw new Error("That gives away the secret word. Be sneakier.");
        if (g.clues.some((c) => c.text && plain(c.text) === plain(text))) throw new Error("Someone already used that clue.");
      }
      g.clues.push({ by, round: g.round, text });
      endTurn(g, now);
      break;
    }
    case "skip":
      if (g.phase === "reveal") startRound(g, now);
      else if (g.phase === "clue") {
        g.clues.push({ by: g.queue[0], round: g.round, text: null });
        endTurn(g, now);
      }
      break;
    case "vote":
      if (g.phase !== "vote" || !alive(g, by)) throw new Error("You can’t vote right now.");
      if (action.for === by || !alive(g, action.for)) throw new Error("Pick someone else.");
      if (g.votes[by]) throw new Error("You’ve already voted.");
      g.votes[by] = action.for;
      settle(g, now);
      break;
    case "close":
      if (g.phase === "vote") count(g);
      break;
    case "next":
      if (g.phase === "result" && !finish(g)) startRound(g, now);
      break;
    case "lobby":
      g.players = g.players.filter((p) => !p.gone).map((p) => ({ ...p, playing: false, out: false }));
      Object.assign(g, { phase: "lobby", secret: null, imposters: [], queue: [], clues: [], votes: {}, verdict: null, winner: null, thief: null, deadline: null });
      break;
    case "crown":
      if (!g.admins.includes(action.id)) g.admins.push(action.id);
      break;
    case "mute":
      g.silenced[action.id] = g.played + (underWay(g) ? 0 : 1);
      break;
    case "unmute":
      if (action.id === by) throw new Error("You can’t unmute yourself.");
      delete g.silenced[action.id];
      break;
    case "away": {
      const p = g.players.find((q) => q.id === action.id);
      if (p) p.away = action.away;
      settle(g, now);
      break;
    }
    case "leave":
    case "remove": {
      const id = action.type === "leave" ? by : action.id, p = g.players.find((q) => q.id === id);
      if (!p || p.id === g.host) break;
      if (!p.playing || g.phase === "lobby") {
        g.players = g.players.filter((q) => q !== p);
        break;
      }
      const speaking = g.queue[0] === p.id;
      Object.assign(p, { gone: true, out: true, away: true });
      if (g.phase === "result" || g.phase === "over" || finish(g)) break;
      delete g.votes[p.id];
      for (const [voter, id] of Object.entries(g.votes)) if (id === p.id) delete g.votes[voter];
      if (g.phase === "clue") {
        if (speaking) endTurn(g, now);
        else g.queue = g.queue.filter((id) => id !== p.id);
      }
      settle(g, now);
    }
  }
  return g;
}

/** A lobby as strangers see it in the public list. */
export interface Listing { code: string; name: string; look: number; players: number; playing: boolean }

export function listing(g: Game, code: string): Listing | null {
  const owner = g.players.find((p) => p.id === g.host)!;
  return g.settings.listed ? { code, name: owner.name, look: owner.look, players: g.players.filter((p) => !p.gone).length, playing: g.phase !== "lobby" } : null;
}

/** Anyone can write to the public list, so nothing in it is taken on trust. */
export function readListing(raw: unknown): Listing | null {
  const r = raw as Listing | null;
  if (!r || typeof r !== "object" || !/^[B-DF-HJ-NP-TV-XZ]{4}$/.test(String(r.code)) || !Number.isInteger(r.players) || r.players < 1) return null;
  return { code: r.code, name: cleanName(r.name), look: within(r.look, 0, looks - 1, 0), players: Math.min(most, r.players), playing: r.playing === true };
}

export interface View {
  phase: Phase; you: string; host: string; settings: Settings; players: (Omit<Player, "gone"> & { done: boolean })[];
  /** Null for someone watching. */
  role: "group" | "imposter" | null; word: string | null; hint: string | null; imposterCount: number;
  round: number; turn: string | null; left: number | null; clues: Clue[]; verdict: Verdict | null; winner: Game["winner"]; thief: string | null; imposters: string[] | null; chat: Message[]; silenced: string[];
  /** How long you're in time-out for, in milliseconds. */
  timeout: number;
  /** Whether you're in charge of settings and players, and whether you can move the game along. */
  boss: boolean; runs: boolean;
  /** For the host: who is in charge instead. */
  leader: string | null;
}

/** Everything one player may know, and nothing else. This is all that is ever sent to their device. An admin who is the imposter is told the word too. */
export function view(g: Game, you: string, now = Date.now()): View {
  const over = g.phase === "over", me = g.players.find((p) => p.id === you);
  const role = g.secret && me?.playing ? (g.imposters.includes(you) ? "imposter" : "group") : null;
  return {
    phase: g.phase, you, host: g.host, settings: g.settings,
    players: g.players.filter((p) => !p.gone || p.playing).map(({ gone: _, ...p }) => ({ ...p, done: g.phase === "reveal" ? g.ready.includes(p.id) : g.phase === "vote" && p.id in g.votes })),
    role, word: over || role === "group" || (role && g.admins.includes(you)) ? g.secret!.word : null, hint: over || role === "imposter" ? g.secret!.hint : null, imposterCount: g.imposters.length,
    round: g.round, turn: g.phase === "clue" ? g.queue[0] ?? null : null, left: g.deadline === null ? null : Math.max(0, g.deadline - now),
    clues: g.clues, verdict: g.phase === "result" ? g.verdict : null, winner: g.winner, thief: g.thief, imposters: over ? g.imposters : null,
    chat: g.chat.filter((m) => !m.out || !underWay(g) || !alive(g, you)), silenced: g.players.filter((p) => isSilenced(g, p.id)).map((p) => p.id), timeout: Math.max(0, (g.timeouts[you] ?? 0) - now),
    boss: isBoss(g, you), runs: runs(g, you), leader: you === g.host && !isBoss(g, you) ? leader(g)!.name : null,
  };
}
