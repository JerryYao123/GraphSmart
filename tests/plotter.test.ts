import { test } from "node:test";
import assert from "node:assert/strict";
import { constant, relation, sliderNames } from "../packages/math-engine/src/index.ts";
import { fromLatex, toLatex } from "../packages/math-engine/src/latex.ts";
import { features } from "../packages/math-engine/src/features.ts";
import { calculate, exactForm, writeNumber } from "../packages/math-engine/src/calculator.ts";

const near = (a: number, b: number, why = "") => assert.ok(Math.abs(a - b) < 1e-6, `${why} ${a} != ${b}`);
const view = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

test("written maths is calculated as it reads", () => {
  const at = (latex: string, x = 2) => { const r = relation(fromLatex(latex), { a: 3, b: 5, a_1: 7 }); assert.equal(r.kind, "function", latex); return r.kind === "function" ? r.fn(x) : NaN; };
  const cases: [string, number][] = [
    ["y=\\frac{x^2}{4}", 1], ["y=\\frac12x", 1], ["y=2x^{3}", 16], ["y=-x^2", -4], ["y=ax+b", 11], ["y=a_{1}x", 14], ["y=\\sin^{2}\\left(x\\right)", Math.sin(2) ** 2],
    ["y=\\sin^{-1}\\left(\\frac{x}{4}\\right)", Math.PI / 6], ["y=\\sin2x", Math.sin(4)], ["y=\\sin x\\cos x", Math.sin(2) * Math.cos(2)], ["y=3\\left(x+1\\right)\\left(x-1\\right)", 9],
    ["y=\\sqrt{x+2}", 2], ["y=\\sqrt[3]{x-10}", -2], ["y=\\left(x-10\\right)^{\\frac{1}{3}}", -2], ["y=\\left|x-5\\right|", 3], ["y=|x-5|x", 6], ["y=\\ln\\left(x\\right)", Math.log(2)], ["y=\\log\\left(50x\\right)", 2],
    ["y=\\log_{2}\\left(4x\\right)", 3], ["y=e^{-x}", Math.exp(-2)], ["y=2\\pi x", 4 * Math.PI], ["y=x\\cdot3.5", 7], ["y=\\operatorname{floor}\\left(x+0.7\\right)", 2], ["f\\left(x\\right)=x!", 2],
    ["y=\\frac{1}{x}\\cdot\\frac{x}{3}", 1 / 3], ["y=8\\div x\\times3", 12], ["y=x^{x^{2}}", 16], ["x^2", 4], ["y=\\max\\left(x,5\\right)", 5],
  ];
  for (const [latex, expected] of cases) near(at(latex), expected, latex);
  assert.equal(relation(fromLatex("x^2+y^2\\le25")).kind, "region");
  assert.equal(relation(fromLatex("r=6\\sin\\left(4\\theta\\right)")).kind, "polar");
  assert.deepEqual(sliderNames(fromLatex("y=a\\sin\\left(bx+c_{1}\\right)")), ["a", "b", "c_1"]);
  for (const bad of ["y=", "y=\\frac{x}{\\placeholder{}}", "y=\\left(x", "y=x+", "y=\\sin", "y=x)", "y=\\sqrt{}"]) assert.throws(() => relation(fromLatex(bad)), undefined, bad);
});

test("typed maths survives being written out and read back", () => {
  for (const text of ["y = a*sin(b*x)", "x^2 + y^2 = 25", "r = 6*sin(4*theta)", "y > x^2 - 4", "sin(x) + sin(y) = 0.5", "y = floor(x)", "y = 2*3^x", "y = (x+1)/(x-2)", "y = (1/2)^x", "y = 2/3*x", "y = abs(x)-sqrt(x+4)", "y = -(x-1)^2", "y = log(x)", "y = log10(x)", "y = asin(x/9)", "y = x*2*3", "y = e^(-x^2/2)", "y = 1/2*3/4*x"]) {
    const latex = toLatex(text);
    assert.ok(!/[*/]/.test(latex), latex);
    const a = relation(text, { a: 2, b: 3 }), b = relation(fromLatex(latex), { a: 2, b: 3 });
    assert.equal(a.kind, b.kind, latex);
    for (const x of [0.4, 1.3, 3.1]) {
      if (a.kind === "function" && b.kind === "function") near(a.fn(x), b.fn(x), latex);
      else if (a.kind === "polar" && b.kind === "polar") near(a.r(x), b.r(x), latex);
      else if ("edge" in a && "edge" in b) near(a.edge(x, 2), b.edge(x, 2), latex);
    }
  }
  assert.equal(toLatex("y = ???"), "y = ???");
});

