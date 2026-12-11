import { dec } from '../lib/format';
import { t } from '../lib/i18n';
import { Cpu, Waves } from 'lucide-react';
import { num, pct, usd } from '../lib/format';
import { colorFor, SERIES } from '../lib/status';
import type { Health, HyperChainRow, HyperliquidData } from '../lib/types';
import { DatasetCard } from './DatasetCard';
import { HBars } from './charts';
import { LineSpark } from './Sparkline';

interface P {
  health: Health | null;
  now: number;
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl px-3.5 py-3"
      style={{ background: 'color-mix(in srgb, var(--color-ink) 4%, transparent)' }}
    >
      <div className="text-[11px] text-ink-3">{label}</div>
      <div className="num mt-1 text-[19px] font-semibold leading-none">{value}</div>
      {sub && <div className="mt-1.5 text-[11px] text-ink-3">{sub}</div>}
    </div>
  );
}

export function HyperliquidCard({ health, now }: P) {
  return (
    <DatasetCard<HyperliquidData>
      dataset="hyperliquid"
      title={t('Hyperliquid · HyperCore')}
      subtitle={t('Perpetuos y spot del exchange on-chain. Funding por hora.')}
      icon={<Waves size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
      skeletonHeight={360}
    >
      {(d) => (
        <>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
            <Stat
              label={t('Volumen perps 24 h')}
              value={usd(d.perps.volumeUsd)}
              sub={t('{n} mercados', { n: d.perps.markets })}
            />
            <Stat label={t('Interés abierto')} value={usd(d.perps.openInterestUsd)} />
            <Stat
              label={t('Volumen spot 24 h')}
              value={usd(d.spot.volumeUsd)}
              sub={t('{n} pares', { n: d.spot.markets })}
            />
            <Stat
              label={t('HYPE')}
              value={usd(d.hype.price, { compact: false })}
              sub={
                <span className={(d.hype.changePct ?? 0) >= 0 ? 'text-good' : 'text-critical'}>
                  {pct(d.hype.changePct, 1)} {t('24 h')}
                </span>
              }
            />
            <Stat
              label={t('Funding BTC (1 h)')}
              value={
                <span
                  className={(d.perps.fundingHourly.BTC ?? 0) >= 0 ? 'text-good' : 'text-critical'}
                >
                  {pct((d.perps.fundingHourly.BTC ?? NaN) * 100, 4)}
                </span>
              }
              sub={`APR ${pct((d.perps.fundingHourly.BTC ?? NaN) * 100 * 24 * 365, 1)}`}
            />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.15fr]">
            <div>
              <div className="mb-1 text-[12px] text-ink-3">
                {t('Volumen 24 h por mercado (perps)')}
              </div>
              <HBars
                data={d.perps.top.slice(0, 10)}
                valueKey="volumeUsd"
                labelKey="coin"
                name={t('Volumen 24 h')}
                color={SERIES[2]}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="text-ink-3">
                  <tr>
                    <th className="py-1.5 text-left font-normal">{t('Mercado')}</th>
                    <th className="py-1.5 text-right font-normal">{t('Precio')}</th>
                    <th className="py-1.5 text-right font-normal">{t('24 h')}</th>
                    <th className="py-1.5 text-right font-normal">{t('OI')}</th>
                    <th className="py-1.5 text-right font-normal">{t('Funding 1 h')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.perps.top.slice(0, 10).map((m) => (
                    <tr key={m.coin} className="border-t border-line/60">
                      <td className="py-1.5 font-medium">{m.coin}</td>
                      <td className="num py-1.5 text-right">{usd(m.markPx, { compact: false })}</td>
                      <td
                        className={`num py-1.5 text-right ${(m.changePct ?? 0) >= 0 ? 'text-good' : 'text-critical'}`}
                      >
                        {pct(m.changePct, 1)}
                      </td>
                      <td className="num py-1.5 text-right">{usd(m.openInterestUsd)}</td>
                      <td
                        className={`num py-1.5 text-right ${m.fundingHourly >= 0 ? 'text-good' : 'text-critical'}`}
                      >
                        {pct(m.fundingHourly * 100, 4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {d.spot.top.length > 0 && (
                <>
                  <div className="mb-1 mt-4 text-[12px] text-ink-3">{t('Spot más negociado')}</div>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                    {d.spot.top.slice(0, 6).map((t) => (
                      <li key={t.name} className="flex justify-between gap-2">
                        <span className="truncate text-ink-2">{t.name}</span>
                        <span className="num">{usd(t.volumeUsd)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </DatasetCard>
  );
}

export function HyperChainsCard({ health, now }: P) {
  return (
    <DatasetCard<{ chains: HyperChainRow[] }>
      dataset="hyper-chains"
      title={t('HyperEVM y Elysium')}
      subtitle={t('TVL y DEX (DefiLlama) y actividad leída de sus nodos RPC públicos.')}
      icon={<Cpu size={16} />}
      health={health}
      now={now}
      skeletonHeight={360}
    >
      {(d) => (
        <div className="space-y-4">
          {d.chains.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl p-3.5"
              style={{ background: 'color-mix(in srgb, var(--color-ink) 4%, transparent)' }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: colorFor(c.name) }}
                />
                <span className="font-semibold">{c.name}</span>
                <span className="num text-[11px] text-ink-3">chain {c.chainId}</span>
                <span className="ml-auto">
                  <LineSpark
                    values={c.tvlHistory.map((h) => h.v)}
                    color={colorFor(c.name)}
                    width={90}
                    height={24}
                  />
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-y-2.5 text-[12px]">
                <Item k="TVL" v={usd(c.tvlUsd)} />
                <Item k={t('DEX 24 h')} v={usd(c.dexVolume24hUsd)} />
                <Item
                  k={t('Bloque')}
                  v={c.rpc ? num(c.rpc.latestBlock, { compact: false }) : '—'}
                />
                <Item
                  k={t('Tiempo de bloque')}
                  v={c.rpc?.avgBlockTimeSec != null ? `${dec(c.rpc.avgBlockTimeSec, 2)} s` : '—'}
                />
                <Item k="Tx/s" v={c.rpc?.tps != null ? dec(c.rpc.tps, 1) : '—'} />
                <Item
                  k="Gas"
                  v={c.rpc?.gasPriceGwei != null ? `${dec(c.rpc.gasPriceGwei, 2)} gwei` : '—'}
                />
              </dl>
              <div className="mt-3 text-[11.5px] text-ink-2">
                {t('Contratos desplegados ≈')}{' '}
                <b className="num text-ink">{num(c.rpc?.contractsPerDayEst)}</b>
                {t('/día')}{' '}
                <span className="text-ink-3">
                  (
                  {c.rpc
                    ? t('{n} en los últimos {b} bloques', {
                        n: c.rpc.contractsInSample,
                        b: c.rpc.sampleBlocks,
                      })
                    : t('RPC sin respuesta')}
                  )
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </DatasetCard>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[10.5px] text-ink-3">{k}</dt>
      <dd className="num mt-0.5">{v}</dd>
    </div>
  );
}
