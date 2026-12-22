import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEquation, niceStep } from "../packages/math-engine/src/index.ts";
import { projectile } from "../packages/physics-engine/src/index.ts";
import { parseNumbers, summarize, linearRegression } from "../packages/data-engine/src/index.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("equations", () => {
  near(parseEquation("y = x^2 + 1")(3), 10);
  near(parseEquation("sin(pi / 2)")(0), 1);
  assert.throws(() => parseEquation("y = foo + x"));
  assert.throws(() => parseEquation(""));
  assert.equal(niceStep(20), 2);
});

test("projectile", () => {
  const p = projectile({ speed: 10, angle: 45, height: 0, gravity: 10 });
  near(p.range, 10);
  near(p.maxHeight, 2.5);
  near(p.position(p.flightTime).y, 0);
  assert.throws(() => projectile({ speed: 10, angle: 45, height: 0, gravity: 0 }));
});

test("statistics", () => {
  const s = summarize(parseNumbers("1, 2 3\n4"));
  near(s.mean, 2.5);
  near(s.median, 2.5);
  near(s.stdDev, Math.sqrt(5 / 3));
  const r = linearRegression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
  near(r.slope, 2);
  near(r.intercept, 1);
  near(r.r2, 1);
  assert.throws(() => parseNumbers("1, a"));
});
