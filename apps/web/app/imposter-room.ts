"use client";
import mqtt, { type MqttClient } from "mqtt";
import { act, listing, newGame, readListing, view, type Action, type Game, type Listing, type View } from "@graphsmart/shared/imposter";
import { owner, signedByOwner } from "@graphsmart/shared/owner";
import { agree, identity, lock, unlock, type Identity, type Letter } from "@graphsmart/shared/secure";

/**
 * Connects the players. The host's device runs the game. Messages pass through free public relays, encrypted separately for each player.
 * Direct links between browsers would need no relay, but many school networks block them.
 */
export interface Me { name: string; look: number }
export interface Snapshot { code: string; hosting: boolean; status: "opening" | "on" | "lost" | "ended"; view: View | null; until: number | null; note: string; tick: number }
export interface Room { act: (action: Action) => void; leave: () => void; close: () => void }
type Update = (change: Partial<Snapshot>) => void;

type ToHost = { t: "hello"; token: string; me: Me; proof?: string } | { t: "act"; action: Action } | { t: "ping" } | { t: "bye" };
type ToPlayer = { t: "view"; view: View } | { t: "no"; note: string } | { t: "end"; note: string };
/** What the relays see: who it's from, and either half of a key or a locked letter. `again` asks a guest to introduce themselves once more. */
interface Envelope { from?: string; open?: string; letter?: Letter; again?: boolean; lobby?: Listing; closed?: string }

const relays: [string, { username?: string; password?: string }][] = [
  ["wss://public.cloud.shiftr.io", { username: "public", password: "public" }], // on the ordinary web port, so the least likely to be blocked
  ["wss://broker.emqx.io:8084/mqtt", {}],
  ["wss://broker.hivemq.com:8884/mqtt", {}],
];
const letters = "BCDFGHJKLMNPQRSTVWXZ"; // no vowels, so a code never spells anything
export const codeLength = 4;
export const cleanCode = (text: string) => text.toUpperCase().replace(new RegExp(`[^${letters}]`, "g"), "").slice(0, codeLength);
const pingEvery = 4000, silence = 14000;
const blocked = "Couldn’t reach the game service. Check your internet. If this is a school network it may be blocked, and a phone hotspot may help.";

/** What a guest may ask for. The rules decide whether they're allowed it. */
const askable = ["ready", "clue", "vote", "chat", "look", "settings", "start", "skip", "close", "next", "lobby", "mute", "unmute", "remove"];
/** Ties a proof of being the owner to one conversation, so that nobody can reuse it. */
const claim = (code: string, guest: string, host: string) => `imposter|${code}|${guest}|${host}`;

const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(codeLength)), (b) => letters[b % letters.length]).join("");
const room = (code: string) => `graphsmart/imposter/2/${code}`;
const board = "graphsmart/imposter/2/lobbies"; // where open lobbies are announced, readable by anyone
const announceEvery = 3000;

/** What it takes to pick a game back up after a reload of the page. */
type Saved = { kind: "host"; code: string; game: Game; people: [string, string][]; banned: string[] } | { kind: "guest"; code: string; token: string; me: Me };
const slot = "graphsmart.imposter.room.5";
export function savedRoom(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(slot) ?? "null");
  } catch {
    return null;
  }
}
function save(state: Saved | null) {
  try {
    if (state) sessionStorage.setItem(slot, JSON.stringify(state));
    else sessionStorage.removeItem(slot);
  } catch { /* a reload will lose the game */ }
}

/** Listens to one address on every relay at once, so the game carries on if one of them is down. */
function wire(address: string, hear: (envelope: Envelope, relay: number) => void, up: () => void) {
  const clients: MqttClient[] = relays.map(([url, login], i) => {
    const client = mqtt.connect(url, { ...login, clientId: `gs-${token()}`, clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 4000 });
    client.on("connect", () => client.subscribe(address, (problem) => { if (!problem) up(); }));
    client.on("message", (_, data) => {
      try {
        const envelope = JSON.parse(data.toString());
        if (envelope && typeof envelope === "object") hear(envelope, i);
      } catch { /* not one of ours */ }
    });
    client.on("error", () => {}); // it keeps retrying by itself
    return client;
  });
  return {
    /** Sends through one relay, or all of them. Nothing is queued, since old news is no use. */
    send(to: string, envelope: Envelope, relay?: number) {
      clients.forEach((client, i) => { if (client.connected && (relay === undefined || relay === i)) client.publish(to, JSON.stringify(envelope)); });
    },
    get connected() { return clients.some((c) => c.connected); },
    close() { for (const client of clients) client.end(true); },
  };
}

/** Runs tasks one after another, so messages can't overtake each other while being locked or unlocked. */
function line() {
  let last: Promise<unknown> = Promise.resolve();
  return (task: () => Promise<void>) => { last = last.then(task).catch(() => {}); };
}

