import { test } from "node:test";
import assert from "node:assert/strict";
import { act, colours, listing, looks, makeFace, mostImposters, newGame, readFace, readListing, view, type Game } from "../packages/shared/src/imposter.ts";
import { owner, signedByOwner } from "../packages/shared/src/owner.ts";
import { agree, identity, lock, unlock } from "../packages/shared/src/secure.ts";
import { categories, hardSecrets, secrets } from "../packages/shared/src/imposter-words.ts";
import { confessions, isNWord, isRude, isSpam } from "../packages/shared/src/manners.ts";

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
  const all = [...secrets, ...hardSecrets];
  assert.equal(new Set(all.map((s) => s.word)).size, all.length);
  for (const c of categories) assert.ok(hardSecrets.filter((s) => s.category === c).length >= 12);
  for (const s of all) assert.ok(!isRude(`${s.word} ${s.hint}`), s.word);
  assert.ok(secrets.length > 150 && categories.length === 6);
  for (const s of all) assert.ok(s.word && s.hint && !s.hint.toLowerCase().includes(s.word.toLowerCase()), s.word);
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

test("rude words are caught, even disguised, and innocent ones aren't", () => {
  for (const bad of ["fuck", "F U C K", "f.u.c.k", "fuuuck", "sh1t", "what the fu ck", "b!tch", "you a$$hole", "you dumbass!", "d.u.m.b.a.s.s"]) assert.ok(isRude(bad), bad);
  for (const ok of ["don't overanalyze it", "analysis", "assorted classes", "cockpit", "cumin", "homo sapiens", "flame retardant", "grape", "Scunthorpe", "gg Toni gg all", "I a m here", "a b c", "x = 5", "that is as sus as it gets", "peacock", "document", "skyscraper", "👀", "it's 1 or 2"]) assert.ok(!isRude(ok), ok);
  for (const c of confessions) assert.ok(!isRude(c) && c.length <= 140, c);

  let g = act(begin(4), "p1", { type: "chat", text: "oh sh1t" }, 0, () => 0);
  assert.deepEqual([g.chat[0].text, g.chat[0].swapped], ["I am very disappointed in my actions.", true]);
  assert.throws(() => act(g, g.queue[0], { type: "clue", text: "fuck" }), /Keep it clean/);
  g = act(table(3), "rude", { type: "join", name: "Sh1t", look: 7 });
  assert.equal(g.players[3].name, "Player");
});

test("in Steal the word, an imposter who types it wins, and only then", () => {
  const say = (g: Game, by: string, text: string) => act(g, by, { type: "chat", text }, 0);
  const guess = (g: Game) => say(g, g.imposters[0], `is it ${g.secret!.word.toLowerCase()}?`);
  for (let i = 0; i < 40; i++) {
    const g = begin(5, { mode: "steal", chat: undefined }), bad = g.imposters[0];
    assert.ok(hardSecrets.includes(hardSecrets.find((s) => s.word === g.secret!.word)!));
    assert.equal(say(g, bad, "is it bananas").phase, "clue");
    assert.equal(say(g, bad, `one two three four five six ${g.secret!.word}`).phase, "clue");
    assert.throws(() => say(g, good(g)[0], g.secret!.word), /secret word/);
    const won = guess(g);
    assert.deepEqual([won.phase, won.winner, won.thief, won.deadline], ["over", "imposters", bad, null]);
    assert.equal(won.players.find((p) => p.id === bad)!.points, 2);
    assert.equal(act(won, "p0", { type: "start" }).thief, null);
  }
  assert.equal(guess(begin(5)).phase, "clue");
  let two = talk(begin(6, { mode: "steal", imposters: 2 }));
  const caught = two.imposters[0];
  two = act(voteOut(two, caught), "p0", { type: "next" });
  assert.equal(guess(two).phase, "clue");
  assert.throws(() => act(table(3, { mode: "steal" }), "p0", { type: "settings", settings: { chat: false } }), /needs the chat/);
  assert.equal(act(table(3, { chat: false }), "p0", { type: "settings", settings: { mode: "steal" } }).settings.chat, true);
});

