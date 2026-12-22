"use client";
import { useState, useSyncExternalStore } from "react";
import { checkClaudeKey } from "@graphsmart/shared/claude";

// The key lives in this browser and is sent only to Anthropic
const slot = "graphsmart.anthropic-key";
const listeners = new Set<() => void>();

function read(): string {
  try {
    return sessionStorage.getItem(slot) ?? localStorage.getItem(slot) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, keep: boolean) {
  sessionStorage.removeItem(slot);
  localStorage.removeItem(slot);
  if (key) (keep ? localStorage : sessionStorage).setItem(slot, key);
  listeners.forEach((f) => f());
}

export const useKey = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, read, () => "");

export const RemoveKey = () => (
  <button type="button" className="border-0 bg-transparent p-0 text-[13px] font-normal text-mute underline shadow-none hover:bg-transparent hover:text-ink"
    onClick={() => confirm("Remove your Anthropic key from this browser?") && write("", false)}>Remove my key</button>
);

export function KeyForm() {
  const [value, setValue] = useState("");
  const [keep, setKeep] = useState(true);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const key = value.trim();
    if (!key.startsWith("sk-ant-")) return setProblem("Anthropic keys start with sk-ant-. Copy the whole key and try again.");
    setBusy(true);
    setProblem("");
    try {
      await checkClaudeKey(key);
      write(key, keep);
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <form className="card p-5" onSubmit={save}>
      <h3 className="kicker">Connect your Anthropic key</h3>
      <p className="mt-1 text-sm leading-relaxed text-mute">
        It’s saved in this browser and sent only to Anthropic, who bill your account for what you use. Get one from the{" "}
        <a className="text-brand underline" href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">Claude Console</a>, and set a low spending limit there.
      </p>
      <div className="mt-4 flex gap-2">
        <input type="password" value={value} onChange={(e) => { setValue(e.target.value); setProblem(""); }} placeholder="sk-ant-…" aria-label="Anthropic API key" autoComplete="off" spellCheck={false} className="field min-w-0 font-mono" />
        <button className="primary shrink-0 px-4 disabled:opacity-40" disabled={busy || !value.trim()}>{busy ? "Checking…" : "Connect"}</button>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-mute">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-4 w-4 accent-[#6633ee]" />
        Remember it on this device. Turn this off on a shared computer.
      </label>
      {problem && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">{problem}</p>}
    </form>
  );
}
