/** Cambios diarios: variación % para series positivas; diferencia para tasas o saldos. */
export function changes(values: (number | null)[], relative: boolean): (number | null)[] {
  return values.map((v, i) => {
    const p = values[i - 1];
    if (i === 0 || v === null || p === null || p === undefined) return null;
    if (relative) return p > 0 ? v / p - 1 : null;
    return v - p;
  });
}

/** Correlación de Pearson con los pares en los que ambas series tienen dato. */
export function pearson(a: (number | null)[], b: (number | null)[], minPairs = 10): number | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x !== null && y !== null && Number.isFinite(x) && Number.isFinite(y)) {
      xs.push(x);
      ys.push(y);
    }
  }
  const n = xs.length;
  if (n < minPairs) return null;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
