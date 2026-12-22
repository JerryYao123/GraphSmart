import { test } from "node:test";
import assert from "node:assert/strict";
import { average, backtest, change, dailyPrices, extend, holdings, indexGain, newAccount, risk, trade, worth, type Bar } from "../packages/shared/src/stocks.ts";
import { seal, unseal } from "../packages/shared/src/vault.ts";

const bars = (closes: number[]): Bar[] => closes.map((close, i) => ({ date: new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), close }));
const near = (a: number | null, b: number, by = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < by, `${a} is not ${b}`);
const answer = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

test("only the right code opens the vault", async () => {
  const sealed = await seal({ notes: "hello" }, "correct horse battery");
  assert.ok(!JSON.stringify(sealed).includes("hello"));
  assert.deepEqual(await unseal(sealed, " correct horse battery "), { notes: "hello" });
  assert.equal(await unseal(sealed, "correct horse batterz"), null);
});

test("prices are read oldest first, and problems are named", async () => {
  const one = (currency = "USD") => ({ meta: { currency }, values: [{ datetime: "2026-12-22", close: "11" }, { datetime: "2026-12-21", close: "10" }] });
  assert.deepEqual((await dailyPrices(["A"], "k", 2, answer(one()))).bars.A, [{ date: "2026-12-21", close: 10 }, { date: "2026-12-22", close: 11 }]);
  const both = await dailyPrices(["A", "B", "C"], "k", 2, answer({ A: one(), B: { code: 404, status: "error" }, C: one("EUR") }));
  assert.deepEqual([Object.keys(both.bars), Object.keys(both.missing)], [["A"], ["B", "C"]]);
  assert.ok((await dailyPrices(["B"], "k", 2, answer({ code: 404, message: "x" }, 404))).missing.B);
  await assert.rejects(dailyPrices(["A"], "k", 2, answer({ code: 401, message: "x" }, 401)), /didn’t accept/);
  await assert.rejects(dailyPrices(["A"], "k", 2, answer({ code: 429, message: "out of credits for the current minute" })), /one minute/);
  await assert.rejects(dailyPrices(["A"], "k", 2, answer({ code: 429, message: "out of credits for the day" })), /today/);
});

test("changes, averages and joining histories", () => {
  const b = bars([10, 20, 30, 60]);
  near(change(b, 1), 1);
  assert.equal(change(b, 4), null);
  assert.deepEqual(average(b, 2), [null, 15, 25, 45]);
  assert.deepEqual(extend(b, [{ ...b[3], close: 61 }]).map((x) => x.close), [10, 20, 30, 61]);
});

test("risk finds the worst fall", () => {
  const closes = Array.from({ length: 300 }, (_, i) => (i < 100 ? 100 + i : i < 150 ? 199 - 2 * (i - 99) : 97 + (i - 149)));
  const r = risk(bars(closes))!;
  near(r.fall, 98 / 199 - 1);
  assert.ok(r.badMonth < 0 && r.losing > 0 && r.losing < 1 && r.day > 0);
  assert.equal(risk(bars([1, 2, 3])), null);
});

test("the strategy tester never sees tomorrow", () => {
  const up = backtest(bars(Array.from({ length: 400 }, (_, i) => 100 + i)), 50, 0)!;
  near(up.rule.at(-1)!, up.hold.at(-1)!);
  assert.equal(up.trades, 1);
  // A crash on the last day must hit a rule that owned the stock the day before
  const crash = backtest(bars([...Array.from({ length: 399 }, (_, i) => 100 + i), 50]), 50, 0)!;
  near(crash.rule.at(-1)!, 50 / 300);
  assert.equal(backtest(bars([1, 2]), 1), null);
});

test("practice trades add up", () => {
  let a = trade(newAccount(), "A", 1000, 10, 500);
  a = trade(a, "A", 1000, 20, 600);
  near(a.cash, 8000);
  assert.equal(a.market, 500);
  near(indexGain(a, bars([400, 550])), 0.1);
  const early = trade(newAccount(), "A", 100, 10, undefined, "2020-01-02T15:00:00Z");
  near(indexGain(trade(early, "A", 100, 10, 999), bars([400, 500, 550])), 0.1);
  near(holdings(a).A.shares, 150);
  near(holdings(a).A.cost, 2000 / 150);
  near(worth(a, () => 20), 11000);
  assert.equal(worth(a, () => undefined), null);
  assert.throws(() => trade(a, "A", 9000, 20), /more than your practice cash/);
  assert.throws(() => trade(a, "A", -4000, 20), /don’t own that much/);
  assert.throws(() => trade(a, "A", 0, 20), /at least/);
  a = trade(a, "A", -3000, 20);
  assert.deepEqual(holdings(a), {});
  near(a.cash, 11000);
});
