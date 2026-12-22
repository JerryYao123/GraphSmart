"use client";
import { useMemo, useState } from "react";
import { linearRegression, parseNumbers, summarize } from "@graphsmart/data-engine";
import { C, curve, fmt, type Shape } from "@graphsmart/shared";
import Stage from "./stage";

export default function DataTool() {
  const [xText, setX] = useState("1, 2, 3, 4, 5");
  const [yText, setY] = useState("2.1, 3.9, 6.2, 7.8, 10.1");

  const result = useMemo(() => {
    try {
      const x = parseNumbers(xText), y = parseNumbers(yText);
      if (x.length !== y.length) throw new Error(`x has ${x.length} values but y has ${y.length}`);
      const points = x.map((value, i) => ({ x: value, y: y[i] }));
      const xs = summarize(x), ys = summarize(y);
      const fit = linearRegression(points);
      const padX = (xs.max - xs.min) * 0.1, padY = (ys.max - ys.min || 1) * 0.1;
      const view = { xMin: xs.min - padX, xMax: xs.max + padX, yMin: ys.min - padY, yMax: ys.max + padY };
      const shapes: Shape[] = [
        curve((v) => fit.slope * v + fit.intercept, view.xMin, view.xMax),
        ...points.map((p): Shape => ({ k: "dot", at: [p.x, p.y], c: C.pink })),
      ];
      return { xs, ys, fit, view, shapes };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [xText, yText]);

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-2xl font-bold md:text-3xl">Data analysis</h2>
        <p className="text-slate-400">Paste two lists to get statistics and a best-fit line.</p>
      </header>
      {result.view && <Stage view={result.view} shapes={result.shapes} />}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2 p-4">
          <label className="block text-sm">x values<textarea rows={3} value={xText} onChange={(e) => setX(e.target.value)} className="field font-mono" /></label>
          <label className="block text-sm">y values<textarea rows={3} value={yText} onChange={(e) => setY(e.target.value)} className="field font-mono" /></label>
        </div>
        <div className="card p-4">
          {result.fit ? (
            <>
              <p className="font-mono text-amber-200">y = {fmt(result.fit.slope, 6)}x + {fmt(result.fit.intercept, 6)}</p>
              <p className="mb-3 font-mono text-slate-400">R² = {fmt(result.fit.r2, 6)}</p>
              <table className="w-full text-left text-sm">
                <thead className="text-slate-400"><tr><th>Statistic</th><th>x</th><th>y</th></tr></thead>
                <tbody className="font-mono">
                  {(["count", "mean", "median", "min", "max", "stdDev"] as const).map((key) => (
                    <tr key={key}>
                      <td>{key === "stdDev" ? "std. dev. (sample)" : key}</td>
                      <td>{fmt(result.xs[key], 6)}</td>
                      <td>{fmt(result.ys[key], 6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : <p className="text-rose-400">{result.error}</p>}
        </div>
      </div>
    </div>
  );
}
