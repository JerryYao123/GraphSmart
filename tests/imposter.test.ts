import { test } from "node:test";
import assert from "node:assert/strict";
import { act, colours, listing, looks, makeFace, mostImposters, newGame, readFace, readListing, view, type Game } from "../packages/shared/src/imposter.ts";
import { agree, identity, lock, unlock } from "../packages/shared/src/secure.ts";
import { categories, secrets } from "../packages/shared/src/imposter-words.ts";

const table = (n: number, settings = {}): Game => {
  let g = newGame("p0", "Host", 0);
  for (let i = 1; i < n; i++) g = act(g, `p${i}`, { type: "join", name: `P${i}`, look: 0 });
  return act(g, "p0", { type: "settings", settings });
};
const begin = (n: number, settings = {}) => {
  let g = act(table(n, settings), "p0", { type: "start" }, 0);
  for (let i = 0; i < n; i++) g = act(g, `p${i}`, { type: "ready" }, 0);
  return g;
};
const talk = (g: Game) => { for (let i = 0; g.phase === "clue"; i++) g = act(g, g.queue[0], { type: "clue", text: `qq${g.round}x${i}` }, 0); return g; };
const good = (g: Game) => g.players.filter((p) => p.playing && !p.out && !g.imposters.includes(p.id)).map((p) => p.id);
const voteOut = (g: Game, id: string) => { for (const p of g.players.filter((q) => q.playing && !q.out)) g = act(g, p.id, { type: "vote", for: p.id === id ? good(g).find((x) => x !== id) ?? g.imposters[0] : id }); return g; };

test("the word list is sound", () => {
  assert.equal(new Set(secrets.map((s) => s.word)).size, secrets.length);
  assert.ok(secrets.length > 150 && categories.length === 6);
  for (const s of secrets) assert.ok(s.word && s.hint && !s.hint.toLowerCase().includes(s.word.toLowerCase()), s.word);
});

test("no device is sent what its player shouldn't know", () => {
  for (let i = 0; i < 200; i++) {
    let g = begin(6, { imposters: 2 });
    const { word, category } = g.secret!;
    const check = () => {
      for (const p of g.players) {
        const sent = JSON.stringify(view(g, p.id)), bad = g.imposters.includes(p.id);
        assert.equal(sent.includes(`"${word}"`), !bad);
        assert.ok(!sent.includes(`"${category}"`) && view(g, p.id).imposters === null);
        if (!bad) assert.equal(view(g, p.id).hint, null);
      }
      assert.ok(!JSON.stringify(view(g, "stranger")).includes(`"${word}"`));
    };
    check();
    g = talk(g);
    g = act(g, "p0", { type: "vote", for: "p1" });
    assert.ok(!JSON.stringify(view(g, "p2")).includes('"votes"'));
    check();
  }
});

test("a full game: rounds, a vote, and the group winning", () => {
  let g = begin(5, { rounds: 3 });
  assert.equal(g.phase, "clue");
  const openers = new Set<string>();
  while (g.phase === "clue") { if (g.queue.length === 5) openers.add(g.queue[0]); g = act(g, g.queue[0], { type: "clue", text: `zz${g.clues.length}` }); }
  assert.deepEqual([g.phase, g.clues.length, openers.size], ["vote", 15, 3]);
  g = voteOut(g, g.imposters[0]);
  assert.deepEqual([g.phase, g.verdict!.caught], ["result", true]);
  g = act(g, "p0", { type: "next" });
  assert.deepEqual([g.phase, g.winner], ["over", "group"]);
  assert.equal(g.players.reduce((n, p) => n + p.points, 0), 4);
  assert.equal(view(g, g.imposters[0]).word, g.secret!.word);
});

test("imposters win by lasting until they are half", () => {
  let g = talk(begin(4));
  g = act(voteOut(g, good(g)[0]), "p0", { type: "next" });
  assert.equal(g.phase, "clue");
  assert.equal(g.queue.length, 3);
  g = talk(g);
  g = act(voteOut(g, good(g)[0]), "p0", { type: "next" });
  assert.deepEqual([g.phase, g.winner], ["over", "imposters"]);
});