/** Watches the public list of lobbies. Each host keeps announcing theirs, so one that goes quiet drops off. */
export function browse(show: (lobbies: Listing[]) => void): () => void {
  const found = new Map<string, { lobby: Listing; at: number }>();
  let shown = "";
  function refresh() {
    for (const [code, { at }] of found) if (Date.now() - at > announceEvery * 4) found.delete(code);
    const list = [...found.values()].map((f) => f.lobby).sort((a, b) => Number(a.playing) - Number(b.playing) || a.code.localeCompare(b.code));
    if (JSON.stringify(list) !== shown) show(list);
    shown = JSON.stringify(list);
  }
  const net = wire(board, ({ lobby, closed }) => {
    const read = readListing(lobby);
    if (read && (found.has(read.code) || found.size < 50)) found.set(read.code, { lobby: read, at: Date.now() });
    else if (typeof closed === "string") found.delete(closed);
    refresh();
  }, () => {});
  const timer = setInterval(refresh, 1000);
  return () => { clearInterval(timer); net.close(); };
}

interface Guest { open: string; key: CryptoKey; relay: number; player: string; queue: ReturnType<typeof line> }

export function host(me: Me, update: Update, saved?: Extract<Saved, { kind: "host" }>): Room {
  const code = saved?.code ?? newCode(), base = room(code);
  let game = saved?.game ?? newGame("host", me.name, me.look), closed = false, ready = false, ticks = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const people = new Map(saved?.people), banned = new Set(saved?.banned); // secret token to player
  const guests = new Map<string, Guest>(), seats = new Map<string, string>(), heard = new Map<string, number>(); // seats: player to guest
  for (const p of game.players) heard.set(p.id, Date.now());
  const mine = identity(), incoming = line();
  const settled = saved ? Promise.resolve() : owner(me.name).then((own) => {
    if (own) game = act(act(game, game.host, { type: "join", name: own.name, look: me.look }), game.host, { type: "crown", id: game.host });
  }, () => {});
  incoming(() => settled);

  function send(from: string | undefined, message: ToPlayer) {
    const guest = from && guests.get(from);
    if (guest) guest.queue(async () => net.send(`${base}/to/${from}`, { letter: await lock(guest.key, message) }, guest.relay));
  }
  let announced = false;
  function announce() {
    const lobby = listing(game, code);
    if (lobby) net.send(board, { lobby });
    else if (announced) net.send(board, { closed: code });
    announced = Boolean(lobby);
  }
  const show = (player: string) => send(seats.get(player), { t: "view", view: view(game, player) });

  function publish() {
    const now = Date.now(), own = view(game, game.host, now);
    for (const player of seats.keys()) show(player);
    update({ view: own, until: own.left === null ? null : now + own.left, tick: ++ticks });
    save({ kind: "host", code, game, people: [...people], banned: [...banned] });
    announce();
    clearTimeout(timer);
    if (game.deadline !== null) timer = setTimeout(() => apply(game.host, { type: "skip" }), Math.max(0, game.deadline - now) + 400);
  }

  /** Returns why it wasn't allowed, if it wasn't. */
  function apply(by: string, action: Action): string {
    if (closed) return "";
    try {
      game = act(game, by, action);
    } catch (e) {
      return (e as Error).message;
    }
    publish();
    return "";
  }

  /** Does what someone asks, and shows the door to anyone it removes. */
  function command(by: string, action: Action): string {
    const problem = apply(by, action);
    if (!problem && action.type === "remove" && !game.players.some((p) => p.id === action.id && !p.gone)) {
      for (const [secret, id] of people) if (id === action.id) banned.add(secret);
      send(seats.get(action.id), { t: "end", note: "You were removed from this game." });
      seats.delete(action.id);
    }
    return problem;
  }

  async function read(from: string, guest: Guest, message: ToHost) {
    if (message.t === "hello" && typeof message.token === "string") {
      if (banned.has(message.token)) return send(from, { t: "end", note: "The host removed you from this game." });
      const id = people.get(message.token) ?? token().slice(0, 8);
      // Someone coming back keeps their seat and name
      const known = game.players.some((p) => p.id === id && !p.gone);
      seats.set(id, from);
      guest.player = id;
      heard.set(id, Date.now());
      people.set(message.token, id);
      const problem = known ? apply(game.host, { type: "away", id, away: false }) : apply(id, { type: "join", name: String(message.me?.name ?? ""), look: Number(message.me?.look) });
      if (problem) {
        seats.delete(id);
        people.delete(message.token);
        guest.player = "";
        send(from, { t: "end", note: problem });
      } else if (typeof message.proof === "string" && await signedByOwner(claim(code, guest.open, (await mine).open), message.proof)) apply(game.host, { type: "crown", id });
      return;
    }
    const id = guest.player;
    if (!id || seats.get(id) !== from) return;
    heard.set(id, Date.now());
    if (game.players.find((p) => p.id === id)?.away) apply(game.host, { type: "away", id, away: false });
    if (message.t === "ping") show(id); // also makes up for anything that got lost
    else if (message.t === "bye") {
      seats.delete(id);
      apply(id, { type: "leave" });
    } else if (message.t === "act" && askable.includes(message.action?.type)) {
      const problem = command(id, message.action);
      if (problem) send(from, { t: "no", note: problem });
    }
  }

  const net = wire(`${base}/host`, ({ from, open, letter }, relay) => {
    if (closed || typeof from !== "string" || !/^[0-9a-f]{24}$/.test(from)) return;
    incoming(async () => {
      const to = `${base}/to/${from}`, known = guests.get(from);
      if (typeof open === "string") {
        if (known?.open === open) known.relay = relay;
        else {
          if (guests.size >= 200) guests.delete(guests.keys().next().value!);
          guests.set(from, { open, key: await agree(await mine, open), relay, player: "", queue: line() });
        }
        net.send(to, { open: (await mine).open }, relay);
      } else if (letter) {
        if (!known) return net.send(to, { again: true }, relay);
        const message = await unlock<ToHost>(known.key, letter);
        known.relay = relay;
        await read(from, known, message);
      }
    });
  }, () => {
    if (ready || closed) return;
    ready = true;
    settled.then(() => {
      if (closed) return;
      update({ status: "on", note: "" });
      publish();
    });
  });

  const watch = setInterval(() => {
    for (const p of game.players) if (p.id !== game.host && !p.away && Date.now() - (heard.get(p.id) ?? 0) > silence) apply(game.host, { type: "away", id: p.id, away: true });
  }, 3000);
  const herald = setInterval(announce, announceEvery);
  const slow = setTimeout(() => { if (!ready) update({ note: blocked }); }, 13000);

  function close() {
    closed = true;
    clearInterval(watch);
    clearInterval(herald);
    clearTimeout(timer);
    clearTimeout(slow);
    net.close();
  }

  update({ code, hosting: true, status: "opening" });
  return {
    act(action) {
      update({ note: command(game.host, action) });
    },
    leave() {
      for (const from of seats.values()) send(from, { t: "end", note: "The host ended the game." });
      net.send(board, { closed: code });
      clearInterval(herald);
      closed = true;
      save(null);
      setTimeout(close, 800); // leaves time for the goodbye to go out
    },
    close,
  };
}

