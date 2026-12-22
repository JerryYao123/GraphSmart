import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAnswer, parseInline } from "../packages/shared/src/answer.ts";

test("inline maths, code and bold", () => {
  assert.deepEqual(parseInline("so $\\cot(\\theta) = \\frac{1}{2}$ and `x` done"), [
    { kind: "text", text: "so " }, { kind: "math", text: "\\cot(\\theta) = \\frac{1}{2}" }, { kind: "text", text: " and " }, { kind: "code", text: "x" }, { kind: "text", text: " done" },
  ]);
  assert.deepEqual(parseInline("**Step 2: solve for $t$**"), [{ kind: "text", text: "Step 2: solve for ", bold: true }, { kind: "math", text: "t", bold: true }]);
  assert.deepEqual(parseInline("wrote *Romeo and Juliet* and 2 * 3 * 4"), [{ kind: "text", text: "wrote " }, { kind: "italic", text: "Romeo and Juliet" }, { kind: "text", text: " and 2 * 3 * 4" }]);
  // Prices are not formulas
  assert.deepEqual(parseInline("It costs $5 and then $10 more"), [{ kind: "text", text: "It costs $5 and then $10 more" }]);
});

test("blocks of an answer", () => {
  const blocks = parseAnswer("<think>\n\n</think>\n\n## Plan\nUse the **product rule**.\nThen simplify.\n\n*   $u = x^3$\n*   $v = \\sin x$\n    so $v' = \\cos x$\n\n1. first\n2) second\n\n$$ 3x^2 \\sin x\n+ x^3 \\cos x $$\n\n\\[ a^2 \\]\nDone \\( b \\).\n```js\nlet a = 1;\n```");
  assert.deepEqual(blocks.map((b) => b.kind), ["heading", "paragraph", "list", "list", "math", "math", "paragraph", "code"]);
  const [heading, paragraph, bullets, numbers, formula, bracketed, done, code] = blocks as any[];
  assert.deepEqual(heading.parts, [{ kind: "text", text: "Plan" }]);
  assert.equal(paragraph.lines.length, 2);
  assert.deepEqual(bullets.items.map((i: any) => i.marker), ["—", "—"]);
  assert.deepEqual(bullets.items[1].parts.map((p: any) => p.text), ["v = \\sin x", " so ", "v' = \\cos x"]);
  assert.deepEqual(numbers.items.map((i: any) => i.marker), ["1.", "2."]);
  assert.equal(formula.tex, "3x^2 \\sin x\n+ x^3 \\cos x");
  assert.equal(bracketed.tex, "a^2");
  assert.deepEqual(done.lines[0], [{ kind: "text", text: "Done " }, { kind: "math", text: "b" }, { kind: "text", text: "." }]);
  assert.equal(code.text, "let a = 1;");
});

test("a formula still being written is held back", () => {
  assert.deepEqual(parseAnswer("The answer:\n$$ \\frac{1}{", true), [{ kind: "paragraph", lines: [[{ kind: "text", text: "The answer:" }]] }]);
  assert.deepEqual(parseAnswer("so $x^2 +", true), [{ kind: "paragraph", lines: [[{ kind: "text", text: "so" }]] }]);
  assert.deepEqual(parseAnswer("so $x^2$ and", true), [{ kind: "paragraph", lines: [[{ kind: "text", text: "so " }, { kind: "math", text: "x^2" }, { kind: "text", text: " and" }]] }]);
  // Reasoning the model keeps to itself never shows, finished or not
  assert.deepEqual(parseAnswer("<think>hmm, let me", true), []);
});
