import { test } from "node:test";
import assert from "node:assert/strict";
import { angleLabel, checkTrigAnswer, exactTrig, trigFns, trigQuestion, trigReason, unitCircleAngles } from "../packages/math-engine/src/trig.ts";

test("exact values", () => {
  assert.equal(exactTrig("cot", 240).text, "√3/3");
  assert.equal(exactTrig("sec", 150).text, "−2√3/3");
  assert.equal(exactTrig("sin", 330).text, "−1/2");
  assert.equal(exactTrig("cos", 180).text, "−1");
  assert.equal(exactTrig("tan", 180).text, "0");
  assert.equal(exactTrig("csc", 225).text, "−√2");
  assert.equal(exactTrig("tan", 90).text, "undefined");
  assert.equal(exactTrig("csc", 180).value, null);
  assert.equal(exactTrig("cos", -300).text, "1/2");
  // Each exact value agrees with the decimal one, at every angle
  for (const degrees of unitCircleAngles) for (const fn of trigFns) {
    const { value } = exactTrig(fn, degrees), a = (degrees * Math.PI) / 180;
    const real = { sin: Math.sin(a), cos: Math.cos(a), tan: Math.tan(a), csc: 1 / Math.sin(a), sec: 1 / Math.cos(a), cot: 1 / Math.tan(a) }[fn];
    if (value === null) assert.ok(Math.abs(real) > 1e9, `${fn} ${degrees}`);
    else assert.ok(Math.abs(value - real) < 1e-9, `${fn} ${degrees}`);
  }
});

test("angle labels", () => {
  assert.equal(angleLabel(240, "rad"), "4π/3");
  assert.equal(angleLabel(-30, "rad"), "−π/6");
  assert.equal(angleLabel(180, "rad"), "π");
  assert.equal(angleLabel(360, "rad"), "2π");
  assert.equal(angleLabel(0, "rad"), "0");
  assert.equal(angleLabel(-45, "deg"), "−45°");
});

test("checking answers", () => {
  const cot = exactTrig("cot", 240), sec = exactTrig("sec", 150);
  for (const ok of ["sqrt3/3", "√3 / 3", "sqrt(3)/3", "(√3)/3", "ROOT3/3"]) assert.equal(checkTrigAnswer(ok, cot), "correct", ok);
  assert.equal(checkTrigAnswer("1/sqrt3", cot), "unsimplified");
  assert.equal(checkTrigAnswer("1/√3", cot), "unsimplified");
  assert.equal(checkTrigAnswer("-sqrt3/3", cot), "wrong");
  assert.equal(checkTrigAnswer("3", cot), "wrong");
  assert.equal(checkTrigAnswer("banana", cot), "wrong");
  assert.equal(checkTrigAnswer("−2√3/3", sec), "correct");
  assert.equal(checkTrigAnswer("-2sqrt(3)/3", sec), "correct");
  assert.equal(checkTrigAnswer("2sqrt3/3", sec), "wrong");
  assert.equal(checkTrigAnswer("-2/sqrt3", sec), "unsimplified");
  assert.equal(checkTrigAnswer("0.5", exactTrig("sin", 30)), "correct");
  assert.equal(checkTrigAnswer("-1/2", exactTrig("sin", 210)), "correct");
  assert.equal(checkTrigAnswer("DNE", exactTrig("tan", 90)), "correct");
  assert.equal(checkTrigAnswer("undefined", exactTrig("tan", 270)), "correct");
  assert.equal(checkTrigAnswer("0", exactTrig("tan", 90)), "wrong");
  assert.equal(checkTrigAnswer("undefined", exactTrig("tan", 180)), "wrong");
});

test("questions", () => {
  let previous = trigQuestion({ fns: trigFns, unit: "both", wide: true });
  for (let i = 0; i < 500; i++) {
    const q = trigQuestion({ fns: trigFns, unit: "both", wide: true }, previous);
    assert.ok(q.fn !== previous.fn || q.degrees !== previous.degrees);
    assert.deepEqual(q.answer, exactTrig(q.fn, q.degrees));
    assert.ok(trigReason(q).length > 20);
    previous = q;
  }
  const easy = trigQuestion({ fns: ["sin"], unit: "deg", wide: false });
  assert.ok(easy.fn === "sin" && easy.unit === "deg" && easy.degrees >= 0 && easy.degrees < 360);
});

test("finding trig questions in a sentence", async () => {
  const { trigFacts } = await import("../packages/math-engine/src/trig.ts");
  assert.deepEqual(trigFacts("Why is cot(4pi/3) what it is?"), ["cot(4π/3) = √3/3"]);
  assert.deepEqual(trigFacts("what's sin 30° and COS(π)"), ["sin(30°) = 1/2", "cos(π) = −1"]);
  assert.deepEqual(trigFacts("tan(-π/2) and sec(150 degrees)"), ["tan(−π/2) = undefined", "sec(150°) = −2√3/3"]);
  assert.deepEqual(trigFacts("sin(2π) + sin(0)"), ["sin(2π) = 0", "sin(0) = 0"]);
  // Not unit-circle angles, or not angles at all
  for (const text of ["sin(x)", "sin(30)", "cos(π/5)", "arcsin(1/2)", "the cosine of pi", "cos 2x", "sin(π/12)"]) assert.deepEqual(trigFacts(text), [], text);
});
