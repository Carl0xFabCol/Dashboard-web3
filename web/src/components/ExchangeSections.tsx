import { t } from '../lib/i18n';
import { useMemo, useState } from 'react';
import { ArrowLeftRight, CandlestickChart, Scale } from 'lucide-react';
import type {
  CexAggregateData,
  ExchangeRow,
  Health,
  VenueKind,
  VenueRow,
  VenuesData,
} from '../lib/types';
import { useDataset } from '../lib/api';
import { pct, usd } from '../lib/format';
import { colorFor, KIND_COLOR, SERIES } from '../lib/status';
import { DatasetCard } from './DatasetCard';
import { ColoredHBars, GroupedBars } from './charts';

interface P {
  health: Health | null;
  now: number;
}

type Filter = 'all' | VenueKind;

/** Etiqueta CEX/DEX con el color fijo de cada tipo. */
export function KindBadge({ kind }: { kind: VenueKind }) {
  return (
    <span
      className="ml-1.5 inline-block rounded-md px-1.5 py-px align-middle text-[10px] font-semibold tracking-wide"
      style={{
        color: KIND_COLOR[kind],
        background: `color-mix(in srgb, ${KIND_COLOR[kind]} 14%, transparent)`,
      }}
    >
      {kind === 'cex' ? 'CEX' : 'DEX'}
    </span>
  );
}

