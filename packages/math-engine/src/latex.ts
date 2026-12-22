import { parse } from "mathjs";

// How each function is written in LaTeX, and what mathjs calls it. mathjs's log() is the natural log.
const named: Record<string, string> = {
  sin: "sin", cos: "cos", tan: "tan", sec: "sec", csc: "csc", cot: "cot",
  sinh: "sinh", cosh: "cosh", tanh: "tanh",
  arcsin: "asin", arccos: "acos", arctan: "atan", asin: "asin", acos: "acos", atan: "atan",
  ln: "log", log: "log10", exp: "exp",
  floor: "floor", ceil: "ceil", round: "round", sign: "sign", sgn: "sign", abs: "abs", min: "min", max: "max", mod: "mod",
  nCr: "combinations", nPr: "permutations",
};
const inverse: Record<string, string> = { sin: "asin", cos: "acos", tan: "atan", sec: "asec", csc: "acsc", cot: "acot", sinh: "asinh", cosh: "acosh", tanh: "atanh" };
const letters = new Set(["pi", "theta", "alpha", "beta", "gamma", "delta", "omega", "lambda", "mu"]);
const signs: Record<string, string> = { "=": "=", "<": "<", ">": ">", "\\lt": "<", "\\gt": ">", "\\le": "<=", "\\leq": "<=", "\\ge": ">=", "\\geq": ">=", "≤": "<=", "≥": ">=" };
const times = new Set(["\\cdot", "\\times", "*", "\\ast"]);
const spacing = new Set(["\\,", "\\:", "\\;", "\\!", "\\ ", "\\quad", "~", "\\displaystyle", "\\left", "\\right", "\\bigl", "\\bigr", "\\big"]);

