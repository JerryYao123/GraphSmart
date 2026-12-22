"use client";
import { useSyncExternalStore } from "react";
import { themeKey as key } from "./theme-script";

const listeners = new Set<() => void>();
const system = () => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function apply(theme: string) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((f) => f());
}

function saved() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

if (typeof window !== "undefined") {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!saved()) apply(system()); });
}

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try {
    // Choosing what the device already uses goes back to following the device
    if (next === system()) localStorage.removeItem(key);
    else localStorage.setItem(key, next);
  } catch { /* lasts for this visit */ }
  apply(next);
}

export const useDark = () => useSyncExternalStore(
  (f) => { listeners.add(f); return () => listeners.delete(f); },
  () => document.documentElement.dataset.theme === "dark",
  () => false,
);
