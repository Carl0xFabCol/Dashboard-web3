import { dec } from '../lib/format';
import { k, t } from '../lib/i18n';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { GitCompareArrows } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { longDate, num, shortDate, usd } from '../lib/format';
import { changes, pearson } from '../lib/stats';
import { colorFor, SERIES } from '../lib/status';
import type { Health, HistoryData, HistSeries, HistUnit } from '../lib/types';
import { DatasetCard } from './DatasetCard';
import { MAX_SAVED, savedCompares } from '../lib/savedCompares';

const DAY = 86_400_000;
const MAX = 8;
const RANGES: [number, string][] = [
  [30, k('30 días')],
  [90, k('90 días')],
  [180, k('6 meses')],
  [365, k('1 año')],
];
const CATEGORIES = [
  k('Precio'),
  k('Funding'),
  k('Flujos'),
  k('Volumen'),
  k('On-chain'),
  k('Comisiones'),
  k('Mercado'),
] as const;

/** Combinaciones habituales para empezar con un clic. */
const PRESETS: { id: string; label: string; ids: string[]; range?: number }[] = [
  {
    id: 'funding',
    label: k('Precio y funding'),
    ids: [
      'btc-price',
      'funding-btc-binance',
      'funding-btc-bybit',
      'funding-btc-okx',
      'funding-btc-hyperliquid',
    ],
    range: 90,
  },
  {
    id: 'flujos',
    label: k('Flujos a exchanges'),
    ids: ['btc-price', 'btc-netflow', 'btc-inflow', 'btc-outflow'],
  },
  {
    id: 'volumen',
    label: k('Volumen'),
    ids: ['btc-price', 'btc-vol-spot', 'btc-vol-perp', 'dex-volume'],
  },
  {
    id: 'onchain',
    label: k('Actividad on-chain'),
    ids: ['btc-price', 'btc-txcnt', 'btc-active', 'eth-txcnt'],
  },
  { id: 'comisiones', label: k('Comisiones'), ids: ['eth-price', 'eth-fee', 'btc-fee'] },
  {
    id: 'sentimiento',
    label: k('Sentimiento y liquidez'),
    ids: ['btc-price', 'fear-greed', 'stablecoins'],
  },
];

/** Color fijo por serie (nunca por posición); el funding usa el color de cada exchange. */
const FIXED: Record<string, string> = {
  // El precio es la referencia: color neutro para no confundirlo con ningún exchange.
  'btc-price': 'var(--color-ink)',
  'eth-price': 'var(--color-ink-2)',
  'btc-inflow': SERIES[7],
  'btc-outflow': SERIES[2],
  'btc-netflow': SERIES[6],
  'eth-inflow': SERIES[7],
  'eth-outflow': SERIES[2],
  'eth-netflow': SERIES[6],
  'btc-vol-spot': SERIES[0],
  'btc-vol-perp': SERIES[6],
  'btc-oi': SERIES[2],
  'dex-volume': SERIES[4],
  'btc-txcnt': SERIES[3],
  'eth-txcnt': SERIES[0],
  'btc-active': SERIES[5],
  'eth-active': SERIES[6],
  'btc-fee': SERIES[3],
  'eth-fee': SERIES[4],
  'fear-greed': SERIES[6],
  stablecoins: SERIES[2],
};
export const colorOf = (s: HistSeries) =>
  s.category === 'Funding' ? colorFor(s.entity) : (FIXED[s.id] ?? SERIES[0]);

const fmtUnit =
  (u: HistUnit, axis = false) =>
  (v: number) => {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    switch (u) {
      case 'price':
        return usd(v, { compact: axis || v >= 100_000 });
      case 'funding':
        return `${dec(v, axis ? 3 : 4)} %`;
      case 'usd':
        return usd(v);
      case 'fee':
        return usd(v, { compact: false });
      case 'count':
        return num(v);
      case 'index':
        return String(Math.round(v));
    }
  };
/** Las tasas y saldos se comparan por diferencia diaria; el resto, por variación %. */
const relative = (s: HistSeries) =>
  !(s.unit === 'funding' || s.unit === 'index' || s.id.endsWith('netflow'));

const KEY = 'pulso-comparar';
interface Saved {
  ids: string[];
  range: number;
  mode: 'paneles' | 'base100';
}
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '');
    if (Array.isArray(s.ids)) return s;
  } catch {
    /* valor por defecto */
  }
  return { ids: PRESETS[0].ids, range: 90, mode: 'paneles' };
}

