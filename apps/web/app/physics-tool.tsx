"use client";
import { useMemo, useState } from "react";
import { projectile } from "@graphsmart/physics-engine";
import Plot from "./plot";

const fields = { speed: "Launch speed (m/s)", angle: "Angle (degrees)", height: "Starting height (m)", gravity: "Gravity (m/s²)" };
type Field = keyof typeof fields;

export default function PhysicsTool() {
  const [input, setInput] = useState<Record<Field, string>>({ speed: "20", angle: "45", height: "0", gravity: "9.81" });

  const result = useMemo(() => {
    try {
      const value = (k: Field) => (input[k].trim() ? Number(input[k]) : NaN);
      const motion = projectile({ speed: value("speed"), angle: value("angle"), height: value("height"), gravity: value("gravity") });
      const path = Array.from({ length: 101 }, (_, i) => motion.position((motion.flightTime * i) / 100));
      // Equal room on both axes, so the path keeps a recognisable shape
      const span = Math.max(motion.range, motion.maxHeight, 1) * 1.1;
      return {
        motion,
        curves: [{ color: "#2563eb", points: path }],
        view: { xMin: -span * 0.05, xMax: span, yMin: -span * 0.05, yMax: Math.max(motion.maxHeight, 1) * 1.2 },
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [input]);

  return (
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      <div className="space-y-2">
        <h2 className="font-semibold">Projectile motion (no air resistance)</h2>
        {(Object.keys(fields) as Field[]).map((key) => (
          <label key={key} className="block text-sm">
            {fields[key]}
            <input type="number" step="any" value={input[key]} onChange={(e) => setInput({ ...input, [key]: e.target.value })} />
          </label>
        ))}
        {result.motion ? (
          <dl className="grid grid-cols-2 gap-1 pt-2">
            <dt>Flight time</dt><dd>{result.motion.flightTime.toFixed(2)} s</dd>
            <dt>Range</dt><dd>{result.motion.range.toFixed(2)} m</dd>
            <dt>Max height</dt><dd>{result.motion.maxHeight.toFixed(2)} m</dd>
          </dl>
        ) : <p className="text-red-600">{result.error}</p>}
      </div>
      {result.view && <Plot view={result.view} curves={result.curves} />}
    </div>
  );
}
