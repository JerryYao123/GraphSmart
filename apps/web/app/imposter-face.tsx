"use client";
import { useEffect, useRef, useState } from "react";
import { faceParts, looks, makeFace, readFace, type FacePart } from "@graphsmart/shared/imposter";

const ink = "#121212", paper = "#ffffff";
const colours: [string, string][] = [
  ["Yellow", "#f9df6d"], ["Green", "#a0c35a"], ["Blue", "#8fb4f0"], ["Purple", "#ba81c5"], ["Coral", "#ff8a73"], ["Teal", "#63c5b5"],
  ["Pink", "#f7a8c9"], ["Orange", "#f9a03f"], ["Sand", "#dcc39a"], ["Red", "#e35d5b"], ["Grey", "#b9b9b9"], ["White", "#ffffff"],
];
export const palette = colours.slice(0, 10).map(([, c]) => c);

const line = { fill: "none", stroke: ink, strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const solid = { fill: ink } as const;
const outlined = { fill: paper, stroke: ink, strokeWidth: 1.8, strokeLinejoin: "round" } as const;
const dots = <><circle cx="26" cy="33" r="2" /><circle cx="38" cy="33" r="2" /></>;
const crop = <path d="M16.5 33C14 20 21 14.5 32 14.5S50 20 47.5 33C46.5 28 44 25 40.5 23.5 34 26 27 26 22 24.5 19 26.5 17.5 29 16.5 33z" {...solid} />;

const eyes: [string, React.ReactNode][] = [
  ["Dots", dots],
  ["Sleepy", <path key="" d="M23 33.5h6M35 33.5h6" {...line} />],
  ["Wide", <g key=""><circle cx="26" cy="33" r="4" {...outlined} /><circle cx="38" cy="33" r="4" {...outlined} /><circle cx="26" cy="33" r="1.7" /><circle cx="38" cy="33" r="1.7" /></g>],
  ["Wink", <g key=""><circle cx="26" cy="33" r="2" /><path d="M35 34q3-3.5 6 0" {...line} /></g>],
  ["Happy", <path key="" d="M23 34.5q3-4.5 6 0M35 34.5q3-4.5 6 0" {...line} />],
  ["Side glance", <g key=""><circle cx="26" cy="33" r="4" {...outlined} /><circle cx="38" cy="33" r="4" {...outlined} /><circle cx="28" cy="33.5" r="1.9" /><circle cx="40" cy="33.5" r="1.9" /></g>],
  ["Cross", <g key="">{dots}<path d="M22 27.5l6.5 2.5M42 27.5L35.5 30" {...line} /></g>],
  ["Lashes", <g key="">{dots}<path d="M23.5 31.5l-2.5-1.8M24.8 30.3l-1-2.6M40.5 31.5l2.5-1.8M39.2 30.3l1-2.6" {...line} strokeWidth="1.5" /></g>],
];
const mouths: [string, React.ReactNode][] = [
  ["Smile", <path key="" d="M26.5 41q5.5 5 11 0" {...line} />],
  ["Straight", <path key="" d="M27.5 43h9" {...line} />],
  ["Surprised", <ellipse key="" cx="32" cy="43" rx="2.4" ry="3" />],
  ["Grin", <path key="" d="M25.5 40h13q-.5 6.5-6.5 6.5T25.5 40z" {...outlined} />],
  ["Smirk", <path key="" d="M27.5 43.5q6 .8 9-3" {...line} />],
  ["Frown", <path key="" d="M27 44.5q5-4.5 10 0" {...line} />],
  ["Tongue", <g key=""><path d="M31 43h5v2.5a2.5 2.5 0 0 1-5 0z" fill="#e8556d" stroke={ink} strokeWidth="1.3" /><path d="M26.5 41.5q5.5 3.5 11 0" {...line} /></g>],
  ["Wobbly", <path key="" d="M25.5 43q2.2-3 4.3 0t4.3 0 4.3 0" {...line} />],
];
/** Some hair also shows behind the head. */
const hair: [string, React.ReactNode, React.ReactNode?][] = [
  ["None", null],
  ["Short", crop],
  ["Swept", <path key="" d="M16.5 32C14 18 24 11 36 12.5c9 1 13.5 9 11.5 19.5-1.5-5-3-7-5.5-8.5C34 27 25 24 23 21c-1.5 4-4.5 6-6.5 11z" {...solid} />],
  ["Curly", <g key="" {...solid}><circle cx="18.5" cy="26" r="5" /><circle cx="22" cy="19" r="6" /><circle cx="31" cy="15.5" r="6.8" /><circle cx="41" cy="18.5" r="6.2" /><circle cx="45.8" cy="26" r="5" /></g>],
  ["Bun", <g key="">{crop}<circle cx="32" cy="10.5" r="6" {...solid} /></g>],
  ["Long", <path key="" d="M16.5 32C16 20 23 15 32 15s16 5 15.5 17C41 30.5 35.5 27.5 32 23 28.5 27.5 23 30.5 16.5 32z" {...solid} />, <path key="b" d="M13 55V31C13 19 21 12.5 32 12.5S51 19 51 31v24z" {...solid} />],
  ["Spiky", <path key="" d="M17 30Q18 15 32 15t15 15l-15-6zM17 32l-4-10 7 2 .5-9.5 7.5 5.5L32 10l4.5 9.5 7-5 .5 9 7-1.5-4 10c-2.5-5.5-8-8-15-8s-12.5 2.5-15 8z" {...solid} />],
  ["Pigtails", crop, <g key="b" {...solid}><ellipse cx="12.5" cy="35" rx="5.5" ry="8" /><ellipse cx="51.5" cy="35" rx="5.5" ry="8" /></g>],
];
const hats: [string, React.ReactNode][] = [
  ["None", null],
  ["Beanie", <g key="" {...outlined}><circle cx="32" cy="9" r="3.5" /><path d="M17 26C17 16 23 11.5 32 11.5S47 16 47 26z" fill="#e35d5b" /><rect x="15" y="22.5" width="34" height="6" rx="3" /></g>],
  ["Cap", <g key="" {...outlined} fill="#8fb4f0"><path d="M17 26C17 16 23 11.5 32 11.5S47 16 47 26z" /><path d="M31 22.5h20q5 0 4.5 4.5H31z" /></g>],
  ["Top hat", <g key="" {...solid} stroke={paper} strokeWidth="1"><path d="M21.5 7h21l-1 15.5h-19z" /><path d="M22.3 17h19.4l-.4 4.5H22.7z" fill={paper} stroke="none" /><rect x="13.5" y="21.5" width="37" height="4.5" rx="2.2" /></g>],
  ["Crown", <path key="" d="M19 25.5L17.5 10.5l7.5 6 7-9.5 7 9.5 7.5-6L45 25.5z" {...outlined} fill="#f9df6d" />],
  ["Party hat", <g key="" {...outlined}><path d="M22 25L32 8l10 17z" fill="#f7a8c9" /><path d="M27.5 16l8 1M24.6 21h14.8" fill="none" /><circle cx="32" cy="8" r="2.6" /></g>],
  ["Headphones", <g key=""><path d="M15.5 33C15 18 22 12 32 12s17 6 16.5 21" {...line} strokeWidth="3.4" /><rect x="12" y="29" width="6.5" height="11" rx="3" {...outlined} fill="#e35d5b" /><rect x="45.5" y="29" width="6.5" height="11" rx="3" {...outlined} fill="#e35d5b" /></g>],
  ["Beret", <g key=""><path d="M33 11.5l1.5-4" {...line} /><path d="M14 23c-1-8 9-12.5 20-12 10 .5 18 5 17 11-.7 4-8 4-18 4s-18.5.5-19-3z" {...solid} stroke={paper} strokeWidth="1" /></g>],
];
const extras: [string, React.ReactNode][] = [
  ["None", null],
  ["Glasses", <g key="" {...line} strokeWidth="1.8"><circle cx="25.5" cy="33" r="5.8" /><circle cx="38.5" cy="33" r="5.8" /><path d="M31.3 32.5h1.4M19.7 32l-2.7-1M44.3 32l2.7-1" /></g>],
  ["Shades", <path key="" d="M17 29h30v2h-1c0 5-2.5 7.5-6.5 7.5-4 0-6-3-6.3-6h-2.4c-.3 3-2.3 6-6.3 6-4 0-6.5-2.5-6.5-7.5h-1z" {...solid} />],
  ["Moustache", <path key="" d="M32 38.5c-3-2-7.5-1-9.5 3 3.5 1 7.5.5 9.5-1.5 2 2 6 2.5 9.5 1.5-2-4-6.5-5-9.5-3z" {...solid} />],
  ["Monocle", <g key="" {...line} strokeWidth="1.8"><circle cx="38.5" cy="33" r="5.8" /><path d="M43.5 36c2.5 5 1.5 9 .5 13" strokeWidth="1.2" /></g>],
  ["Blush", <g key="" fill="#e8556d" opacity=".55"><ellipse cx="21.5" cy="39" rx="2.8" ry="1.8" /><ellipse cx="42.5" cy="39" rx="2.8" ry="1.8" /></g>],
];
const names: Record<FacePart, string[]> = { colour: colours.map(([n]) => n), eyes: eyes.map(([n]) => n), mouth: mouths.map(([n]) => n), hair: hair.map(([n]) => n), hat: hats.map(([n]) => n), extra: extras.map(([n]) => n) };
const titles: Record<FacePart, string> = { colour: "Color", eyes: "Eyes", mouth: "Mouth", hair: "Hair", hat: "Hat", extra: "Extras" };

/** Someone's picture. A mask covers the eyes of an imposter once they've been found out. */
export function Face({ look, size = 56, masked }: { look: number; size?: number; masked?: boolean }) {
  const f = readFace(look), colour = colours[f.colour][1];
  return (
    <svg viewBox="4 4 56 56" width={size} height={size} className="block shrink-0 overflow-hidden rounded-full" aria-hidden>
      <rect width="64" height="64" style={{ fill: colour === paper ? "#dfdfdf" : `color-mix(in srgb, ${colour} 32%, #fff)` }} />
      {hair[f.hair][2]}
      <path d="M11 66c0-11 9-15 21-15s21 4 21 15z" {...solid} />
      <ellipse cx="32" cy="34" rx="15.5" ry="17" fill={colour} stroke={ink} strokeWidth="1.8" />
      {!masked && eyes[f.eyes][1]}
      {mouths[f.mouth][1]}
      {hair[f.hair][1]}
      {!masked && extras[f.extra][1]}
      {masked && <><path d="M14 28c7-2.5 13-2 18 .5 5-2.5 11-3 18-.5 0 8-4.5 12-10 12-4.5 0-6-3-8-3s-3.5 3-8 3c-5.5 0-10-4-10-12z" {...solid} /><path d="M20 31.5l8.5 2.5c-2.5 2.5-7.5 2-8.5-2.5zM44 31.5L35.5 34c2.5 2.5 7.5 2 8.5-2.5z" fill={paper} /></>}
      {hats[f.hat][1]}
    </svg>
  );
}

export function FaceEditor({ look: start, onSave, onClose }: { look: number; onSave: (look: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [look, setLook] = useState(start);
  const [part, setPart] = useState<FacePart>("colour");
  const face = readFace(look);
  useEffect(() => { dialog.current!.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()} aria-label="Customize your picture"
      className="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-2xl border border-rule bg-page p-0 text-ink">
      <div className="p-5">
        <div className="flex items-center gap-5">
          <Face look={look} size={112} />
          <div>
            <h2 className="serif text-3xl font-semibold leading-tight">Your picture</h2>
            <button className="mt-2.5 px-4" onClick={() => setLook(Math.floor(Math.random() * looks))}>Surprise me</button>
          </div>
        </div>
        <div className="mt-5 flex justify-between overflow-x-auto sm:justify-start sm:gap-6 border-b border-rule [scrollbar-width:none]" role="group" aria-label="Part to change">
          {(Object.keys(faceParts) as FacePart[]).map((p) => <button key={p} aria-pressed={p === part} onClick={() => setPart(p)} className={`bare shrink-0 rounded-none border-b-2 px-0 pb-2 pt-1 text-[15px] sm:text-base ${p === part ? "border-ink text-ink" : "border-transparent text-mute"}`}>{titles[p]}</button>)}
        </div>
        <div className={`mt-4 grid min-h-[9.5rem] content-start gap-2 ${part === "colour" ? "grid-cols-6" : "grid-cols-4"}`} role="group" aria-label={titles[part]}>
          {names[part].map((name, i) => (
            <button key={name} title={name} aria-label={name} aria-pressed={face[part] === i} onClick={() => setLook(makeFace({ ...face, [part]: i }))}
              className={`bare grid place-items-center rounded-xl px-0 py-1.5 hover:bg-wash ${face[part] === i ? "ring-2 ring-ink" : ""}`}>
              <Face look={makeFace({ ...face, [part]: i })} size={part === "colour" ? 46 : 60} />
            </button>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <button className="go flex-1" onClick={() => { onSave(look); dialog.current!.close(); }}>Save</button>
          <button className="px-6 text-base" onClick={() => dialog.current!.close()}>Cancel</button>
        </div>
      </div>
    </dialog>
  );
}
