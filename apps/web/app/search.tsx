"use client";
import { useEffect, useRef, useState } from "react";
import { Chip, Icon, type IconName } from "./ui";

export interface Entry { path: string; name: string; detail: string; group?: string; icon: IconName }

/** The ⌘K panel. With nothing typed it lists the first `start` entries. */
export default function Search({ open, onClose, entries, start }: { open: boolean; onClose: () => void; entries: Entry[]; start: number }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? entries.filter((e) => words.every((w) => `${e.name} ${e.group ?? ""} ${e.detail}`.toLowerCase().includes(w)))
    : entries.slice(0, start);

  useEffect(() => {
    if (!open) return dialog.current?.close();
    setQuery("");
    setActive(0);
    dialog.current?.showModal();
  }, [open]);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function type(text: string) {
    // A hidden game that opens as soon as its name is typed
    if (/^\s*impost[eo]r\s*$/i.test(text)) {
      location.hash = "imposter";
      return onClose();
    }
    setQuery(text);
    setActive(0);
  }

  function key(e: React.KeyboardEvent) {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && found.length) {
      e.preventDefault();
      setActive((active + step + found.length) % found.length);
    } else if (e.key === "Enter" && found[active]) {
      e.preventDefault();
      location.hash = found[active].path;
      onClose();
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} aria-label="Search"
      className="mx-auto mt-[10vh] w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-2xl border border-rule bg-surface p-0 text-ink shadow-2xl">
      <div className="flex items-center gap-3 border-b border-rule px-4">
        <Icon name="search" className="h-5 w-5 text-mute" />
        <input autoFocus value={query} onChange={(e) => type(e.target.value)} onKeyDown={key} placeholder="Search topics, tools and formulas"
          role="combobox" aria-expanded aria-controls="search-results" aria-activedescendant={found[active] && `result-${active}`} aria-label="Search"
          autoComplete="off" spellCheck={false} className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-500" />
        <button onClick={onClose} className="px-2 py-1 text-xs text-mute">Esc</button>
      </div>
      <div ref={list} id="search-results" role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
        {found.map((e, i) => (
          <a key={e.path} id={`result-${i}`} role="option" aria-selected={i === active} href={`#${e.path}`} tabIndex={-1} onClick={onClose} onPointerMove={() => setActive(i)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${i === active ? "bg-tint" : ""}`}>
            <Icon name={e.icon} className={`h-5 w-5 ${i === active ? "text-brand" : "text-mute"}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{e.name}</span>
              <span className="block truncate text-xs text-mute">{e.detail}</span>
            </span>
            {e.group && <Chip group={e.group} />}
          </a>
        ))}
      </div>
      {!found.length && <p className="px-5 pb-6 pt-3 text-sm text-mute">Nothing matches “{query}”.</p>}
    </dialog>
  );
}
