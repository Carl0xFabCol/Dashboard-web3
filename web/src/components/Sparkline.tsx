/** Mini gráfico SVG de latencias: barras finas, las fallidas en rojo. */
export function LatencySpark({
  samples,
  width = 92,
  height = 22,
  fluid = false,
}: {
  samples: { ms: number; ok: boolean }[];
  width?: number;
  height?: number;
  /** Ocupa el ancho del contenedor (escala el dibujo de `width` px). */
  fluid?: boolean;
}) {
  if (!samples.length)
    return (
      <div style={{ width: fluid ? '100%' : width, height }} className="rounded bg-ink/[0.03]" />
    );
  const max = Math.max(500, ...samples.map((s) => s.ms));
  const n = 30;
  const bw = width / n;
  const pad = n - samples.length;
  return (
    <svg
      width={fluid ? '100%' : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
      className="block"
    >
      {samples.map((s, i) => {
        const h = s.ok ? Math.max(2, (s.ms / max) * (height - 2)) : height;
        return (
          <rect
            key={i}
            x={(pad + i) * bw + 0.5}
            y={height - h}
            width={Math.max(1, bw - 1.5)}
            height={h}
            rx={1}
            fill={
              s.ok
                ? s.ms > 4000
                  ? 'var(--color-warn)'
                  : 'var(--color-accent)'
                : 'var(--color-critical)'
            }
            opacity={s.ok ? 0.75 : 0.9}
          />
        );
      })}
    </svg>
  );
}

export function LineSpark({
  values,
  color = 'var(--color-accent)',
  width = 96,
  height = 28,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return <div style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map(
    (v, i) =>
      `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`,
  );
  return (
    <svg width={width} height={height} aria-hidden className="block overflow-visible">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
