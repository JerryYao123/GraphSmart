"use client";
import { Fragment, useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { drawable, relation } from "@graphsmart/math-engine";
import { toLatex } from "@graphsmart/math-engine/latex";
import { C, type View } from "@graphsmart/shared";
import { parseAnswer, type Inline } from "@graphsmart/shared/answer";
import { draw } from "./plot";
import Stage from "./stage";

const typeset = new Map<string, string>();
function tex(source: string, display: boolean) {
  const key = (display ? "block " : "inline ") + source;
  let html = typeset.get(key);
  if (html === undefined) typeset.set(key, html = katex.renderToString(source, { displayMode: display, throwOnError: false }));
  return html;
}

function Parts({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => {
    // KaTeX escapes what it is given, so its output is safe to place as HTML
    const body = part.kind === "math" ? <span dangerouslySetInnerHTML={{ __html: tex(part.text, false) }} />
      : part.kind === "code" ? <code className="rounded bg-wash px-1 font-mono text-[0.9em]">{part.text}</code>
        : part.kind === "italic" ? <em>{part.text}</em>
          : part.text;
    return part.bold ? <strong key={i}>{body}</strong> : <Fragment key={i}>{body}</Fragment>;
  });
}

const view: View = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

/** A graph the answer asked for, drawn by the site's own plotter. */
function Graph({ equation }: { equation: string }) {
  const item = useMemo(() => (drawable(equation) ? relation(equation) : null), [equation]);
  if (!item) return <p className="my-3 font-mono text-[13px]">{equation}</p>;
  return (
    <figure className="my-4">
      <Stage view={view} equal className="h-64" shapes={(shown) => draw(item, shown, C.violet)} />
      <figcaption className="mt-2 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-base" dangerouslySetInnerHTML={{ __html: tex(toLatex(equation), false) }} />
        <a href={`#plot/${encodeURIComponent(equation)}`} target="_blank" className="shrink-0 font-medium text-brand hover:underline">Open in Plotter</a>
      </figcaption>
    </figure>
  );
}

/** An AI answer with its headings, lists, formulas and graphs. */
export default function Rich({ text, live }: { text: string; live: boolean }) {
  return parseAnswer(text, live).map((block, i) => {
    switch (block.kind) {
      case "heading": return <p key={i} className="mb-2 mt-6 text-lg font-semibold first:mt-0"><Parts parts={block.parts} /></p>;
      case "math": return <div key={i} className="my-3 overflow-x-auto overflow-y-hidden py-1" dangerouslySetInnerHTML={{ __html: tex(block.tex, true) }} />;
      case "code": return <pre key={i} className="my-3 overflow-x-auto rounded-lg bg-wash p-3 font-mono text-[13px]">{block.text}</pre>;
      case "graph": return <Graph key={i} equation={block.equation} />;
      case "list": return (
        <ul key={i} className="my-3 space-y-1.5">
          {block.items.map((item, j) => <li key={j} className="flex gap-3"><span className="shrink-0 tabular-nums text-mute">{item.marker}</span><span className="min-w-0"><Parts parts={item.parts} /></span></li>)}
        </ul>
      );
      case "paragraph": return (
        <p key={i} className="my-3 first:mt-0">
          {block.lines.map((line, j) => <Fragment key={j}>{j > 0 && <br />}<Parts parts={line} /></Fragment>)}
        </p>
      );
    }
  });
}
