"use client";
import { useEffect, useRef } from "react";
import type { MathfieldElement } from "mathlive";
import "katex/dist/katex.min.css";

// MathLive only exists in a browser, so it is left out while the site is being built
const library = typeof window === "undefined" ? null : import("mathlive").then(({ MathfieldElement }) => {
  // The site already loads the fonts it needs, and typing should be silent
  MathfieldElement.fontsDirectory = null;
  MathfieldElement.soundsDirectory = null;
  return MathfieldElement;
});

const functions = ["sin", "cos", "tan", "sec", "csc", "cot", "sinh", "cosh", "tanh", "arcsin", "arccos", "arctan", "ln", "log", "exp", "min", "max"];
/** What turns into a symbol while typing. "asin" is left out because a·sin is far more common in class. */
const shortcuts: Record<string, string> = {
  ...Object.fromEntries(functions.map((f) => [f, `\\${f}`])),
  ...Object.fromEntries(["floor", "ceil", "round", "sign", "nCr", "nPr"].map((f) => [f, `\\operatorname{${f}}`])),
  pi: "\\pi", theta: "\\theta", alpha: "\\alpha", beta: "\\beta", omega: "\\omega", lambda: "\\lambda", mu: "\\mu", delta: "\\delta",
  sqrt: "\\sqrt{#?}", cbrt: "\\sqrt[3]{#?}", abs: "\\left|#?\\right|", ans: "\\operatorname{Ans}",
  "*": "\\cdot", "<=": "\\le", ">=": "\\ge",
};

interface Props {
  value: string;
  label: string;
  autoFocus?: boolean;
  className?: string;
  onChange: (latex: string) => void;
  onFocus?: (field: MathfieldElement) => void;
  onEnter?: () => void;
  /** Up or down was pressed with nowhere left to go */
  onLeave?: (step: 1 | -1) => void;
  /** Backspace in an empty field */
  onRemove?: () => void;
}

/** A box where maths appears as it is written on paper while it is typed. */
export default function MathField(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const now = useRef(props);
  now.current = props;

  useEffect(() => {
    let current = true;
    library?.then((Mathfield) => { if (current) build(new Mathfield()); });

    function build(mf: MathfieldElement) {
      field.current = mf;
      mf.value = now.current.value;
      host.current!.append(mf);
      mf.menuItems = [];
      mf.inlineShortcuts = shortcuts;
      mf.mathVirtualKeyboardPolicy = "manual"; // the site has its own keypad
      mf.smartFence = true;
      mf.setAttribute("aria-label", now.current.label);
      const key = (e: KeyboardEvent) => {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); now.current.onEnter?.(); }
        if (e.key === "Backspace" && !mf.value && now.current.onRemove) { e.preventDefault(); e.stopPropagation(); now.current.onRemove(); }
      };
      mf.addEventListener("keydown", key, { capture: true });
      mf.addEventListener("input", () => now.current.onChange(mf.value));
      mf.addEventListener("focusin", () => now.current.onFocus?.(mf));
      mf.addEventListener("move-out", (e) => {
        const { direction } = e.detail;
        if (now.current.onLeave && (direction === "upward" || direction === "downward")) { e.preventDefault(); now.current.onLeave(direction === "upward" ? -1 : 1); }
      });
      if (now.current.autoFocus) mf.focus();
    }

    return () => { current = false; field.current?.remove(); };
  }, []);

  useEffect(() => {
    if (field.current && field.current.value !== props.value) field.current.setValue(props.value, { silenceNotifications: true });
  }, [props.value]);

  return <div ref={host} className={`math-field ${props.className ?? ""}`} />;
}