function Tip({ active, payload, label, unitOf }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="cmp-tip glass px-3 py-2 text-[12px] shadow-xl">
      <div className="mb-1 text-ink-2">{longDate(label)}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span className="text-ink-2">{p.name}</span>
          <span className="num ml-auto pl-3 text-ink">{unitOf(p.dataKey)(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

const AXIS = {
  stroke: 'var(--color-ink-3)',
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

function Compare({ data: raw }: { data: HistoryData }) {
  // Copias traducidas: las etiquetas llegan del servidor en español.
  const data = useMemo<HistoryData>(
    () => ({
      ...raw,
      series: raw.series.map((s) => ({ ...s, label: t(s.label), panelLabel: t(s.panelLabel) })),
      missing: raw.missing.map((m) => ({ ...m, label: t(m.label), reason: t(m.reason) })),
    }),
    [raw],
  );
  const [state, setState] = useState<Saved>(load);
  const [picking, setPicking] = useState(false);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);

  const byId = useMemo(() => new Map(data.series.map((s) => [s.id, s])), [data]);
  const selected = data.series.filter((s) => state.ids.includes(s.id));
  const cutoff = Date.now() - state.range * DAY;

  // Filas por día con todas las series elegidas (mismo eje X en todos los paneles).
  const rows = useMemo(() => {
    const m = new Map<number, Record<string, number>>();
    for (const s of selected)
      for (const [t, v] of s.points) {
        if (t < cutoff) continue;
        const r = m.get(t) ?? { t };
        r[s.id] = v;
        m.set(t, r);
      }
    return [...m.values()].sort((a, b) => a.t - b.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, state.ids.join(), state.range]);

  const toggle = (id: string) =>
    setState((s) => ({
      ...s,
      ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id].slice(-MAX),
    }));

  const panels: { key: string; label: string; unit: HistUnit; series: HistSeries[] }[] = [];
  for (const s of selected) {
    const p = panels.find((x) => x.key === s.panel);
    if (p) p.series.push(s);
    else panels.push({ key: s.panel, label: s.panelLabel, unit: s.unit, series: [s] });
  }

  const ref =
    selected.find((s) => s.id === 'btc-price') ?? selected.find((s) => s.unit === 'price');
  const col = (id: string) => rows.map((r) => (r[id] ?? null) as number | null);
  const corr = (s: HistSeries) => {
    if (!ref || s.id === ref.id) return null;
    return pearson(changes(col(ref.id), true), changes(col(s.id), relative(s)));
  };

  // Modo base 100: solo series siempre positivas, reescaladas al primer día visible.
  const rebased = useMemo(() => {
    if (state.mode !== 'base100') return null;
    const ok = selected.filter((s) => rows.every((r) => r[s.id] === undefined || r[s.id] > 0));
    const first = Object.fromEntries(
      ok.map((s) => [s.id, rows.find((r) => r[s.id] !== undefined)?.[s.id]]),
    );
    return {
      ok,
      skipped: selected.filter((s) => !ok.includes(s)),
      rows: rows.map((r) => {
        const o: Record<string, number> = { t: r.t };
        for (const s of ok)
          if (r[s.id] !== undefined && first[s.id]) o[s.id] = (r[s.id] / first[s.id]!) * 100;
        return o;
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, state.mode]);

  const unitOf = (id: string) =>
    state.mode === 'base100' ? (v: number) => dec(v, 1) : fmtUnit(byId.get(id)?.unit ?? 'usd');
  const fundingShort = state.range > 90 && selected.some((s) => s.category === 'Funding');
  const oiShort = state.range > 30 && selected.some((s) => s.id === 'btc-oi');

  return (
    <div className="cmp">
      <div className="cmp-controls">
        <div className="cmp-presets" role="group" aria-label={t('Combinaciones')}>
          {PRESETS.map((p) => {
            const on =
              p.ids.every((id) => state.ids.includes(id)) && p.ids.length === state.ids.length;
            return (
              <button
                key={p.id}
                aria-pressed={on}
                onClick={() => setState((s) => ({ ...s, ids: p.ids, range: p.range ?? s.range }))}
              >
                {t(p.label)}
              </button>
            );
          })}
        </div>
        <div className="cmp-right">
          <div className="seg" role="tablist" aria-label={t('Periodo')}>
            {RANGES.map(([d, label]) => (
              <button
                key={d}
                role="tab"
                aria-selected={state.range === d}
                onClick={() => setState((s) => ({ ...s, range: d }))}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <div className="seg" role="tablist" aria-label={t('Modo')}>
            <button
              role="tab"
              aria-selected={state.mode === 'paneles'}
              onClick={() => setState((s) => ({ ...s, mode: 'paneles' }))}
            >
              {t('Paneles')}
            </button>
            <button
              role="tab"
              aria-selected={state.mode === 'base100'}
              onClick={() => setState((s) => ({ ...s, mode: 'base100' }))}
            >
              {t('Base 100')}
            </button>
          </div>
        </div>
      </div>

      <div className="cmp-selected">
        <span className="cmp-cat">{t('En pantalla')}</span>
        <div className="cmp-chips">
          {selected.map((s) => (
            <button
              key={s.id}
              className="cmp-chip"
              aria-pressed
              onClick={() => toggle(s.id)}
              title={t('Quitar {x}', { x: s.label })}
            >
              <i style={{ background: colorOf(s) }} />
              {s.label}
              <span aria-hidden className="cmp-x">
                ×
              </span>
            </button>
          ))}
          <button className="cmp-add" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
            {picking ? t('Cerrar') : t('Añadir series')}
          </button>
        </div>
      </div>

      <SavedRow state={state} apply={(s) => setState(s)} />

      {picking && (
        <div className="cmp-picker">
          {CATEGORIES.map((cat) => {
            const items = data.series.filter((s) => s.category === cat);
            const lost = data.missing.filter(
              (m) => !items.some((s) => s.id === m.id) && categoryOfMissing(m.id) === cat,
            );
            if (!items.length && !lost.length) return null;
            return (
              <div key={cat} className="cmp-group">
                <span className="cmp-cat">{t(cat)}</span>
                <div className="cmp-chips">
                  {items.map((s) => {
                    const on = state.ids.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        className="cmp-chip"
                        aria-pressed={on}
                        onClick={() => toggle(s.id)}
                        title={
                          !on && selected.length >= MAX
                            ? t('Máximo {n} series: al añadir esta se quita la más antigua', {
                                n: MAX,
                              })
                            : s.label
                        }
                      >
                        <i style={{ background: colorOf(s) }} />
                        {s.label}
                      </button>
                    );
                  })}
                  {lost.map((m) => (
                    <button
                      key={m.id}
                      className="cmp-chip"
                      disabled
                      title={t('{a}: {b}', { a: m.label, b: m.reason })}
                    >
                      {t('{x} (sin datos)', { x: m.label })}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!selected.length ? (
        <p className="cmp-empty">
          {t('Elige una o más series arriba, o empieza por una combinación.')}
        </p>
      ) : rebased ? (
        <div className="cmp-panel">
          <div className="cmp-phead">
            <h4>{t('Todas las series en base 100 (día inicial = 100)')}</h4>
            <Legend series={rebased.ok} color={colorOf} />
          </div>
          <div className="cmp-chart" style={{ height: 340 }}>
            <ResponsiveContainer>
              <LineChart data={rebased.rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" {...AXIS} tickFormatter={shortDate} minTickGap={40} />
                <YAxis
                  {...AXIS}
                  width={56}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => String(Math.round(v))}
                />
                <ReferenceLine y={100} stroke="var(--color-ink-3)" strokeDasharray="3 3" />
                <Tooltip content={<Tip unitOf={unitOf} />} />
                {rebased.ok.map((s) => (
                  <Line
                    key={s.id}
                    dataKey={s.id}
                    name={s.label}
                    stroke={colorOf(s)}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          {rebased.skipped.length > 0 && (
            <p className="cmp-note">
              {t(
                'Fuera de este modo porque tienen valores negativos o cero: {x}. Míralas en Paneles.',
                {
                  x: rebased.skipped.map((s) => s.label).join(', '),
                },
              )}
            </p>
          )}
        </div>
      ) : (
        <div className="cmp-panels">
          {panels.map((p, i) => {
            const last = i === panels.length - 1;
            const zero = p.unit === 'funding' || p.key.endsWith('netflow');
            return (
              <div key={p.key} className="cmp-panel">
                <div className="cmp-phead">
                  <h4>{p.label}</h4>
                  {p.series.length > 1 ? (
                    <Legend series={p.series} color={colorOf} corr={corr} />
                  ) : (
                    corr(p.series[0]) !== null && <R c={corr(p.series[0])!} />
                  )}
                </div>
                <div className="cmp-chart" style={{ height: p.unit === 'price' ? 190 : 150 }}>
                  <ResponsiveContainer>
                    <LineChart
                      data={rows}
                      syncId="comparar"
                      margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--color-line)"
                        strokeDasharray="2 4"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="t"
                        {...AXIS}
                        tickFormatter={shortDate}
                        minTickGap={40}
                        hide={!last}
                      />
                      <YAxis
                        {...AXIS}
                        width={64}
                        domain={['auto', 'auto']}
                        tickFormatter={fmtUnit(p.unit, true)}
                      />
                      {zero && <ReferenceLine y={0} stroke="var(--color-ink-3)" />}
                      <Tooltip content={<Tip unitOf={unitOf} />} />
                      {p.series.map((s) => (
                        <Line
                          key={s.id}
                          dataKey={s.id}
                          name={s.label}
                          stroke={colorOf(s)}
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                          connectNulls
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {ref && state.mode === 'paneles' && selected.length > 1 && (
        <p className="cmp-note">
          {t(
            'r es la correlación de los cambios diarios con el {x} en el periodo elegido: cerca de +1 se mueven juntos, cerca de −1 al revés, cerca de 0 sin relación. No implica causalidad.',
            { x: ref.label.replace('Precio', 'precio') },
          )}
        </p>
      )}
      {(fundingShort || oiShort) && state.mode === 'paneles' && (
        <p className="cmp-note">
          {fundingShort &&
            t('El funding histórico cubre los últimos 90 días (OKX no guarda más).') + ' '}
          {oiShort && t('El interés abierto histórico de Binance solo llega a 30 días.')}
        </p>
      )}
    </div>
  );
}

/** Comparaciones guardadas con nombre (se sincronizan con la cuenta). */
function SavedRow({ state, apply }: { state: Saved; apply: (s: Saved) => void }) {
  const saved = savedCompares.use();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const sameAs = (x: Saved) =>
    x.range === state.range && x.mode === state.mode && x.ids.join() === state.ids.join();
  const save = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    savedCompares.set((list) =>
      [{ name: n, ...state }, ...list.filter((x) => x.name !== n)].slice(0, MAX_SAVED),
    );
    setName('');
    setNaming(false);
  };
  if (!saved.length && !state.ids.length) return null;
  return (
    <div className="cmp-selected">
      <span className="cmp-cat">{t('Guardadas')}</span>
      <div className="cmp-chips">
        {saved.map((x) => (
          <span key={x.name} className="cmp-chip cmp-saved" data-on={sameAs(x) || undefined}>
            <button onClick={() => apply({ ids: x.ids, range: x.range, mode: x.mode })}>
              {x.name}
            </button>
            <button
              className="cmp-x"
              aria-label={t('Borrar {x}', { x: x.name })}
              onClick={() => savedCompares.set((list) => list.filter((y) => y.name !== x.name))}
            >
              ×
            </button>
          </span>
        ))}
        {naming ? (
          <form onSubmit={save} className="flex items-center gap-1.5">
            <input
              autoFocus
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setNaming(false)}
              placeholder={t('Nombre')}
              aria-label={t('Nombre de la comparación')}
              className="field h-7 w-40"
            />
            <button type="submit" className="cmp-add">
              {t('Guardar')}
            </button>
          </form>
        ) : (
          state.ids.length > 0 &&
          !saved.some(sameAs) && (
            <button className="cmp-add" onClick={() => setNaming(true)}>
              {t('Guardar esta comparación')}
            </button>
          )
        )}
      </div>
    </div>
  );
}

function categoryOfMissing(id: string) {
  if (id.includes('price')) return 'Precio';
  if (id.startsWith('funding')) return 'Funding';
  if (/flow/.test(id)) return 'Flujos';
  if (/vol|oi|dex/.test(id)) return 'Volumen';
  if (/fee/.test(id)) return 'Comisiones';
  if (/txcnt|active|transfer/.test(id)) return 'On-chain';
  return 'Mercado';
}

function Legend({
  series,
  color,
  corr,
}: {
  series: HistSeries[];
  color: (s: HistSeries, i: number) => string;
  corr?: (s: HistSeries) => number | null;
}) {
  return (
    <ul className="cmp-legend">
      {series.map((s, i) => {
        const c = corr?.(s) ?? null;
        return (
          <li key={s.id}>
            <i style={{ background: color(s, i) }} />
            {s.label.replace(/^Funding (BTC|ETH) /, '')}
            {c !== null && <R c={c} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Correlación con el precio de referencia, con su explicación al pasar el cursor. */
function R({ c }: { c: number }) {
  return (
    <span
      className="cmp-r num"
      title={t(
        'Correlación de Pearson de los cambios diarios con el precio de referencia (de −1 a +1). No implica causalidad.',
      )}
    >
      r {c >= 0 ? '+' : '−'}
      {dec(Math.abs(c), 2)}
    </span>
  );
}

/** Bloque "Comparar en el tiempo": mismo contenido en los tres diseños. */
export function CompareCard({ health, now }: { health: Health | null; now: number }) {
  return (
    <DatasetCard<HistoryData>
      dataset="history"
      title={t('Comparar en el tiempo')}
      subtitle={t(
        'Elige series y compáralas día a día. Cada panel tiene su propia escala; el cursor se mueve a la vez en todos. Base 100 superpone las series partiendo del mismo punto.',
      )}
      icon={<GitCompareArrows size={16} />}
      health={health}
      now={now}
      className="cmp-card"
      skeletonHeight={420}
    >
      {(d) => <Compare data={d} />}
    </DatasetCard>
  );
}