test("hinting at the n-word mutes someone for the whole game", () => {
  for (const bad of ["ngr", "n g r", "N.G.R", "n-g", "ng", "gr", "n r", "n*gga", "ngga", "hey ngr lol", "n 1 g", "n9r", "n199a", "ñ g r", "ɴɢʀ", "ｎｇｒ", "🅽🅶🆁", "nгr"]) assert.ok(isNWord(bad), bad);
  for (const ok of ["going great", "morning", "green orange", "rn", "gn everyone", "bad rng", "grrr", "Niger", "Nigeria", "gg", "nothing wrong", "engineering", "gg Toni gg all", "sniggering", "in general", "ring", "a n d", "I'm not wrong", "x = 9", "n9", "n19", "no", "👀"]) assert.ok(!isNWord(ok), ok);
  for (const s of [...secrets, ...hardSecrets]) assert.ok(!isNWord(s.word) && !isNWord(s.hint), s.word);
  for (const c of confessions) assert.ok(!isNWord(c), c);

  const say = (g: Game, by: string, text: string) => act(g, by, { type: "chat", text }, 0);
  let g = say(begin(4), "p1", "n g r");
  assert.deepEqual([g.chat[0].text, view(g, "p2").silenced], ["I am muted for the whole game, and I deserve it.", ["p1"]]);
  assert.throws(() => say(g, "p1", "sorry"), /muted/);
  assert.doesNotThrow(() => say(g, "p2", "wow"));
  assert.throws(() => act(g, "p1", { type: "unmute", id: "p1" }), /Only the host/);
  assert.doesNotThrow(() => say(act(g, "p0", { type: "unmute", id: "p1" }), "p1", "sorry"));

  g = say(say(table(4), "p1", "n"), "p1", "g");
  assert.deepEqual(view(g, "p1").silenced, ["p1"]);
  g = act(g, "p0", { type: "start" });
  assert.throws(() => say(g, "p1", "hi"), /muted/);
  assert.doesNotThrow(() => say(act(g, "p0", { type: "lobby" }), "p1", "hi"));

  g = begin(4);
  const turn = g.queue[0];
  g = act(g, turn, { type: "clue", text: "ngr" });
  assert.deepEqual([g.queue[0], g.clues.length, view(g, turn).silenced], [turn, 0, [turn]]);
  g = act(table(2), "x", { type: "join", name: "NGR", look: 0 });
  g = act(g, "y", { type: "join", name: "Ng", look: 0 });
  assert.deepEqual(g.players.slice(2).map((p) => p.name), ["Player", "Ng"]);
});

test("repeating a word more than twice is a one minute time-out", () => {
  for (const bad of [["hi hi hi"], ["hi", "hi", "hi"], ["Hey", "heyyy", "h3y"], ["hey", "yeh", "HEY!!"], ["hi-hi-hi"], ["spamspamspam"], ["what do you all think", "no", "no", "no"], ["😂", "😂", "😂😂"], ["spam spam x spam"]]) assert.ok(isSpam(bad), bad.join("/"));
  for (const ok of [["hi hi"], ["hi", "hi"], ["the cat and the dog and the bird"], ["is it osmosis", "is it entropy", "is it a quarry"], ["hahahaha"], ["😂😂😂😂"], ["hey leo", "hey sam", "hey maya"], ["1 2 3"], ["banana"], ["mississippi"]]) assert.ok(!isSpam(ok), ok.join("/"));

  const say = (g: Game, text: string, now: number) => act(g, "p1", { type: "chat", text }, now);
  let g = say(say(say(begin(4), "sus", 0), "SUS", 1000), "suuus", 2000);
  assert.deepEqual([g.chat.length, g.chat[2].text, view(g, "p1", 2000).timeout, view(g, "p2", 2000).timeout], [3, "I am in time-out for spamming.", 60000, 0]);
  assert.throws(() => say(g, "sorry", 30000), /32 more seconds/);
  g = say(g, "sus", 62001);
  assert.equal(g.chat.at(-1)!.text, "sus");
  g = say(say(say(begin(4), "yes", 0), "yes", 50000), "yes", 100000);
  assert.equal(g.chat.at(-1)!.text, "yes");
});

