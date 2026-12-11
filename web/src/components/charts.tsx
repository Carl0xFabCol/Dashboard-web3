import { getLang, locale, t } from '../lib/i18n';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usd, num, shortDate } from '../lib/format';

const AXIS = {
  stroke: 'var(--color-ink-3)',
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;
const GRID = { stroke: 'var(--color-line)', strokeDasharray: '2 4', vertical: false } as const;

export function ChartTooltip({ active, payload, label, fmt = usd, labelFmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass px-3 py-2 text-[12px] shadow-xl">
      <div className="mb-1 text-ink-2">{labelFmt ? labelFmt(label) : label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-sm"
            style={{ background: p.color ?? p.payload?.fill }}
          />
          <span className="text-ink-2">{p.name}</span>
          <span className="num ml-auto pl-3 text-ink">{fmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Barras horizontales ordenadas: una sola serie, sin leyenda. */
export function HBars({
  data,
  valueKey,
  labelKey,
  color = 'var(--color-s1)',
  fmt = usd,
  height,
  name = 'Valor',
}: {
  data: Record<string, any>[];
  valueKey: string;
  labelKey: string;
  color?: string;
  fmt?: (v: number) => string;
  height?: number;
  name?: string;
}) {
  const h = height ?? Math.max(160, data.length * 26 + 20);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 56, top: 4, bottom: 4 }}
        barCategoryGap={4}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey={labelKey}
          width={110}
          {...AXIS}
          tick={{ fill: 'var(--color-ink-2)', fontSize: 12 }}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
          content={<ChartTooltip fmt={fmt} />}
        />
        <Bar
          isAnimationActive={false}
          dataKey={valueKey}
          name={name}
          fill={color}
          radius={[0, 4, 4, 0]}
          maxBarSize={16}
          label={{
            position: 'right',
            formatter: (v: any) => fmt(Number(v)),
            fill: 'var(--color-ink-2)',
            fontSize: 11,
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Barras agrupadas por categoría para 2-3 medidas en la misma unidad. */
export function GroupedBars({
  data,
  labelKey,
  series,
  fmt = usd,
  height = 240,
}: {
  data: Record<string, any>[];
  labelKey: string;
  series: { key: string; name: string; color: string }[];
  fmt?: (v: number) => string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} barGap={2}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={labelKey} {...AXIS} tick={{ fill: 'var(--color-ink-2)', fontSize: 12 }} />
        <YAxis {...AXIS} tickFormatter={(v) => fmt(v)} width={64} />
        <Tooltip
          isAnimationActive={false}
          cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
          content={<ChartTooltip fmt={fmt} />}
        />
        <Legend
          iconType="square"
          iconSize={9}
          wrapperStyle={{ fontSize: 12, color: 'var(--color-ink-2)' }}
        />
        {series.map((s) => (
          <Bar
            isAnimationActive={false}
            key={s.key}
            dataKey={s.key}
            name={s.name}
            fill={s.color}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Flujos de exchange: entradas hacia arriba, salidas hacia abajo, neto como línea.
 * Un solo eje en USD; el neto usa la paleta divergente (rojo = entra a exchanges).
 */
export function FlowsChart({
  data,
  height = 240,
}: {
  data: { t: number; inflow: number | null; outflow: number | null; net: number | null }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart
        data={data}
        margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
        stackOffset="sign"
        barCategoryGap={2}
      >
        <CartesianGrid {...GRID} />
        <XAxis dataKey="t" {...AXIS} tickFormatter={shortDate} minTickGap={28} />
        <YAxis {...AXIS} tickFormatter={(v) => usd(v)} width={64} />
        <ReferenceLine y={0} stroke="var(--color-ink-3)" />
        <Tooltip
          isAnimationActive={false}
          content={
            <ChartTooltip labelFmt={(t: number) => new Date(t).toLocaleDateString(locale())} />
          }
          cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
        />
        <Legend
          iconType="square"
          iconSize={9}
          wrapperStyle={{ fontSize: 12, color: 'var(--color-ink-2)' }}
        />
        <Bar
          isAnimationActive={false}
          dataKey="inflow"
          name={t('Depósitos (entradas)')}
          stackId="f"
          fill="var(--color-s8)"
          fillOpacity={0.55}
          radius={[3, 3, 0, 0]}
        />
        <Bar
          isAnimationActive={false}
          dataKey="outflow"
          name={t('Retiradas (salidas)')}
          stackId="f"
          fill="var(--color-s1)"
          fillOpacity={0.55}
          radius={[3, 3, 0, 0]}
        />
        <Line
          isAnimationActive={false}
          dataKey="net"
          name={t('Neto')}
          type="monotone"
          stroke="var(--color-ink)"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ColoredHBars({
  data,
  fmt = num,
  height,
}: {
  data: { label: string; value: number; color: string }[];
  fmt?: (v: number) => string;
  height?: number;
}) {
  const h = height ?? Math.max(160, data.length * 26 + 20);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 56, top: 4, bottom: 4 }}>
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="label"
          width={96}
          {...AXIS}
          tick={{ fill: 'var(--color-ink-2)', fontSize: 12 }}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
          content={<ChartTooltip fmt={fmt} />}
        />
        <Bar
          isAnimationActive={false}
          dataKey="value"
          name={t('Valor')}
          radius={[0, 4, 4, 0]}
          maxBarSize={16}
          label={{
            position: 'right',
            formatter: (v: any) => fmt(Number(v)),
            fill: 'var(--color-ink-2)',
            fontSize: 11,
          }}
        >
          {data.map((d) => (
            <Cell key={d.label} fill={d.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Indicador semicircular del Fear & Greed (0-100). */
/** La API devuelve la clasificación en inglés. */
const FG_ES: Record<string, string> = {
  'Extreme Fear': 'Miedo extremo',
  Fear: 'Miedo',
  Neutral: 'Neutral',
  Greed: 'Codicia',
  'Extreme Greed': 'Codicia extrema',
};
export const fgLabel = (l: string) => (getLang() === 'es' ? (FG_ES[l] ?? l) : l);

export function Gauge({ value, label: raw }: { value: number; label: string }) {
  const label = fgLabel(raw);
  const angle = Math.PI * (1 - value / 100);
  const r = 70;
  const cx = 90;
  const cy = 86;
  const x = cx + r * Math.cos(angle);
  const y = cy - r * Math.sin(angle);
  const color =
    value < 25
      ? '#dc3c3d'
      : value < 45
        ? '#f18a59'
        : value < 55
          ? '#9aa7c2'
          : value < 75
            ? '#00a888'
            : '#0aac23';
  return (
    <svg
      viewBox="0 0 180 100"
      className="w-full max-w-[220px]"
      role="img"
      aria-label={t('Miedo y codicia {v}: {l}', { v: value, l: label })}
    >
      <defs>
        <linearGradient id="fg" x1="0" x2="1">
          <stop offset="0" stopColor="#dc3c3d" />
          <stop offset="0.5" stopColor="#64708a" />
          <stop offset="1" stopColor="#0aac23" />
        </linearGradient>
      </defs>
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="url(#fg)"
        strokeWidth={10}
        strokeLinecap="round"
        opacity={0.35}
      />
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${x} ${y}`}
        fill="none"
        stroke={color}
        strokeWidth={10}
        strokeLinecap="round"
      />
      <circle cx={x} cy={y} r={7} fill={color} stroke="var(--color-panel)" strokeWidth={2} />
      <text
        x={cx}
        y={cy - 12}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        fill="var(--color-ink)"
        className="num"
      >
        {value}
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" fontSize={11} fill="var(--color-ink-2)">
        {label}
      </text>
    </svg>
  );
}
