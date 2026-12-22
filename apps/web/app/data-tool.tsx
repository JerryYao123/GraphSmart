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
        curve((v) => fit.slope * v + fit.intercept, view.xMin, view.xMax, C.ink),
        ...points.map((p): Shape => ({ k: "dot", at: [p.x, p.y], c: C.red, r: 5.5 })),
      ];
      return { xs, ys, fit, view, shapes };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [xText, yText]);

  return (
    <article className="rise py-8">
      <header>
        <p className="label">Data</p>
        <h1 className="mt-2 font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">Find the trend</h1>
        <p className="mt-3 max-w-2xl font-serif text-lg leading-snug text-mute md:text-xl">Paste two lists of numbers to get summary statistics and a line of best fit.</p>
      </header>

      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <figure>
          {result.view
            ? <Stage view={result.view} shapes={result.shapes} />
            : <p className="crop grid h-72 place-items-center px-6 text-center font-serif text-xl text-red-700">{result.error}</p>}
          <figcaption className="label mt-2">Scatter plot with least-squares line</figcaption>
        </figure>

        <aside className="space-y-8">
          <section>
            <h2 className="kicker">Your data</h2>
            <label className="label mt-3 block">x values<textarea rows={3} value={xText} onChange={(e) => setX(e.target.value)} className="field mt-1 text-sm! normal-case tracking-normal text-ink" /></label>
            <label className="label mt-3 block">y values<textarea rows={3} value={yText} onChange={(e) => setY(e.target.value)} className="field mt-1 text-sm! normal-case tracking-normal text-ink" /></label>
          </section>

          {result.fit && (
            <>
              <section>
                <h2 className="kicker">Best fit</h2>
                <p className="mt-3 font-serif text-2xl leading-tight tabular-nums lining-nums">y = {fmt(result.fit.slope, 5)}x + {fmt(result.fit.intercept, 5)}</p>
                <p className="mt-1 font-mono text-xs text-mute">R² = {fmt(result.fit.r2, 6)}</p>
              </section>
              <section>
                <h2 className="kicker">Summary</h2>
                <table className="mt-2 w-full text-left text-sm">
                  <thead><tr className="label"><th className="py-2 font-normal">Statistic</th><th className="font-normal">x</th><th className="font-normal">y</th></tr></thead>
                  <tbody>
                    {(["count", "mean", "median", "min", "max", "stdDev"] as const).map((key) => (
                      <tr key={key} className="border-t border-rule">
                        <td className="py-2">{key === "stdDev" ? "Std. dev. (sample)" : key[0].toUpperCase() + key.slice(1)}</td>
                        <td className="font-mono text-xs tabular-nums">{fmt(result.xs[key], 6)}</td>
                        <td className="font-mono text-xs tabular-nums">{fmt(result.ys[key], 6)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          )}
        </aside>
      </div>
    </article>
  );
}