test("a tie sends nobody out", () => {
  let g = talk(begin(4));
  for (const [by, id] of [["p0", "p1"], ["p1", "p0"], ["p2", "p1"], ["p3", "p0"]]) g = act(g, by, { type: "vote", for: id });
  assert.equal(g.verdict!.out, null);
  assert.equal(act(g, "p0", { type: "next" }).queue.length, 4);
});

test("clues are checked without tipping off an imposter", () => {
  let g = begin(4);
  const word = g.secret!.word;
  while (g.imposters.includes(g.queue[0])) g = act(g, g.queue[0], { type: "clue", text: "vague" });
  assert.throws(() => act(g, g.queue[0], { type: "clue", text: `the ${word.toUpperCase()}!` }), /secret word/);
  assert.throws(() => act(g, g.queue[1], { type: "clue", text: "hm" }), /turn/);
  assert.throws(() => act(g, g.queue[0], { type: "clue", text: " . " }), /Type a clue/);
  g = act(g, g.queue[0], { type: "clue", text: "Same" });
  assert.throws(() => act(g, g.queue[0], { type: "clue", text: "same!" }), /already/);
  const pi = { ...begin(3), imposters: ["p1"], queue: ["p0"], secret: { category: "Math & science", word: "Pi", hint: "Endless" } };
  assert.doesNotThrow(() => act(pi, "p0", { type: "clue", text: "spinning" }));
  assert.throws(() => act(pi, "p0", { type: "clue", text: "like pi" }), /secret word/);
  let h = begin(3);
  while (!h.imposters.includes(h.queue[0])) h = act(h, h.queue[0], { type: "clue", text: `a${h.clues.length}` });
  assert.doesNotThrow(() => act(h, h.queue[0], { type: "clue", text: h.secret!.word }));
});

test("people leaving never leave the game stuck", () => {
  let g = begin(5);
  const speaker = g.queue[0] === "p0" ? g.queue[1] : g.queue[0];
  if (g.queue[0] === "p0") g = act(g, "p0", { type: "clue", text: "first" });
  g = act(g, "p0", { type: "remove", id: speaker });
  assert.ok(g.phase === "over" || g.queue[0] !== speaker);
  let v = talk(begin(5));
  const quiet = v.players.find((p) => p.id !== "p0" && !v.imposters.includes(p.id))!.id;
  for (const p of v.players) if (p.id !== quiet) v = act(v, p.id, { type: "vote", for: p.id === "p0" ? quiet : "p0" });
  assert.equal(v.phase, "vote");
  assert.equal(act(v, "p0", { type: "away", id: quiet, away: true }).phase, "result");
  let only = begin(4);
  while (only.imposters[0] === "p0") only = begin(4);
  assert.equal(act(only, "p0", { type: "remove", id: only.imposters[0] }).winner, "group");
});

test("joining, limits and who is in charge", () => {
  let g = table(12);
  assert.equal(new Set(g.players.map((p) => p.look % colours)).size, 12);
  assert.throws(() => act(g, "late", { type: "join", name: "x", look: 0 }), /full/);
  assert.throws(() => act(g, "p1", { type: "start" }), /Only the host/);
  assert.throws(() => act(table(2), "p0", { type: "start" }), /at least 3/);
  assert.equal(act(table(4, { imposters: 5 }), "p0", { type: "start" }).imposters.length, 1);
  assert.deepEqual([3, 5, 7, 12].map(mostImposters), [1, 2, 3, 5]);
  const late = act(begin(3), "new", { type: "join", name: "P1", look: 3 });
  assert.deepEqual([view(late, "new").role, view(late, "new").word, late.players[3].name], [null, null, "P1 2"]);
});

