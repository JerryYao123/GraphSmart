import type { ComponentProps, CSSProperties } from "react";

const icons = {
  math: "M3 17c4.5 0 4.5-10 9-10s4.5 10 9 10",
  physics: "M12 12h.01M4.9 4.9c2-2 6.7 0 10.6 3.9s5.9 8.6 3.9 10.6-6.7 0-10.6-3.9-5.9-8.6-3.9-10.6zM19.1 4.9c2 2 0 6.7-3.9 10.6s-8.6 5.9-10.6 3.9 0-6.7 3.9-10.6 8.6-5.9 10.6-3.9z",
  trig: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 12h9M12 12l5-7.5M17 4.5V12",
  plot: "M4 3v17h17M7.5 15.5l4-5 3 3 5-7",
  data: "M5 20v-6M12 20V4M19 20v-9",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.9-5.2 2.9 1-5.9L3.5 9.7l5.9-.8z",
  install: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14",
  scan: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  next: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  calc: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01",
  keypad: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8 14h8",
  erase: "M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7zM12 9.5l5 5M17 9.5l-5 5",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5",
  tune: "M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  robotics: "M12 3v4M7 7h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 12v1.5M15 12v1.5M2.5 12v3M21.5 12v3",
  lock: "M7 10.5h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.5a2 2 0 0 1 2-2zM8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v1.5",
  chat: "M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  send: "M12 19V5M6 11l6-6 6 6",
  close: "M6 6l12 12M18 6L6 18",
  play: "M7 4.5l12 7.5-12 7.5z",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M4 4l16 16M9.5 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.5 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.5-1.2M10 10a3 3 0 0 0 4 4",
};
export type IconName = keyof typeof icons;

export const Icon = ({ name, className = "h-5 w-5", filled }: { name: IconName; className?: string; filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={icons[name]} />
  </svg>
);

export const Logo = ({ className = "h-8 w-8" }: { className?: string }) => (
  <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
    <defs>
      <linearGradient id="logo" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#4a1fd0" /><stop offset=".5" stopColor="#7c3aed" /><stop offset=".78" stopColor="#e0459b" /><stop offset="1" stopColor="#ff7a3d" />
      </linearGradient>
    </defs>
    <rect width="32" height="32" rx="8.5" fill="url(#logo)" />
    <path d="M6 20.5C10.5 20.5 11 9.5 16 9.5s5.5 11 10 11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    <circle cx="16" cy="9.5" r="3" fill="#fff" />
  </svg>
);

const colours: Record<string, string> = {
  "Elementary": "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300", "Middle school": "bg-green-100 text-green-800 dark:bg-green-400/15 dark:text-green-300", "Algebra & trig": "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300",
  "Pre-calculus": "bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300", "Calculus": "bg-pink-100 text-pink-800 dark:bg-pink-400/15 dark:text-pink-300", "Beyond calculus": "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300",
  "Motion": "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300", "Forces & friction": "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300", "Energy & momentum": "bg-green-100 text-green-800 dark:bg-green-400/15 dark:text-green-300",
  "Oscillations & waves": "bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300", "Light & electricity": "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300", "Matter & modern": "bg-pink-100 text-pink-800 dark:bg-pink-400/15 dark:text-pink-300",
};
export const Chip = ({ group }: { group: string }) => <span className={`chip ${colours[group] ?? "bg-wash text-mute"}`}>{group}</span>;

/** A range input whose track is filled up to the thumb. */
export function Slider(props: Omit<ComponentProps<"input">, "type"> & { min: number; max: number; value: number }) {
  const fill = `${(100 * (props.value - props.min)) / (props.max - props.min || 1)}%`;
  return <input type="range" {...props} style={{ "--fill": fill } as CSSProperties} />;
}
