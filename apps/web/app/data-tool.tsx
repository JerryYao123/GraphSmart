"use client";
import { useMemo, useState } from "react";
import { linearRegression, parseNumbers, summarize } from "@graphsmart/data-engine";
import Plot from "./plot";

const format = (n: number) => String(Number(n.toPrecision(6)));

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
      return {
        points, xs, ys, fit,
        curves: [{ color: "#2563eb", fn: (v: number) => fit.slope * v + fit.intercept }],
        view: { xMin: xs.min - padX, xMax: xs.max + padX, yMin: ys.min - padY, yMax: ys.max + padY },
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [xText, yText]);

  return (
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      <div className="space-y-2">
        <label className="block text-sm">x values<textarea rows={3} value={xText} onChange={(e) => setX(e.target.value)} /></label>
        <label className="block text-sm">y values<textarea rows={3} value={yText} onChange={(e) => setY(e.target.value)} /></label>
        {result.fit ? (
          <>
            <p>Best fit: y = {format(result.fit.slope)}x + {format(result.fit.intercept)}</p>
            <p>R² = {format(result.fit.r2)}</p>
            <table className="w-full text-left text-sm">
              <thead><tr><th>Statistic</th><th>x</th><th>y</th></tr></thead>
              <tbody>
                {(["count", "mean", "median", "min", "max", "stdDev"] as const).map((key) => (
                  <tr key={key}>
                    <td>{key === "stdDev" ? "std. dev. (sample)" : key}</td>
                    <td>{format(result.xs[key])}</td>
                    <td>{format(result.ys[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : <p className="text-red-600">{result.error}</p>}
      </div>
      {result.view && <Plot view={result.view} curves={result.curves} dots={result.points} />}
    </div>
  );
}