test("only the two devices in a conversation can read it", async () => {
  const [host, guest, other] = await Promise.all([identity(), identity(), identity()]);
  const letter = await lock(await agree(host, guest.open), { word: "Pizza" });
  assert.ok(!JSON.stringify(letter).includes("Pizza"));
  assert.deepEqual(await unlock(await agree(guest, host.open), letter), { word: "Pizza" });
  await assert.rejects(async () => unlock(await agree(other, host.open), letter));
});

test("the public list shows a lobby without its secrets, and distrusts what it reads", () => {
  const g = begin(4), shown = listing(g, "BCDF")!;
  assert.deepEqual(shown, { code: "BCDF", name: "Host", look: 0, players: 4, playing: true });
  assert.deepEqual(readListing(shown), shown);
  assert.equal(listing(table(3, { listed: false }), "BCDF"), null);
  for (const bad of [null, "x", {}, { ...shown, code: "bcdf" }, { ...shown, code: "BCDFG" }, { ...shown, players: "4" }, { ...shown, players: 0 }]) assert.equal(readListing(bad), null);
  const rude = readListing({ ...shown, name: "a".repeat(99) + "\n", look: 1e9, players: 999 })!;
  assert.deepEqual([rude.name.length, rude.look, rude.players], [14, looks - 1, 12]);
});

test("a face survives being packed into a number, and nobody gets a twin", () => {
  for (const look of [0, 13, 4711, looks - 1]) assert.equal(makeFace(readFace(look)), look);
  assert.deepEqual(readFace(looks - 1), { colour: 11, eyes: 7, mouth: 7, hair: 7, hat: 7, extra: 5 });
  let g = act(table(3), "p1", { type: "look", look: 5000 });
  assert.equal(g.players[1].look, 5000);
  g = act(g, "p2", { type: "look", look: 5000 });
  assert.notEqual(g.players[2].look, 5000);
  assert.deepEqual({ ...readFace(g.players[2].look), colour: 0 }, { ...readFace(5000), colour: 0 });
  assert.equal(act(g, "p1", { type: "look", look: -4 }).players[1].look, 1);
  assert.throws(() => act(begin(3), "p1", { type: "look", look: 9 }), /between games/);
});

test("chat keeps the secret, and keeps people who are out away from those still in", () => {
  let g = begin(5);
  const say = (by: string, text: string, now = 0) => { g = act(g, by, { type: "chat", text }, now); };
  const reads = (id: string) => view(g, id).chat.map((m) => m.text);
  const honest = good(g), bad = g.imposters[0], word = g.secret!.word;
  say(honest[0], "  hello\n there ");
  assert.deepEqual(reads(bad), ["hello there"]);
  assert.throws(() => say(honest[1], `it is ${word}`), /secret word/);
  assert.doesNotThrow(() => say(bad, word));
  assert.throws(() => say(honest[0], " \n "), /Type a message/);

  g = act(voteOut(talk(g), honest[0]), "p0", { type: "next" });
  g = act(g, "late", { type: "join", name: "Late", look: 0 });
  say(honest[0], "from beyond");
  assert.ok(!reads(bad).includes("from beyond") && !reads(honest[1]).includes("from beyond"));
  assert.ok(reads(honest[0]).includes("from beyond") && reads("late").includes("from beyond"));
  g = act(voteOut(talk(g), bad), "p0", { type: "next" });
  assert.ok(g.phase === "over" && reads(bad).includes("from beyond"));

  for (let i = 0; i < 5; i++) say("p1", `m${i}`, 1e6);
  assert.throws(() => say("p1", "too much", 1e6 + 10), /Slow down/);
  for (let i = 0; i < 60; i++) say("p1", `n${i}`, 2e6 + i * 9000);
  assert.equal(g.chat.length, 40);
  assert.equal(new Set(g.chat.map((m) => m.n)).size, 40);
  g = act(g, "p0", { type: "settings", settings: { chat: false } });
  assert.throws(() => say("p1", "hi", 9e9), /turned chat off/);
});