function KindFilter({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return (
    <div role="tablist" aria-label={t('Tipo de exchange')} className="seg">
      {(
        [
          ['all', t('Todos')],
          ['cex', 'CEX'],
          ['dex', 'DEX'],
        ] as const
      ).map(([k, l]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="flex gap-3 text-[11.5px] text-ink-2">
      {(['cex', 'dex'] as const).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2 w-2 rounded-sm" style={{ background: KIND_COLOR[k] }} />
          {k === 'cex' ? t('Centralizados (CEX)') : t('Descentralizados (DEX)')}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- CEX frente a DEX

function SplitRow({
  label,
  cex,
  dex,
  note,
}: {
  label: string;
  cex: number | null;
  dex: number | null;
  note?: string;
}) {
  const total = (cex ?? 0) + (dex ?? 0);
  const share = cex !== null && dex !== null && total > 0 ? (dex / total) * 100 : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-medium">{label}</span>
        <span className="text-[11.5px] text-ink-3">
          {share === null
            ? t('Sin datos suficientes')
            : t('DEX = {x} del total', { x: pct(share, 1, false) })}
        </span>
      </div>
      <div
        className="mt-1.5 flex h-3 overflow-hidden rounded-full"
        style={{ background: 'color-mix(in srgb, var(--color-ink) 8%, transparent)' }}
        role="img"
        aria-label={`${label}: CEX ${usd(cex)}, DEX ${usd(dex)}`}
      >
        {total > 0 && (
          <>
            <span style={{ width: `${((cex ?? 0) / total) * 100}%`, background: KIND_COLOR.cex }} />
            <span style={{ width: `${((dex ?? 0) / total) * 100}%`, background: KIND_COLOR.dex }} />
          </>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[12px]">
        <span>
          <span className="text-ink-3">CEX </span>
          <b className="num">{usd(cex)}</b>
        </span>
        <span>
          <span className="text-ink-3">DEX </span>
          <b className="num">{usd(dex)}</b>
        </span>
      </div>
      {note && <div className="mt-0.5 text-[11px] text-ink-3">{note}</div>}
    </div>
  );
}

export function CexDexCard({ health, now }: P) {
  return (
    <DatasetCard<CexAggregateData>
      dataset="cex-aggregate"
      title={t('CEX frente a DEX')}
      subtitle={t(
        'Qué parte del volumen y del interés abierto se mueve ya en exchanges descentralizados.',
      )}
      icon={<Scale size={16} />}
      health={health}
      now={now}
    >
      {(d) => {
        const c = d.totals?.cex;
        const x = d.totals?.dex;
        if (!c || !x) return <p className="text-[12px] text-ink-3">{t('Sin datos')}</p>;
        return (
          <div className="@container">
            <div className="grid gap-6 @3xl:grid-cols-3">
              <SplitRow
                label={t('Spot 24 h')}
                cex={c.spotUsd}
                dex={x.spotUsd}
                note={t('CEX: CoinGecko. DEX: DefiLlama (todas las cadenas).')}
              />
              <SplitRow
                label={t('Perpetuos 24 h')}
                cex={c.perpsUsd}
                dex={x.perpsUsd}
                note={t('CoinGecko, 100 mayores exchanges de derivados.')}
              />
              <SplitRow
                label={t('Interés abierto')}
                cex={c.openInterestUsd}
                dex={x.openInterestUsd}
                note={t('CEX: CoinGecko. DEX: DefiLlama.')}
              />
            </div>
          </div>
        );
      }}
    </DatasetCard>
  );
}

// ---------------------------------------------------------------- Ranking conjunto

type Metric = 'spot' | 'perps' | 'oi';

export function rankingRows(d: CexAggregateData, metric: Metric, filter: Filter) {
  let rows: { name: string; kind: VenueKind; value: number }[];
  if (metric === 'spot')
    rows = [...(d.spot ?? []), ...(d.dexSpot ?? [])].map((e) => ({
      name: e.name,
      kind: e.kind,
      value: e.volumeUsd,
    }));
  else if (metric === 'perps')
    rows = (d.derivatives ?? []).map((e) => ({ name: e.name, kind: e.kind, value: e.volumeUsd }));
  else {
    // DEX: DefiLlama (más completo). CEX: CoinGecko.
    const dex: ExchangeRow[] = d.dexOpenInterest?.length
      ? d.dexOpenInterest
      : (d.derivatives ?? []).filter((e) => e.kind === 'dex');
    rows = [...(d.derivatives ?? []).filter((e) => e.kind === 'cex'), ...dex].map((e) => ({
      name: e.name,
      kind: e.kind,
      value: e.openInterestUsd ?? 0,
    }));
  }
  return rows
    .filter((r) => (filter === 'all' || r.kind === filter) && r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 15);
}

export function ExchangeRankingCard({ health, now }: P) {
  const [metric, setMetric] = useState<Metric>('spot');
  const [filter, setFilter] = useState<Filter>('all');
  return (
    <DatasetCard<CexAggregateData>
      dataset="cex-aggregate"
      title={t('Ranking de exchanges CEX y DEX')}
      subtitle={t(
        'Volumen 24 h e interés abierto en USD. CEX según CoinGecko; DEX de spot e interés abierto según DefiLlama.',
      )}
      icon={<ArrowLeftRight size={16} />}
      health={health}
      now={now}
      className="xl:col-span-3"
      skeletonHeight={420}
    >
      {(d) => {
        const rows = rankingRows(d, metric, filter);
        return (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label={t('Medida')} className="seg">
                {(
                  [
                    ['spot', t('Spot')],
                    ['perps', t('Perpetuos')],
                    ['oi', t('Interés abierto')],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={metric === k}
                    onClick={() => setMetric(k)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <KindFilter value={filter} onChange={setFilter} />
              <span className="ml-auto">
                <Legend />
              </span>
            </div>
            {rows.length ? (
              <ColoredHBars
                data={rows.map((r) => ({
                  label: r.name,
                  value: r.value,
                  color: KIND_COLOR[r.kind],
                }))}
                fmt={(v) => usd(v)}
              />
            ) : (
              <p className="py-8 text-center text-[12px] text-ink-3">{t('Sin datos')}</p>
            )}
          </>
        );
      }}
    </DatasetCard>
  );
}

// ---------------------------------------------------------------- Comparador directo

const ASSETS = ['BTC', 'ETH', 'SOL'] as const;

function Cell({ v, max, color }: { v: number | null; max: number; color: string }) {
  return (
    <td className="py-2 pl-3 text-right">
      <div className="num">{usd(v)}</div>
      <div
        className="ml-auto mt-1 h-1 rounded-full"
        style={{
          width: `${v && max ? Math.max(3, (v / max) * 100) : 0}%`,
          background: color,
          opacity: 0.85,
        }}
      />
    </td>
  );
}

export function VenuesCard({ health, now }: P) {
  const [filter, setFilter] = useState<Filter>('all');
  return (
    <DatasetCard<VenuesData>
      dataset="venues"
      title={t('Comparador de exchanges: CEX vs DEX')}
      subtitle={t(
        'Datos directos de las APIs públicas de cada exchange. Spot: pares contra stablecoins. Perpetuos: contratos lineales. Funding en equivalente 8 h.',
      )}
      icon={<CandlestickChart size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
      skeletonHeight={420}
    >
      {(d) => <VenuesBody d={d} filter={filter} setFilter={setFilter} />}
    </DatasetCard>
  );
}

function VenuesBody({
  d,
  filter,
  setFilter,
}: {
  d: VenuesData;
  filter: Filter;
  setFilter: (f: Filter) => void;
}) {
  const agg = useDataset<CexAggregateData>('cex-aggregate').data?.data ?? null;
  const [all, setAll] = useState(false);
  const rows = useMemo(() => mergeVenues(d, agg), [d, agg]);
  const filtered = rows.filter((v) => filter === 'all' || v.kind === filter);
  const venues = all ? filtered : filtered.slice(0, 15);
  const chart = filtered.slice(0, 10);
  const max = (k: 'spotVolumeUsd' | 'futuresVolumeUsd' | 'openInterestUsd') =>
    Math.max(0, ...venues.map((v) => v[k] ?? 0));
  const mSpot = max('spotVolumeUsd');
  const mFut = max('futuresVolumeUsd');
  const mOi = max('openInterestUsd');
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <KindFilter value={filter} onChange={setFilter} />
      </div>
      <GroupedBars
        data={chart.map((v) => ({
          venue: v.venue,
          spot: v.spotVolumeUsd,
          futures: v.futuresVolumeUsd,
          oi: v.openInterestUsd,
        }))}
        labelKey="venue"
        series={[
          { key: 'spot', name: t('Spot 24 h'), color: SERIES[0] },
          { key: 'futures', name: t('Perpetuos 24 h'), color: SERIES[6] },
          { key: 'oi', name: t('Interés abierto'), color: SERIES[2] },
        ]}
      />
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-[12px]">
          <thead className="text-ink-3">
            <tr>
              <th className="py-1.5 text-left font-normal">{t('Exchange')}</th>
              <th className="py-1.5 pl-3 text-right font-normal">{t('Spot 24 h')}</th>
              <th className="py-1.5 pl-3 text-right font-normal">{t('Perpetuos 24 h')}</th>
              <th className="py-1.5 pl-3 text-right font-normal">{t('Interés abierto')}</th>
              {ASSETS.map((a) => (
                <th key={a} className="py-1.5 pl-3 text-right font-normal">
                  {t('Funding {a}', { a })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {venues.map((v, i) => (
              <tr key={v.venue + i} className="border-t border-line/60">
                <td className="whitespace-nowrap py-2">
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-sm"
                    style={{
                      background: v.viaCoinGecko ? 'var(--color-ink-3)' : colorFor(v.venue, i),
                    }}
                  />
                  <span className="font-medium">{v.venue}</span>
                  <KindBadge kind={v.kind} />
                  {v.viaCoinGecko && (
                    <span
                      className="ml-1 text-[10px] text-ink-3"
                      title={t('Volumen e interés abierto de CoinGecko; sin funding')}
                    >
                      CG
                    </span>
                  )}
                </td>
                <Cell v={v.spotVolumeUsd} max={mSpot} color={SERIES[0]} />
                <Cell v={v.futuresVolumeUsd} max={mFut} color={SERIES[6]} />
                <Cell v={v.openInterestUsd} max={mOi} color={SERIES[2]} />
                {ASSETS.map((a) => {
                  const f = v.funding[a];
                  const ok = f !== undefined && Number.isFinite(f);
                  return (
                    <td
                      key={a}
                      className={`num py-2 pl-3 text-right ${!ok ? 'text-ink-3' : f >= 0 ? 'text-good' : 'text-critical'}`}
                    >
                      {ok ? pct(f * 100, 4) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 15 && (
          <button
            className="mt-2 text-[12px] text-ink-2 underline-offset-2 hover:underline"
            onClick={() => setAll((x) => !x)}
          >
            {all ? t('Ver menos') : t('Ver todos ({n})', { n: filtered.length })}
          </button>
        )}
        <p className="mt-2 text-[11px] text-ink-3">
          {t(
            'Ordenados por volumen de perpetuos. Los marcados CG vienen del ranking de derivados de CoinGecko (sin funding ni spot). — = el exchange no ofrece ese mercado o su API pública no lo da en una sola llamada. Hyperliquid y dYdX pagan funding cada hora; se multiplica por 8.',
          )}
        </p>
      </div>
      {d.movers.length > 0 && (
        <>
          <div className="mt-4 text-[12px] text-ink-3">
            {t('Mayores movimientos en Binance (vol. > $5M)')}
          </div>
          <ul className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] md:grid-cols-4">
            {d.movers.slice(0, 8).map((m) => (
              <li key={m.symbol} className="flex justify-between">
                <span className="text-ink-2">{m.symbol.replace(/USDT$/, '')}</span>
                <span className={`num ${m.changePct >= 0 ? 'text-good' : 'text-critical'}`}>
                  {pct(m.changePct, 1)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

type MergedVenue = VenueRow & { viaCoinGecko?: boolean };
const norm = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Exchanges con API directa (con funding) más el resto de exchanges de derivados que
 * lista CoinGecko, sin duplicar los que ya llegan directos. Ordenados por volumen de perpetuos.
 */
export function mergeVenues(d: VenuesData, agg: CexAggregateData | null): MergedVenue[] {
  const direct: MergedVenue[] = d.venues.map((v) => ({ ...v, kind: v.kind ?? 'cex' }));
  const known = direct.map((v) => norm(v.venue));
  const extra: MergedVenue[] = (agg?.derivatives ?? [])
    .filter((e) => e.volumeUsd > 0 && !known.some((k) => norm(e.name).startsWith(k)))
    .map((e) => ({
      venue: e.name.replace(/\s*\((futures|derivatives)\)$/i, '').replace(/\s+futures$/i, ''),
      kind: e.kind,
      spotVolumeUsd: null,
      futuresVolumeUsd: e.volumeUsd,
      openInterestUsd: e.openInterestUsd ?? null,
      funding: {},
      topSpot: [],
      viaCoinGecko: true,
    }));
  return [...direct, ...extra].sort(
    (a, b) => (b.futuresVolumeUsd ?? 0) - (a.futuresVolumeUsd ?? 0),
  );
}