/** Turns maths as it is written, such as "\frac{x^2}{3}", into text that can be calculated, such as "((x^2)/3)". Throws a readable reason if it is incomplete. */
export function fromLatex(latex: string): string {
  const source = latex.replace(/^\s*[fgh]\s*(\\left)?\(\s*x\s*(\\right)?\)\s*=/, "y=");
  const tokens = (source.match(/\\[a-zA-Z]+|\\.|[^\s]/g) ?? []).filter((t) => !spacing.has(t));
  let at = 0;
  const peek = () => tokens[at];
  const take = (wanted: string) => {
    if (tokens[at] !== wanted) throw new Error(wanted === ")" ? "Close the bracket" : `Expected ${wanted}`);
    at++;
  };

  /** The text inside braces, for names rather than maths. */
  function word(): string {
    take("{");
    let text = "";
    while (peek() && peek() !== "}") text += tokens[at++];
    take("}");
    return text;
  }

  /** A braced group, or the single character LaTeX accepts in its place. */
  function group(): string {
    if (peek() === "{") {
      at++;
      if (peek() === "}") throw new Error("Fill in the empty space");
      const inside = sum();
      take("}");
      return inside;
    }
    if (/^\d$/.test(peek() ?? "")) return tokens[at++];
    return atom();
  }

  const simple = (text: string) => /^(\d+\.?\d*|\.\d+|[a-z]\w*)$/i.test(text);
  const wrap = (text: string) => (simple(text) ? text : `(${text})`);

  function sum(): string {
    let out = product();
    while (peek() === "+" || peek() === "-" || peek() === "−") {
      const sign = tokens[at++] === "+" ? "+" : "-";
      out += ` ${sign} ${product()}`;
    }
    return out;
  }

  const startsFactor = () => {
    const t = peek();
    return t !== undefined && !signs[t] && !times.has(t) && !["+", "-", "−", "/", "\\div", ")", "]", "}", "|", "\\vert", "\\rvert", "\\}", ",", "\\rfloor", "\\rceil", "!", "^", "_", "\\%", "%"].includes(t);
  };

  function product(): string {
    let out = signed();
    for (;;) {
      const t = peek();
      if (t !== undefined && times.has(t)) { at++; out += `*${signed()}`; }
      else if (t === "/" || t === "\\div") { at++; out += `/${signed()}`; }
      else if (startsFactor()) out += `*${power()}`;
      else return out;
    }
  }

  function signed(): string {
    if (peek() === "-" || peek() === "−") { at++; return `-${signed()}`; }
    if (peek() === "+") { at++; return signed(); }
    return power();
  }

  function power(): string {
    let base = atom();
    for (;;) {
      const t = peek();
      if (t === "^") {
        at++;
        // An odd root of a negative number is real, but a fractional power of one is not calculated that way
        const root = tokens.slice(at).join("").match(/^\{?\\frac(?:\{(\d+)\}|(\d))(?:\{(\d+)\}|(\d))\}?/);
        const exponent = group();
        const [p, q] = root ? [root[1] ?? root[2], root[3] ?? root[4]] : [];
        base = q && Number(q) % 2 === 1 && exponent === `(${p}/${q})` ? `nthRoot(${base}, ${q})^${p}` : `${wrap(base)}^${wrap(exponent)}`;
      } else if (t === "!") { at++; base = `${wrap(base)}!`; }
      else if (t === "\\%" || t === "%") { at++; base = `(${base}/100)`; }
      else return base;
    }
  }

  /** What a function is applied to: "(x, 2)", or everything multiplied after it, as in "sin 2x". */
  function argument(): string {
    if (peek() === "(") {
      at++;
      if (peek() === ")") throw new Error("Fill in the empty brackets");
      let inside = sum();
      while (peek() === ",") { at++; inside += `, ${sum()}`; }
      take(")");
      return inside;
    }
    if (!startsFactor()) throw new Error("A function needs something after it");
    let out = power();
    while (startsFactor() && !named[peek().slice(1)] && peek() !== "\\operatorname" && peek() !== "(") out += `*${power()}`;
    return out;
  }

  function call(name: string): string {
    const fn = named[name];
    if (!fn) throw new Error(`“${name}” isn’t a function I know`);
    if (name === "log" && peek() === "_") { at++; const base = group(); return `log(${argument()}, ${base})`; }
    if (peek() !== "^") return `${fn}(${argument()})`;
    at++;
    const exponent = group();
    if (exponent === "-1" && inverse[name]) return `${inverse[name]}(${argument()})`;
    return `(${fn}(${argument()}))^${wrap(exponent)}`;
  }

  function atom(): string {
    const t = tokens[at++];
    if (t === undefined) throw new Error("Finish the equation");
    if (/^[\d.]$/.test(t)) {
      let digits = t;
      while (/^[\d.]$/.test(peek() ?? "")) digits += tokens[at++];
      if (!Number.isFinite(Number(digits))) throw new Error(`${digits} isn’t a number`);
      return digits;
    }
    if (/^[a-zA-Z]$/.test(t)) {
      if (peek() !== "_") return t;
      at++;
      return `${t}_${peek() === "{" ? word() : tokens[at++]}`;
    }
    if (t === "θ" || t === "π") return t === "θ" ? "theta" : "pi";
    if (t === "(" || t === "[") { const inside = sum(); take(t === "(" ? ")" : "]"); return `(${inside})`; }
    if (t === "{") { at--; return `(${group()})`; }
    if (t === "|" || t === "\\vert" || t === "\\lvert") {
      const inside = sum();
      if (!["|", "\\vert", "\\rvert"].includes(peek() ?? "")) throw new Error("Close the | |");
      at++;
      return `abs(${inside})`;
    }
    if (t === "\\lfloor" || t === "\\lceil") { const inside = sum(); take(t === "\\lfloor" ? "\\rfloor" : "\\rceil"); return `${t === "\\lfloor" ? "floor" : "ceil"}(${inside})`; }
    if (/^\\[dt]?frac$/.test(t)) { const top = group(), bottom = group(); return `(${wrap(top)}/${wrap(bottom)})`; }
    if (t === "\\sqrt") {
      if (peek() !== "[") return `sqrt(${group()})`;
      at++;
      const degree = sum();
      take("]");
      return `nthRoot(${group()}, ${degree})`;
    }
    if (t === "\\operatorname" || t === "\\mathrm" || t === "\\text") {
      const name = word();
      return name === "Ans" ? "ans" : name === "e" ? "e" : call(name);
    }
    if (t === "\\exponentialE") return "e";
    if (t === "\\placeholder") throw new Error("Fill in the empty space");
    if (letters.has(t.slice(1))) return t.slice(1);
    if (named[t.slice(1)]) return call(t.slice(1));
    throw new Error(signs[t] || ["+", "-", "/", "^", ")", "}"].includes(t) || times.has(t) ? "Something is missing here" : `“${t}” can’t be used here`);
  }

  if (!tokens.length) return "";
  let out = sum();
  while (peek() && signs[peek()]) {
    const sign = signs[tokens[at++]];
    out += ` ${sign} ${sum()}`;
  }
  if (peek() === ")") throw new Error("There is an extra )");
  if (peek()) throw new Error(`“${peek()}” can’t be used here`);
  return out;
}

