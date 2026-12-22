"use client";
import { useState } from "react";
import type { MathfieldElement } from "mathlive";
import Tex from "./tex";
import { Icon } from "./ui";

/** A key: how it looks, what it types (#@ is what comes before the cursor, #? an empty space), and its spoken name. */
type Key = [face: string, types: string, name?: string];
const box = "\\scriptstyle\\square";
const digits: Record<string, Key[]> = {
  a: [["7", "7"], ["8", "8"], ["9", "9"], ["\\div", "\\frac{#@}{#?}", "Divide"]],
  b: [["4", "4"], ["5", "5"], ["6", "6"], ["\\times", "\\cdot", "Times"]],
  c: [["1", "1"], ["2", "2"], ["3", "3"], ["-", "-", "Minus"]],
};
const call = (name: string): Key => [`\\${name}`, `\\${name}\\left(#?\\right)`, name];
const inverse = (name: string): Key => [`\\${name}^{-1}`, `\\${name}^{-1}\\left(#?\\right)`, `Inverse ${name}`];
const named = (name: string): Key => [`\\text{${name}}`, `\\operatorname{${name}}\\left(#?\\right)`, name];
const square: Key = ["a^2", "#@^{2}", "Squared"], power: Key = [`a^{${box}}`, "#@^{#?}", "Power"], root: Key = ["\\sqrt{\\ }", "\\sqrt{#?}", "Square root"];
const absolute: Key = ["|a|", "\\left|#?\\right|", "Absolute value"], open: Key = ["(", "("], shut: Key = [")", ")"], pi: Key = ["\\pi", "\\pi", "Pi"], e: Key = ["e", "e"], theta: Key = ["\\theta", "\\theta", "Theta"];
const nthRoot: Key = [`\\sqrt[n]{\\ }`, "\\sqrt[#?]{#?}", "nth root"], logBase: Key = ["\\log_n", "\\log_{#?}\\left(#?\\right)", "Log with a base"], factorial: Key = ["n!", "!", "Factorial"], percent: Key = ["\\%", "\\%", "Percent"];
const choose: Key = ["{}_nC_r", "\\operatorname{nCr}\\left(#?,#?\\right)", "Combinations"], arrange: Key = ["{}_nP_r", "\\operatorname{nPr}\\left(#?,#?\\right)", "Permutations"];

const pads = {
  graph: [
    ["x", "x"], ["y", "y"], square, power, ...digits.a,
    open, shut, root, absolute, ...digits.b,
    call("sin"), call("cos"), call("tan"), pi, ...digits.c,
    ["<", "<", "Less than"], [">", ">", "Greater than"], ["\\le", "\\le", "At most"], ["\\ge", "\\ge", "At least"], ["0", "0"], [".", ".", "Point"], ["=", "=", "Equals"], ["+", "+", "Plus"],
  ],
  more: [
    inverse("sin"), inverse("cos"), inverse("tan"), call("sec"), call("csc"), call("cot"), theta, ["r", "r"],
    call("ln"), call("log"), logBase, e, ["e^x", "e^{#?}", "e to a power"], nthRoot, factorial, percent,
    named("floor"), named("ceil"), named("round"), named("sign"), call("min"), call("max"), [",", ",", "Comma"], ["\\frac{a}{b}", "\\frac{#@}{#?}", "Fraction"],
    ["a", "a"], ["b", "b"], ["c", "c"], ["d", "d"], ["h", "h"], ["k", "k"], ["m", "m"], ["n", "n"],
  ],
  calculator: [
    ["10^x", "10^{#?}", "Ten to a power"], ["e^x", "e^{#?}", "e to a power"], logBase, nthRoot, choose, arrange, percent, factorial,
    call("sin"), call("cos"), call("tan"), pi, ...digits.a,
    inverse("sin"), inverse("cos"), inverse("tan"), e, ...digits.b,
    call("ln"), call("log"), root, absolute, ...digits.c,
    square, power, open, shut, ["0", "0"], [".", ".", "Point"], ["\\text{Ans}", "\\operatorname{Ans}", "Last answer"], ["+", "+", "Plus"],
  ],
} satisfies Record<string, Key[]>;

export default function Keypad({ kind, field, onEnter, onHide }: { kind: "graph" | "calculator"; field: () => MathfieldElement | null; onEnter: () => void; onHide?: () => void }) {
  const [more, setMore] = useState(false);
  const keys: Key[] = kind === "calculator" ? pads.calculator : more ? pads.more : pads.graph;
  const run = (command: "moveToPreviousChar" | "moveToNextChar" | "deleteBackward" | "deleteAll") => { field()?.executeCommand(command); field()?.focus(); };
  const plain = "key text-mute";

  return (
    // Pressing a key must not take the cursor out of the maths being typed
    <div className="keypad" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      <div className="grid grid-cols-8 gap-1 sm:gap-1.5">
        {keys.map((key) => {
          const [face, types, name] = key;
          const main = /^[\d.]$/.test(face), sign = kind === "calculator" || !more ? ["\\div", "\\times", "-", "+", "="].includes(face) : false;
          return (
            <button key={face} type="button" aria-label={name ?? face} className={`key ${/\^\{-1\}|text\{[a-z]{4}/.test(face) ? "key-long" : ""} ${main ? "key-digit" : sign ? "key-sign" : ""}`}
              onClick={() => { field()?.insert(types, { focus: true, feedback: false, selectionMode: "placeholder" }); }}><Tex tex={face} plain={name ? "" : face} /></button>
          );
        })}
        {kind === "graph"
          ? <button type="button" className={`${plain} col-span-2`} onClick={() => setMore(!more)}>{more ? "123" : "more ƒ"}</button>
          : <button type="button" className={`${plain} col-span-2`} onClick={() => run("deleteAll")}>Clear</button>}
        <button type="button" aria-label="Left" className={plain} onClick={() => run("moveToPreviousChar")}>←</button>
        <button type="button" aria-label="Right" className={plain} onClick={() => run("moveToNextChar")}>→</button>
        {onHide && <button type="button" aria-label="Hide the keypad" className={plain} onClick={onHide}><Icon name="down" /></button>}
        <button type="button" aria-label="Delete" className={`${plain} ${onHide ? "" : "col-span-2"}`} onClick={() => run("deleteBackward")}><Icon name="erase" /></button>
        <button type="button" className="key primary col-span-2" onClick={onEnter}>{kind === "calculator" ? "=" : "Enter"}</button>
      </div>
    </div>
  );
}
