export interface Point { x: number; y: number }

export function parseNumbers(text: string): number[] {
  return text.split(/[\s,;]+/).filter(Boolean).map((token) => {
    const n = Number(token);
    if (!Number.isFinite(n)) throw new Error(`"${token}" is not a number`);
    return n;
  });
}

export function summarize(values: number[]) {
  const n = values.length;
  if (!n) throw new Error("Enter at least one number");
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const mid = Math.floor(n / 2);
  const median = n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  // Sample standard deviation (n - 1)
  const stdDev = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : 0;
  return { count: n, mean, median, min: sorted[0], max: sorted[n - 1], stdDev };
}

export function linearRegression(points: Point[]) {
  if (points.length < 2) throw new Error("Need at least two points");
  const mx = points.reduce((a, p) => a + p.x, 0) / points.length;
  const my = points.reduce((a, p) => a + p.y, 0) / points.length;
  let sxx = 0, sxy = 0, syy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) throw new Error("The x values must not all be the same");
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy) };
}