export function join(code: string, me: Me, update: Update, saved?: Extract<Saved, { kind: "guest" }>): Room {
  const base = room(code), secret = saved?.token ?? token(), from = token();
  let mine: Identity | null = null, key: CryptoKey | null = null, relay = -1, seen = false, closed = false, heard = 0, online = 0, ticks = 0;
  const began = Date.now(), incoming = line(), outgoing = line(), owning = owner(me.name).catch(() => null);

  const say = (message: ToHost) => outgoing(async () => { if (key && relay >= 0) net.send(`${base}/host`, { from, letter: await lock(key, message) }, relay); });
  const knock = () => { if (mine) net.send(`${base}/host`, { from, open: mine.open }); };

  function end(note: string) {
    save(null);
    close();
    update({ status: "ended", note });
  }

  const net = wire(`${base}/to/${from}`, ({ open, letter, again }, via) => {
    if (closed) return;
    incoming(async () => {
      if (again) {
        relay = -1;
        knock();
      } else if (typeof open === "string") {
        if (relay >= 0 || !mine) return; // another relay answered first
        key = await agree(mine, open);
        relay = via;
        heard = Date.now();
        const own = await owning;
        say({ t: "hello", token: secret, me: own ? { ...me, name: own.name } : me, proof: own ? await own.sign(claim(code, mine.open, open)) : undefined });
      } else if (letter && key) {
        const message = await unlock<ToPlayer>(key, letter);
        if (closed) return;
        heard = Date.now();
        if (message.t === "view") {
          if (!seen) save({ kind: "guest", code, token: secret, me });
          seen = true;
          const left = message.view.left;
          update({ status: "on", view: message.view, until: left === null ? null : Date.now() + left, tick: ++ticks });
        } else if (message.t === "no") update({ note: message.note });
        else end(message.note);
      }
    });
  }, () => { online ||= Date.now(); knock(); });

  identity().then((made) => { mine = made; knock(); });

  let beat = 0;
  const watch = setInterval(() => {
    const now = Date.now();
    if (relay >= 0 && now - heard > silence) {
      relay = -1;
      if (seen) update({ status: "lost" });
    }
    if (relay < 0) knock();
    else if (++beat % (pingEvery / 2000) === 0) say({ t: "ping" });
    if (seen || saved) return;
    if (online && now - online > 12000) end("There’s no game with that code. Check it with the host.");
    else if (!online && now - began > 15000) end(blocked);
  }, 2000);

  function close() {
    closed = true;
    clearInterval(watch);
    net.close();
  }

  update({ code, hosting: false, status: "opening" });
  return {
    act: (action) => { update({ note: "" }); say({ t: "act", action }); },
    leave() {
      say({ t: "bye" });
      closed = true;
      clearInterval(watch);
      save(null);
      setTimeout(close, 800);
    },
    close,
  };
}
