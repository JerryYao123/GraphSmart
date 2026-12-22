/** Turns the Markdown and LaTeX an AI model writes into plain blocks that any screen can draw. */
export interface Inline { kind: "text" | "code" | "math" | "italic"; text: string; bold?: boolean }
export type Block =
  | { kind: "paragraph"; lines: Inline[][] }
  | { kind: "heading"; parts: Inline[] }
  | { kind: "list"; items: { marker: string; parts: Inline[] }[] }
  | { kind: "math"; tex: string }
  | { kind: "code"; text: string }
  /** An equation the model asked to have drawn, written on its own line as [[graph: y = x^2]] */
  | { kind: "graph"; equation: string };

// `code`, $math$, the ** that switches bold on or off, and *italics*. A "$" only opens math when it hugs what follows, so "$5 and $10" stays as money.
const inlinePattern = /(`[^`\n]+`)|(\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$(?!\d))|(\*\*)|(\*(?![\s*])[^*\n]+?(?<![\s*])\*)/g;

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let bold = false, at = 0;
  const push = (kind: Inline["kind"], piece: string) => {
    if (piece) parts.push(bold ? { kind, text: piece, bold } : { kind, text: piece });
  };
  for (const match of text.matchAll(inlinePattern)) {
    push("text", text.slice(at, match.index));
    if (match[1]) push("code", match[1].slice(1, -1));
    else if (match[2]) push("math", match[2].slice(1, -1));
    else if (match[3]) bold = !bold;
    else push("italic", match[4].slice(1, -1));
    at = match.index + match[0].length;
  }
  push("text", text.slice(at));
  return parts;
}

type Draft = { kind: "paragraph"; lines: string[] } | { kind: "list"; items: { marker: string; text: string }[] };

function prose(text: string, blocks: Block[]) {
  let open: Draft | null = null;
  const close = () => {
    if (open?.kind === "paragraph") blocks.push({ kind: "paragraph", lines: open.lines.map(parseInline) });
    if (open?.kind === "list") blocks.push({ kind: "list", items: open.items.map(({ marker, text }) => ({ marker, parts: parseInline(text) })) });
    open = null;
  };
  for (const line of text.split("\n")) {
    const graph = line.match(/^\s*\[\[graph:\s*(.+?)\s*\]\]\s*$/i);
    const item = line.match(/^\s*([-*•]|\d+[.)])\s+(.*)$/), heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (!line.trim() || /^\s*([-*_])\1{2,}\s*$/.test(line)) close();
    else if (graph) {
      close();
      blocks.push({ kind: "graph", equation: graph[1] });
    } else if (heading) {
      close();
      blocks.push({ kind: "heading", parts: parseInline(heading[1].replaceAll("**", "")) });
    } else if (item) {
      if (open?.kind !== "list") {
        close();
        open = { kind: "list", items: [] };
      }
      open.items.push({ marker: /\d/.test(item[1]) ? item[1].replace(")", ".") : "—", text: item[2] });
    } else if (open?.kind === "list" && /^\s{2,}/.test(line)) open.items[open.items.length - 1].text += ` ${line.trim()}`;
    else {
      if (open?.kind !== "paragraph") {
        close();
        open = { kind: "paragraph", lines: [] };
      }
      open.lines.push(line.trim());
    }
  }
  close();
}

/** With `live` set, a formula that is still being written is held back until it is complete. */
export function parseAnswer(raw: string, live = false): Block[] {
  let text = raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, "")
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, tex: string) => `$$${tex}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex: string) => `$${tex.trim()}$`);
  if (live) {
    const lastLine = text.slice(text.lastIndexOf("\n") + 1);
    text = text.replace(/\n?\s*\[(\[[^\]\n]*\]?)?$/, "");
    if ((text.match(/\$\$/g)?.length ?? 0) % 2) text = text.slice(0, text.lastIndexOf("$$"));
    else if ((lastLine.replaceAll("$$", "").match(/(?<!\\)\$/g)?.length ?? 0) % 2) text = text.slice(0, text.lastIndexOf("$"));
  }
  const blocks: Block[] = [];
  text.split("```").forEach((chunk, i) => {
    if (i % 2) return void blocks.push({ kind: "code", text: chunk.replace(/^\w*\n/, "").replace(/\n$/, "") });
    chunk.split(/\$\$([\s\S]+?)\$\$/).forEach((piece, j) => {
      if (j % 2) blocks.push({ kind: "math", tex: piece.trim() });
      else prose(piece, blocks);
    });
  });
  return blocks;
}
