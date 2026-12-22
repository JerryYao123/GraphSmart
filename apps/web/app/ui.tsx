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
  next: "M9 5l7 7-7 7",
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
  "Elementary": "bg-amber-100 text-amber-800", "Middle school": "bg-green-100 text-green-800", "Algebra & trig": "bg-sky-100 text-sky-800",
  "Pre-calculus": "bg-violet-100 text-violet-800", "Calculus": "bg-pink-100 text-pink-800", "Beyond calculus": "bg-orange-100 text-orange-800",
  "Motion": "bg-sky-100 text-sky-800", "Forces & friction": "bg-orange-100 text-orange-800", "Energy & momentum": "bg-green-100 text-green-800",
  "Oscillations & waves": "bg-violet-100 text-violet-800", "Light & electricity": "bg-amber-100 text-amber-800", "Matter & modern": "bg-pink-100 text-pink-800",
};
export const Chip = ({ group }: { group: string }) => <span className={`chip ${colours[group] ?? "bg-wash text-mute"}`}>{group}</span>;

/** A range input whose track is filled up to the thumb. */
export function Slider(props: Omit<ComponentProps<"input">, "type"> & { min: number; max: number; value: number }) {
  const fill = `${(100 * (props.value - props.min)) / (props.max - props.min || 1)}%`;
  return <input type="range" {...props} style={{ "--fill": fill } as CSSProperties} />;
}