test("an admin outranks the host, who keeps the game moving", () => {
  let g = act(table(5), "p0", { type: "crown", id: "p1" });
  assert.throws(() => act(g, "p2", { type: "crown", id: "p2" }), /Only the host/);
  assert.deepEqual(["p0", "p1", "p2"].map((id) => [view(g, id).boss, view(g, id).runs, view(g, id).leader]), [[false, true, "P1"], [true, true, null], [false, false, null]]);
  g = act(g, "p1", { type: "settings", settings: { rounds: 1 } });
  assert.throws(() => act(g, "p0", { type: "settings", settings: { rounds: 4 } }), /P1 is in charge/);
  assert.throws(() => act(g, "p0", { type: "remove", id: "p1" }), /P1 is in charge/);
  g = act(g, "p0", { type: "start" });
  g = act(g, "p0", { type: "skip" });
  g = act(g, "p1", { type: "skip" });
  assert.equal(g.clues.length, 1);
  g = act(g, "p1", { type: "mute", id: "p0" });
  assert.throws(() => act(g, "p0", { type: "chat", text: "hi" }), /muted/);
  assert.throws(() => act(g, "p0", { type: "unmute", id: "p0" }), /in charge/);
  assert.equal(act(g, "p1", { type: "remove", id: "p2" }).players.find((p) => p.id === "p2")!.gone, true);
  assert.equal(act(g, "p1", { type: "remove", id: "p0" }).players[0].gone, false);
  assert.equal(act(g, "p1", { type: "lobby" }).phase, "lobby");
  // With the admin gone or away, the host is back in charge
  assert.equal(view(act(g, "p1", { type: "leave" }), "p0").boss, true);
  assert.equal(view(act(g, "p0", { type: "away", id: "p1", away: true }), "p0").boss, true);
  assert.ok(!JSON.stringify(view(g, "p1")).includes('"imposters":['));
});

test("ordinary names and made-up proofs don't unlock anything", async () => {
  for (const name of ["Maya", "Rice", "Host Name"]) assert.equal(await owner(name), null);
  assert.equal(await signedByOwner("x", "bm9wZQ=="), false);
  assert.equal(await signedByOwner("x", "%"), false);
});

test("an admin knows the word as the imposter, and is never voted out", () => {
  for (let i = 0; i < 300; i++) {
    let g = talk(act(begin(3 + (i % 6), { imposters: 1 + (i % 2) }), "p0", { type: "crown", id: "p1" }));
    assert.equal(view(g, "p1").word, g.secret!.word);
    for (const id of g.imposters) if (id !== "p1") assert.equal(view(g, id).word, null);
    const ids = g.players.map((p) => p.id), before: Record<string, string> = {};
    for (const id of ids) {
      const picks = ids.filter((x) => x !== id);
      before[id] = id !== "p1" && Math.random() < 0.8 ? "p1" : picks[Math.floor(Math.random() * picks.length)];
      g = act(g, id, { type: "vote", for: before[id] });
    }
    const { votes, out } = g.verdict!, total = (v: Record<string, string>, id: string) => Object.values(v).filter((x) => x === id).length;
    assert.ok(g.phase === "result" && out !== "p1" && !g.players.find((p) => p.id === "p1")!.out);
    for (const [by, id] of Object.entries(votes)) assert.notEqual(by, id);
    const threatened = ids.every((id) => id === "p1" || total(before, id) < total(before, "p1"));
    if (threatened) assert.ok(ids.some((id) => id !== "p1" && total(votes, id) >= total(votes, "p1") && total(votes, id) - total(votes, "p1") <= 2));
    else assert.deepEqual(votes, before);
  }
});
