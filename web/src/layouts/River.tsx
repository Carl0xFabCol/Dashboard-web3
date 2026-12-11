import { useState } from 'react';
import { t } from '../lib/i18n';
import { usd } from '../lib/format';
import { colorFor, SERIES } from '../lib/status';
import { useSummary } from '../lib/summary';

/** Color fijo por cadena (nunca por posición en el ranking). */
const CHAIN_COLOR: Record<string, string> = {
  Ethereum: SERIES[0],
  Solana: SERIES[6],
  BSC: SERIES[3],
  Base: SERIES[4],
  Arbitrum: SERIES[1],
  'Hyperliquid L1': SERIES[2],
  Polygon: SERIES[5],
  Avalanche: SERIES[7],
  Optimism: SERIES[7],
  Sui: SERIES[5],
  Tron: SERIES[7],
};
const REST = 'color-mix(in srgb, var(--color-ink) 22%, transparent)';

interface Seg {
  name: string;
  value: number;
  color: string;
}
interface Lane {
  id: string;
  name: string;
  note: string;
  segs: Seg[];
  total: number;
}

const clean = (xs: { name: string; value: number | null | undefined; color: string }[]) =>
  xs.filter((s): s is Seg => typeof s.value === 'number' && s.value > 0);

/**
 * El río de capital: tres carriles (spot, futuros y DEX) cuya longitud es
 * proporcional al volumen de 24 h, divididos por exchange o por cadena.
 */
export function River() {
  const s = useSummary();
  const [hover, setHover] = useState<{ lane: string; seg: Seg; share: number } | null>(null);

  const venues = s.venues?.venues ?? [];
  const chains = [...(s.chains?.chains ?? [])]
    .filter((c) => (c.dexVolume24hUsd ?? 0) > 0)
    .sort((a, b) => (b.dexVolume24hUsd ?? 0) - (a.dexVolume24hUsd ?? 0));
  const top = chains.slice(0, 5);
  const restValue = chains.slice(5).reduce((a, c) => a + (c.dexVolume24hUsd ?? 0), 0);

  const lanes: Lane[] = [
    {
      id: 'spot',
      name: t('Spot'),
      note: venues
        .filter((v) => (v.spotVolumeUsd ?? 0) > 0)
        .map((v) => v.venue)
        .join(', '),
      segs: clean(
        venues.map((v) => ({ name: v.venue, value: v.spotVolumeUsd, color: colorFor(v.venue) })),
      ),
      total: 0,
    },
    {
      id: 'futuros',
      name: t('Futuros perpetuos'),
      note: t('CEX y DEX con perpetuos'),
      segs: clean(
        venues.map((v) => ({ name: v.venue, value: v.futuresVolumeUsd, color: colorFor(v.venue) })),
      ),
      total: 0,
    },
    {
      id: 'dex',
      name: t('DEX on-chain'),
      note: t('{n} blockchains', { n: chains.length }),
      segs: clean([
        ...top.map((c) => ({
          name: c.chain,
          value: c.dexVolume24hUsd,
          color: CHAIN_COLOR[c.chain] ?? SERIES[5],
        })),
        {
          name: t('Resto ({n})', { n: chains.length - top.length }),
          value: restValue,
          color: REST,
        },
      ]),
      total: 0,
    },
  ];
  lanes.forEach((l) => (l.total = l.segs.reduce((a, x) => a + x.value, 0)));
  const max = Math.max(1, ...lanes.map((l) => l.total));
  const loading = !s.venues && !s.chains;

  return (
    <div className="river" onMouseLeave={() => setHover(null)}>
      {lanes.map((lane) => (
        <div key={lane.id} className="river-lane">
          <div className="river-name">
            <span>{lane.name}</span>
            <small>{lane.note}</small>
          </div>
          <div className="river-track">
            {loading || lane.total === 0 ? (
              <div className="skeleton h-full" style={{ width: '60%' }} />
            ) : (
              <div
                className="river-bar"
                style={{ width: `${Math.max(4, (lane.total / max) * 100)}%` }}
                role="img"
                aria-label={`${lane.name}: ${usd(lane.total)}. ${lane.segs
                  .map((x) => `${x.name} ${usd(x.value)}`)
                  .join(', ')}`}
              >
                {lane.segs.map((seg) => {
                  const share = seg.value / lane.total;
                  const on = hover?.lane === lane.id && hover.seg.name === seg.name;
                  return (
                    <span
                      key={seg.name}
                      className="river-seg"
                      data-on={on || undefined}
                      data-dim={(hover && !on) || undefined}
                      style={{ flexGrow: seg.value, background: seg.color }}
                      onMouseEnter={() => setHover({ lane: lane.id, seg, share })}
                    />
                  );
                })}
              </div>
            )}
            <ul className="river-legend">
              {lane.segs.map((seg) => (
                <li
                  key={seg.name}
                  data-on={(hover?.lane === lane.id && hover.seg.name === seg.name) || undefined}
                >
                  <i style={{ background: seg.color }} />
                  {seg.name} <b className="num">{Math.round((seg.value / lane.total) * 100)} %</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="river-total num">{lane.total ? usd(lane.total) : '—'}</div>
        </div>
      ))}
      <p className="river-readout" aria-live="polite">
        {hover
          ? t('{a} mueve {v} en {l}, el {p} % del carril.', {
              a: hover.seg.name,
              v: usd(hover.seg.value),
              l: lanes.find((l) => l.id === hover.lane)!.name.toLowerCase(),
              p: Math.round(hover.share * 100),
            })
          : t('Pasa el cursor por un tramo para ver su volumen exacto.')}
      </p>
    </div>
  );
}
