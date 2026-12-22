"use client";
import { useEffect, useState } from "react";
import "katex/dist/katex.min.css";

const done = new Map<string, string>();

/** A formula laid out the way it is written by hand. Shows `plain` for the moment it takes the typesetter to load. */
export default function Tex({ tex, plain = "", className }: { tex: string; plain?: string; className?: string }) {
  const [, loaded] = useState("");
  const html = done.get(tex);

  useEffect(() => {
    if (done.has(tex)) return;
    let current = true;
    import("katex").then(({ default: katex }) => {
      done.set(tex, katex.renderToString(tex, { throwOnError: false }));
      if (current) loaded(tex);
    });
    return () => { current = false; };
  }, [tex]);

  // KaTeX escapes what it is given, so its output is safe to place as HTML
  return html ? <span className={className} dangerouslySetInnerHTML={{ __html: html }} /> : <span className={className}>{plain}</span>;
}