interface Node { type: string; op?: string; fn?: unknown; args?: Node[]; content?: Node; name?: string; value?: unknown }
const written: Record<string, string> = {
  asin: "\\sin^{-1}", acos: "\\cos^{-1}", atan: "\\tan^{-1}", log: "\\ln", log10: "\\log", combinations: "\\operatorname{nCr}", permutations: "\\operatorname{nPr}",
  ...Object.fromEntries(["sin", "cos", "tan", "sec", "csc", "cot", "sinh", "cosh", "tanh", "exp", "min", "max"].map((f) => [f, `\\${f}`])),
};

function write(node: Node): string {
  const args = node.args ?? [];
  const bare = (n: Node) => write(n.type === "ParenthesisNode" ? n.content! : n);
  const isFraction = (n: Node) => n.type === "OperatorNode" && n.op === "/";
  switch (node.type) {
    case "ConstantNode": return String(node.value);
    case "SymbolNode": {
      const [name, sub] = node.name!.split("_");
      return (letters.has(name) ? `\\${name}` : name === "ans" ? "\\operatorname{Ans}" : name) + (sub ? `_{${sub}}` : "");
    }
    // A fraction already groups what is in it, so it needs no brackets of its own
    case "ParenthesisNode": return isFraction(node.content!) ? write(node.content!) : `\\left(${write(node.content!)}\\right)`;
    case "FunctionNode": {
      const name = (node.fn as Node).name ?? String(node.fn);
      if (name === "sqrt") return `\\sqrt{${write(args[0])}}`;
      if (name === "nthRoot") return `\\sqrt[${args[1] ? write(args[1]) : 2}]{${write(args[0])}}`;
      if (name === "abs") return `\\left|${write(args[0])}\\right|`;
      if (name === "log" && args[1]) return `\\log_{${write(args[1])}}\\left(${write(args[0])}\\right)`;
      return `${written[name] ?? `\\operatorname{${name}}`}\\left(${args.map(write).join(",")}\\right)`;
    }
    case "OperatorNode": {
      const [a, b] = args;
      if (node.op === "/") return `\\frac{${bare(a)}}{${bare(b)}}`;
      if (node.op === "^") {
        const base = write(a);
        return `${isFraction(a.type === "ParenthesisNode" ? a.content! : a) ? `\\left(${base}\\right)` : base}^{${bare(b)}}`;
      }
      if (node.op === "*") {
        const left = write(a), right = write(b);
        return /^[\d.]/.test(right) || /^\\frac\{\d/.test(right) && /\d$/.test(left) ? `${left}\\cdot ${right}` : `${left} ${right}`;
      }
      if (node.op === "!") return `${write(a)}!`;
      if (args.length === 1) return `${node.op}${write(a)}`;
      return `${write(a)}${node.op}${write(b)}`;
    }
    default: throw new Error("This can’t be written as maths");
  }
}

/** Turns typed maths such as "y = 2*sin(x)/3" into LaTeX. Anything that can't be read comes back as it was. */
export function toLatex(text: string): string {
  const plain = text.replace(/θ/g, "theta").replace(/π/g, "pi").replace(/≤/g, "<=").replace(/≥/g, ">=");
  try {
    return plain.split(/(<=|>=|<|>|=)/).map((part, i) =>
      i % 2 ? ({ "<=": "\\le ", ">=": "\\ge " }[part] ?? part) : part.trim() ? write(parse(part) as unknown as Node) : "").join("");
  } catch {
    return text;
  }
}