test("points worth stopping at", () => {
  const find = (...list: string[]) => features(list.map((t) => relation(t)), view).map((p) => `${p.label} ${p.at.map((n) => Number(n.toFixed(4)))}`).sort();
  assert.deepEqual(find("y = x^2 - 4"), ["x-intercept -2,0", "x-intercept 2,0", "y-intercept, minimum 0,-4"]);
  assert.deepEqual(find("y = (x-1)^2 - 4"), ["Minimum 1,-4", "x-intercept -1,0", "x-intercept 3,0", "y-intercept 0,-3"]);
  assert.deepEqual(find("y = (x-1)^2"), ["x-intercept, minimum 1,0", "y-intercept 0,1"]);
  assert.ok(find("y = x", "y = 2 - x").includes("Intersection 1,1"));
  assert.ok(find("x^2 + y^2 = 25", "y = 3").includes("Intersection 4,3"));
  assert.deepEqual(find("x^2 + y^2 = 25"), ["x-intercept -5,0", "x-intercept 5,0", "y-intercept 0,-5", "y-intercept 0,5"]);
  assert.ok(find("y = tan(x)").every((s) => s.startsWith("x-intercept") || s.startsWith("y-intercept")), find("y = tan(x)").join());
  assert.deepEqual(find("y = 1/x"), []);
  assert.deepEqual(find("y = sin(100*x)").filter((s) => !s.startsWith("y")), []);
});

test("rows that are just numbers", () => {
  assert.equal(constant("3*a + 1", { a: 2 }), 7);
  assert.equal(constant("x + 1"), null);
  assert.equal(constant("y = 2"), null);
});

test("the calculator in degrees and radians", () => {
  const deg = (latex: string) => calculate(fromLatex(latex), { degrees: true }), rad = (latex: string) => calculate(fromLatex(latex));
  near(deg("\\sin\\left(30\\right)"), 0.5);
  near(rad("\\sin\\left(\\frac{\\pi}{6}\\right)"), 0.5);
  near(rad("\\sin\\left(30\\right)"), Math.sin(30));
  assert.equal(deg("\\sin\\left(180\\right)"), 0);
  assert.equal(rad("\\cos\\left(\\frac{\\pi}{2}\\right)"), 0);
  near(deg("\\tan^{-1}\\left(1\\right)"), 45);
  near(rad("\\tan^{-1}\\left(1\\right)"), Math.PI / 4);
  near(deg("\\sec\\left(60\\right)"), 2);
  assert.throws(() => deg("\\tan\\left(90\\right)"), /Undefined/);
  assert.throws(() => rad("\\tan\\left(\\frac{\\pi}{2}\\right)"), /Undefined/);
  assert.throws(() => rad("\\frac{1}{0}"), /Undefined/);
  assert.throws(() => rad("\\sqrt{-4}"), /real/);
  assert.throws(() => rad("x+1"), /x has no value/);
  assert.equal(rad("5!"), 120);
  assert.equal(rad("\\operatorname{nCr}\\left(5,2\\right)"), 10);
  near(rad("200\\cdot15\\%"), 30);
  near(rad("-2^{2}"), -4);
  assert.equal(calculate(fromLatex("\\operatorname{Ans}+1"), { ans: 9 }), 10);
});

test("exact answers", () => {
  const exact: [number, string | null][] = [[0.75, "\\frac{3}{4}"], [-1 / 3, "-\\frac{1}{3}"], [Math.sqrt(3) / 2, "\\frac{\\sqrt{3}}{2}"], [Math.SQRT1_2, "\\frac{\\sqrt{2}}{2}"], [Math.sqrt(12), "2\\sqrt{3}"], [-Math.sqrt(3) / 3, "-\\frac{\\sqrt{3}}{3}"],
    [Math.PI / 4, "\\frac{\\pi}{4}"], [2 * Math.PI, "2\\pi"], [5, null], [0, null], [Math.E, null], [Math.sin(1), null], [Math.log(2), null]];
  for (const [value, text] of exact) assert.equal(exactForm(value), text, String(value));
  assert.equal(writeNumber(0.1 + 0.2), "0.3");
  assert.equal(writeNumber(6.02e23), "6.02\\times 10^{23}");
});

test("every topic's formula can be typeset", async () => {
  const { formulas } = await import("../packages/shared/src/formulas.ts");
  const { mathPresets } = await import("../packages/math-engine/src/catalog.ts");
  const { physicsPresets } = await import("../packages/physics-engine/src/catalog.ts");
  const { default: katex } = await import("katex");
  const topics = [...mathPresets, ...physicsPresets];
  for (const [id, tex] of Object.entries(formulas)) {
    assert.ok(topics.some((p) => p.id === id), id);
    katex.renderToString(tex, { throwOnError: true });
  }
  // Those without one are described in words
  for (const p of topics) if (!formulas[p.id]) assert.ok(!/[=^/·]/.test(p.formula), p.id);
});
