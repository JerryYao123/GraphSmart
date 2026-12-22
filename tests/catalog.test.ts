import { test } from "node:test";
import assert from "node:assert/strict";
import { mathPresets } from "../packages/math-engine/src/catalog.ts";
import { physicsPresets, } from "../packages/physics-engine/src/catalog.ts";
import { relation, sliderNames, contour } from "../packages/math-engine/src/index.ts";
import { dragTrajectory, frictionForces } from "../packages/physics-engine/src/index.ts";

test("every preset builds at its default, lowest and highest settings", () => {
  for (const preset of [...mathPresets, ...physicsPresets]) {
    for (const pick of ["value", "min", "max"] as const) {
      const p = Object.fromEntries(preset.params.map((q) => [q.key, q[pick]]));
      const view = typeof preset.view === "function" ? preset.view(p) : preset.view;
      const duration = preset.duration?.(p) ?? 0;
      for (const t of [0, duration / 2, duration]) assert.ok(preset.build(p, t, view).shapes.length, `${preset.id} ${pick}`);
    }
  }
  const ids = [...mathPresets, ...physicsPresets].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("plotter input", () => {
  assert.equal(relation("y = x^2").kind, "function");
  assert.equal(relation("x^2 + y^2 = 25").kind, "implicit");
  assert.equal(relation("r = 2*sin(theta)").kind, "polar");
  assert.equal(relation("y > x").kind, "region");
  assert.deepEqual(sliderNames("y = a*sin(b*x) + e"), ["a", "b"]);
  assert.ok(contour((x, y) => x * x + y * y - 1, { xMin: -2, xMax: 2, yMin: -2, yMax: 2 }).length > 50);
});

test("drag and friction", () => {
  const vacuum = dragTrajectory(20, 45, 0).at(-1)![0], air = dragTrajectory(20, 45, 0.02).at(-1)![0];
  assert.ok(Math.abs(vacuum - 400 / 9.81) < 0.5);
  assert.ok(air < vacuum);
  assert.equal(frictionForces(5, 0, 10, 0.5, 0.3).acceleration, 0);
  assert.ok(Math.abs(frictionForces(5, 0, 40, 0.5, 0.3).acceleration - (40 - 0.3 * 5 * 9.81) / 5) < 1e-9);
});
