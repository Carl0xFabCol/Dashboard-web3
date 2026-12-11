import { useState } from 'react';
import { Activity, ExternalLink, Landmark, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { k, locale, t } from '../lib/i18n';
import { num, pct, shortDate, usd } from '../lib/format';
import type { ChainsData, EtfData, Health, ProtocolRow, ProtocolsData } from '../lib/types';
import { DatasetCard } from './DatasetCard';
import { ChartTooltip } from './charts';

interface P {
  health: Health | null;
  now: number;
}

const AXIS = {
  stroke: 'var(--color-ink-3)',
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;
/** Signo con color de polaridad: entradas a la izquierda del cero, salidas a la derecha. */
const IN = 'var(--color-s3)';
const OUT = 'var(--color-s2)';
const signed = (v: number | null) =>
  v === null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${usd(Math.abs(v))}`;

// ------------------------------------------------------------------ ETF

export function EtfCard({ health, now }: P) {
  const [sel, setSel] = useState('BTC');
  return (
    <DatasetCard<EtfData>
      dataset="etf"
      title={t('Flujos de los ETF al contado')}
      subtitle={t(
        'Entradas netas diarias de dinero en los ETF de cada criptomoneda (últimos 30 días).',
      )}
      icon={<Landmark size={16} />}
      health={health}
      now={now}
      className="xl:col-span-3"
    >
      {(d) => {
        const asset = d.assets.find((a) => a.symbol === sel) ?? d.assets[0];
        return (
          <div className="flex flex-col gap-4">
            <div className="etf-tiles">
              {d.assets.map((a) => (
                <button
                  key={a.symbol}
                  className="etf-tile"
                  aria-pressed={a.symbol === asset?.symbol}
                  onClick={() => setSel(a.symbol)}
                >
                  <span className="etf-sym">{a.symbol}</span>
                  <span
                    className="num etf-big"
                    style={{ color: (a.lastNetFlowUsd ?? 0) >= 0 ? IN : OUT }}
                  >
                    {signed(a.lastNetFlowUsd)}
                  </span>
                  <span className="etf-sub">
                    {t('7 d {a} · 30 d {b}', { a: signed(a.net7dUsd), b: signed(a.net30dUsd) })}
                  </span>
                </button>
              ))}
            </div>
            {asset && (
              <div>
                <h4 className="mb-1 text-[13px] font-medium">
                  {t('Flujo neto diario de los ETF de {x}', { x: asset.symbol })}
                </h4>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={asset.days}
                    margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
                    barCategoryGap={2}
                  >
                    <CartesianGrid
                      stroke="color-mix(in srgb, var(--color-ink) 6%, transparent)"
                      vertical={false}
                    />
                    <XAxis dataKey="t" {...AXIS} tickFormatter={shortDate} minTickGap={28} />
                    <YAxis {...AXIS} tickFormatter={(v) => usd(v)} width={64} />
                    <ReferenceLine y={0} stroke="var(--color-ink-3)" />
                    <Tooltip
                      isAnimationActive={false}
                      cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
                      content={
                        <ChartTooltip
                          labelFmt={(x: number) => new Date(x).toLocaleDateString(locale())}
                        />
                      }
                    />
                    <Bar
                      dataKey="v"
                      name={t('Flujo neto')}
                      isAnimationActive={false}
                      radius={[3, 3, 3, 3]}
                    >
                      {asset.days.map((x) => (
                        <Cell key={x.t} fill={x.v >= 0 ? IN : OUT} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <p className="mt-1 text-[11px] text-ink-3">
                  <i className="etf-key" style={{ background: IN }} /> {t('entradas')}{' '}
                  <i className="etf-key" style={{ background: OUT }} /> {t('salidas')}
                </p>
              </div>
            )}
            {d.others.length > 0 && (
              <div className="text-[12px]">
                <span className="text-ink-3">{t('Otros ETF, último día:')}</span>{' '}
                {d.others.map((o, i) => (
                  <span key={o.symbol} className="num">
                    {i > 0 && ', '}
                    {o.symbol}{' '}
                    <span style={{ color: o.netFlowUsd >= 0 ? IN : OUT }}>
                      {signed(o.netFlowUsd)}
                    </span>
                  </span>
                ))}
              </div>
            )}
            <a
              href="https://cryptoetf.today"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 self-start text-[11px] text-ink-3 hover:text-ink"
            >
              {t('Datos de ETF: cryptoetf.today')} <ExternalLink size={11} />
            </a>
          </div>
        );
      }}
    </DatasetCard>
  );
}

// ------------------------------------------------------------------ Actividad por cadena

type ChainSort = 'fees' | 'dex' | 'tvl' | 'stables';
const CHAIN_COLS: {
  id: ChainSort;
  label: string;
  key: 'fees24hUsd' | 'dexVolume24hUsd' | 'tvlUsd' | 'stablecoinsUsd';
}[] = [
  { id: 'fees', label: k('Comisiones 24 h'), key: 'fees24hUsd' },
  { id: 'dex', label: k('Volumen DEX 24 h'), key: 'dexVolume24hUsd' },
  { id: 'tvl', label: k('TVL'), key: 'tvlUsd' },
  { id: 'stables', label: k('Stablecoins'), key: 'stablecoinsUsd' },
];

export function ChainActivityCard({ health, now }: P) {
  const [sort, setSort] = useState<ChainSort>('fees');
  const col = CHAIN_COLS.find((c) => c.id === sort)!;
  return (
    <DatasetCard<ChainsData>
      dataset="chains"
      title={t('Actividad de las principales blockchains')}
      subtitle={t(
        'Comisiones pagadas, volumen DEX, valor bloqueado y stablecoins de cada cadena (DefiLlama). Transacciones de Solana desde su RPC público.',
      )}
      icon={<Activity size={16} />}
      health={health}
      now={now}
      className="xl:col-span-3"
    >
      {(d) => {
        const rows = [...d.chains].sort((a, b) => (b[col.key] ?? -1) - (a[col.key] ?? -1));
        const max = Math.max(1, ...rows.map((r) => r[col.key] ?? 0));
        return (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-ink-3">
                <tr>
                  <th className="py-1 text-left font-normal">{t('Cadena')}</th>
                  {CHAIN_COLS.map((c) => (
                    <th
                      key={c.id}
                      className="py-1 text-right font-normal"
                      aria-sort={sort === c.id ? 'descending' : undefined}
                    >
                      <button
                        onClick={() => setSort(c.id)}
                        className={sort === c.id ? 'font-semibold text-ink' : 'hover:text-ink'}
                      >
                        {t(c.label)}
                        {sort === c.id ? ' ↓' : ''}
                      </button>
                    </th>
                  ))}
                  <th className="py-1 text-right font-normal">{t('Tx/día')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.chain} className="border-t border-line/60">
                    <td className="py-1.5">
                      <div className="flex items-center gap-2">
                        <span className="min-w-[96px]">{c.chain}</span>
                        <span className="chain-bar" aria-hidden>
                          <i style={{ width: `${((c[col.key] ?? 0) / max) * 100}%` }} />
                        </span>
                      </div>
                    </td>
                    {CHAIN_COLS.map((x) => (
                      <td
                        key={x.id}
                        className={`num py-1.5 text-right ${x.id === sort ? 'text-ink' : 'text-ink-2'}`}
                      >
                        {usd(c[x.key])}
                      </td>
                    ))}
                    <td className="num py-1.5 text-right text-ink-2">
                      {c.txPerDay === null ? '—' : num(c.txPerDay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-ink-3">
              {t(
                'Las transacciones y direcciones activas de Base y otras L2 están en Contratos; para el resto de cadenas no hay fuente gratuita fiable.',
              )}
            </p>
          </div>
        );
      }}
    </DatasetCard>
  );
}

// ------------------------------------------------------------------ Ranking de protocolos

type ProtoSort = 'fees' | 'revenue' | 'tvl' | 'volume';
const PROTO_COLS: { id: ProtoSort; label: string; key: keyof ProtocolRow }[] = [
  { id: 'fees', label: k('Comisiones 24 h'), key: 'fees24hUsd' },
  { id: 'revenue', label: k('Ingresos 24 h'), key: 'revenue24hUsd' },
  { id: 'tvl', label: k('TVL'), key: 'tvlUsd' },
  { id: 'volume', label: k('Volumen 24 h'), key: 'volume24hUsd' },
];
const PAGE = 15;

export function ProtocolsCard({ health, now }: P) {
  const [sort, setSort] = useState<ProtoSort>('fees');
  const [cat, setCat] = useState('');
  const [all, setAll] = useState(false);
  const col = PROTO_COLS.find((c) => c.id === sort)!;
  return (
    <DatasetCard<ProtocolsData>
      dataset="protocols"
      title={t('Ranking de protocolos')}
      subtitle={t(
        'Los protocolos con más actividad, por comisiones que pagan sus usuarios en 24 h. Ordena por otra métrica pulsando su columna (DefiLlama).',
      )}
      icon={<Trophy size={16} />}
      health={health}
      now={now}
      className="xl:col-span-3"
    >
      {(d) => {
        const cats = [...new Set(d.protocols.map((p) => p.category).filter(Boolean))].sort();
        const val = (p: ProtocolRow) => (p[col.key] as number | null) ?? -1;
        const rows = d.protocols
          .filter((p) => !cat || p.category === cat)
          .sort((a, b) => val(b) - val(a));
        const shown = all ? rows : rows.slice(0, PAGE);
        return (
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-2 self-start text-[12px] text-ink-2">
              {t('Categoría')}
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="field h-7 py-0 text-[12px]"
              >
                <option value="">{t('Todas')}</option>
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="text-ink-3">
                  <tr>
                    <th className="w-8 py-1 text-right font-normal">#</th>
                    <th className="py-1 pl-3 text-left font-normal">{t('Protocolo')}</th>
                    <th className="py-1 text-left font-normal">{t('Categoría')}</th>
                    {PROTO_COLS.map((c) => (
                      <th
                        key={c.id}
                        className="py-1 text-right font-normal"
                        aria-sort={sort === c.id ? 'descending' : undefined}
                      >
                        <button
                          onClick={() => setSort(c.id)}
                          className={sort === c.id ? 'font-semibold text-ink' : 'hover:text-ink'}
                        >
                          {t(c.label)}
                          {sort === c.id ? ' ↓' : ''}
                        </button>
                      </th>
                    ))}
                    <th className="py-1 text-right font-normal">{t('TVL 7 d')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p, i) => (
                    <tr key={p.id} className="border-t border-line/60">
                      <td className="num py-1.5 text-right text-ink-3">{i + 1}</td>
                      <td className="py-1.5 pl-3">
                        <div className="font-medium text-ink">{p.name}</div>
                        <div className="text-[11px] text-ink-3">
                          {p.chains.length > 3
                            ? t('{a} y {n} más', {
                                a: p.chains.slice(0, 2).join(', '),
                                n: p.chains.length - 2,
                              })
                            : p.chains.join(', ')}
                        </div>
                      </td>
                      <td className="py-1.5 text-ink-2">{p.category}</td>
                      {PROTO_COLS.map((c) => (
                        <td
                          key={c.id}
                          className={`num py-1.5 text-right ${c.id === sort ? 'text-ink' : 'text-ink-2'}`}
                        >
                          {usd(p[c.key] as number | null)}
                        </td>
                      ))}
                      <td
                        className={`num py-1.5 text-right ${p.tvlChange7d === null ? 'text-ink-3' : p.tvlChange7d >= 0 ? 'text-good' : 'text-critical'}`}
                      >
                        {pct(p.tvlChange7d, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > PAGE && (
              <button className="cmp-add self-start" onClick={() => setAll((v) => !v)}>
                {all ? t('Ver menos') : t('Ver los {n}', { n: rows.length })}
              </button>
            )}
            <p className="text-[11px] text-ink-3">
              {t(
                'Los usuarios activos por protocolo no tienen fuente gratuita (DefiLlama los da solo en su plan de pago).',
              )}
            </p>
          </div>
        );
      }}
    </DatasetCard>
  );
}
