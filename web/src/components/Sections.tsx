import { locale, t } from '../lib/i18n';
import { useState } from 'react';
import {
  ArrowLeftRight,
  Blocks,
  Boxes,
  CandlestickChart,
  Coins,
  Gauge as GaugeIcon,
  Layers,
  Network,
  Zap,
} from 'lucide-react';
import type {
  CexAggregateData,
  ChainsData,
  ContractsRow,
  Health,
  L2Row,
  MarketData,
  NetworkFlowsData,
  VenuesData,
} from '../lib/types';
import { num, pct, usd } from '../lib/format';
import { colorFor, SERIES } from '../lib/status';
import { DatasetCard } from './DatasetCard';
import { ColoredHBars, FlowsChart, Gauge, GroupedBars, HBars } from './charts';
import { LineSpark } from './Sparkline';

interface P {
  health: Health | null;
  now: number;
}

// ---------------------------------------------------------------- Exchanges

export function VenuesCard({ health, now }: P) {
  return (
    <DatasetCard<VenuesData>
      dataset="venues"
      title={t('Volumen 24 h por exchange: spot vs futuros')}
      subtitle={t(
        'Datos directos de las APIs públicas de Binance, Bybit, OKX y Hyperliquid. Spot: pares contra stablecoins. Futuros: perpetuos.',
      )}
      icon={<CandlestickChart size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
    >
      {(d) => (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <GroupedBars
            data={d.venues.map((v) => ({
              venue: v.venue,
              spot: v.spotVolumeUsd,
              futures: v.futuresVolumeUsd,
              oi: v.openInterestUsd,
            }))}
            labelKey="venue"
            series={[
              { key: 'spot', name: t('Spot 24 h'), color: SERIES[0] },
              { key: 'futures', name: t('Futuros 24 h'), color: SERIES[6] },
              { key: 'oi', name: t('Interés abierto'), color: SERIES[2] },
            ]}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <caption className="mb-2 text-left text-[12px] text-ink-3">
                {t('Funding actual (equivalente 8 h; Hyperliquid paga cada hora)')}
              </caption>
              <thead className="text-ink-3">
                <tr>
                  <th className="py-1 text-left font-normal">{t('Exchange')}</th>
                  {(['BTC', 'ETH', 'SOL'] as const).map((a) => (
                    <th key={a} className="py-1 text-right font-normal">
                      {a}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.venues.map((v) => (
                  <tr key={v.venue} className="border-t border-line/60">
                    <td className="py-1.5">
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-sm"
                        style={{ background: colorFor(v.venue) }}
                      />
                      {v.venue}
                    </td>
                    {(['BTC', 'ETH', 'SOL'] as const).map((a) => {
                      const f = v.funding[a];
                      return (
                        <td
                          key={a}
                          className={`num py-1.5 text-right ${f === undefined ? 'text-ink-3' : f >= 0 ? 'text-good' : 'text-critical'}`}
                        >
                          {f === undefined || !Number.isFinite(f) ? '—' : pct(f * 100, 4)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 text-[12px] text-ink-3">
              {t('Mayores movimientos en Binance (vol. > $5M)')}
            </div>
            <ul className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
              {d.movers.slice(0, 8).map((m) => (
                <li key={m.symbol} className="flex justify-between">
                  <span className="text-ink-2">{m.symbol.replace(/USDT$/, '')}</span>
                  <span className={`num ${m.changePct >= 0 ? 'text-good' : 'text-critical'}`}>
                    {pct(m.changePct, 1)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </DatasetCard>
  );
}

export function CexRankingCard({ health, now }: P) {
  const [tab, setTab] = useState<'spot' | 'deriv'>('spot');
  return (
    <DatasetCard<CexAggregateData>
      dataset="cex-aggregate"
      title={t('Ranking de exchanges')}
      subtitle={t('Volumen 24 h normalizado a USD con el precio de BTC (CoinGecko).')}
      icon={<ArrowLeftRight size={16} />}
      health={health}
      now={now}
    >
      {(d) => (
        <>
          <div role="tablist" className="seg mb-3">
            {(
              [
                ['spot', 'Spot'],
                ['deriv', t('Derivados')],
              ] as const
            ).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
          {tab === 'spot' ? (
            <HBars
              data={d.spot.slice(0, 12)}
              valueKey="volumeUsd"
              labelKey="name"
              name={t('Volumen spot 24 h')}
              color={SERIES[0]}
            />
          ) : (
            <HBars
              data={d.derivatives.slice(0, 12)}
              valueKey="openInterestUsd"
              labelKey="name"
              name={t('Interés abierto')}
              color={SERIES[2]}
            />
          )}
        </>
      )}
    </DatasetCard>
  );
}

// ---------------------------------------------------------------- Flujos

export function FlowsCard({ health, now }: P) {
  const [asset, setAsset] = useState<'btc' | 'eth'>('btc');
  return (
    <DatasetCard<NetworkFlowsData>
      dataset="network-flows"
      title={t('Depósitos y retiradas de exchanges')}
      subtitle={t(
        'Flujo diario on-chain hacia/desde direcciones de exchanges (Coin Metrics Community).',
      )}
      icon={<Coins size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
    >
      {(d) => {
        const a = d.assets.find((x) => x.asset === asset);
        const series = (a?.series ?? []).slice(-30).map((p) => ({
          t: p.t,
          inflow: p.inflowUsd,
          outflow: p.outflowUsd === null ? null : -p.outflowUsd,
          net: p.netflowUsd,
        }));
        const hasFlows = series.some((p) => p.inflow !== null);
        const last = [...(a?.series ?? [])].reverse().find((p) => p.netflowUsd !== null);
        const net7 = (a?.series ?? []).slice(-7).reduce((s, p) => s + (p.netflowUsd ?? 0), 0);
        return (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <div role="tablist" className="seg mb-3">
                {(['btc', 'eth'] as const).map((k) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={asset === k}
                    onClick={() => setAsset(k)}
                    className="uppercase"
                  >
                    {k}
                  </button>
                ))}
              </div>
              {last && (
                <div className="text-[12px] text-ink-2">
                  {t('Neto último día:')}{' '}
                  <b className={`num ${last.netflowUsd! > 0 ? 'text-critical' : 'text-good'}`}>
                    {usd(last.netflowUsd)}
                  </b>
                  <span className="mx-2 text-ink-3">·</span>
                  {t('7 días:')}{' '}
                  <b className={`num ${net7 > 0 ? 'text-critical' : 'text-good'}`}>{usd(net7)}</b>
                  <span className="ml-2 text-ink-3">{t('(positivo = entra a exchanges)')}</span>
                </div>
              )}
            </div>
            {hasFlows ? (
              <FlowsChart data={series} />
            ) : (
              <div className="rounded-lg border border-warn/30 bg-warn/5 p-4 text-[13px] text-ink-2">
                {t('Coin Metrics no devuelve flujos de exchange para {a} en el plan Community.', {
                  a: asset.toUpperCase(),
                })}
                {a?.missingMetrics.length
                  ? ` (${t('faltan')}: ${a.missingMetrics.join(', ')})`
                  : ''}{' '}
                {t('El resto de métricas on-chain sí se muestran.')}
              </div>
            )}
          </>
        );
      }}
    </DatasetCard>
  );
}

export function OnchainTransfersCard({ health, now }: P) {
  return (
    <DatasetCard<NetworkFlowsData>
      dataset="network-flows"
      title={t('Actividad on-chain')}
      subtitle={t(
        'Transacciones y direcciones activas al día en Bitcoin y Ethereum (Coin Metrics). La línea muestra las transacciones de los últimos 30 días.',
      )}
      icon={<Network size={16} />}
      health={health}
      now={now}
    >
      {(d) => (
        <div className="space-y-4">
          {d.assets.map((a) => {
            const last = [...a.series].reverse().find((p) => p.txCount !== null);
            const vals = a.series
              .slice(-30)
              .map((p) => p.txCount)
              .filter((v): v is number => v !== null);
            return (
              <div key={a.asset} className="flex items-center gap-4">
                <div
                  className="w-12 text-sm font-semibold uppercase"
                  style={{ color: colorFor(a.asset) }}
                >
                  {a.asset}
                </div>
                <div className="flex-1">
                  <div className="num text-lg">
                    {num(last?.txCount, { compact: false })}{' '}
                    <span className="text-[12px] font-normal text-ink-3">{t('transacciones')}</span>
                  </div>
                  <div className="text-[11px] text-ink-3">
                    {num(last?.activeAddresses, { compact: false })} {t('direcciones activas')}
                    {last && ` (${new Date(last.t).toLocaleDateString(locale())})`}
                  </div>
                </div>
                {vals.length > 1 && (
                  <LineSpark values={vals} color={colorFor(a.asset)} width={120} height={36} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </DatasetCard>
  );
}

// ---------------------------------------------------------------- Blockchains

export function ChainsCard({ health, now }: P) {
  const [metric, setMetric] = useState<'dex' | 'tvl'>('dex');
  return (
    <DatasetCard<ChainsData>
      dataset="chains"
      title={t('Volumen DEX y TVL por blockchain')}
      subtitle={t('Volumen negociado en exchanges descentralizados las últimas 24 h (DefiLlama).')}
      icon={<Layers size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
    >
      {(d) => {
        const rows = [...d.chains]
          .filter((c) => (metric === 'dex' ? c.dexVolume24hUsd : c.tvlUsd) !== null)
          .sort((a, b) =>
            metric === 'dex' ? b.dexVolume24hUsd! - a.dexVolume24hUsd! : b.tvlUsd! - a.tvlUsd!,
          );
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <div role="tablist" className="seg mb-3">
                {(
                  [
                    ['dex', t('Volumen DEX 24 h')],
                    ['tvl', 'TVL'],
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
              <HBars
                data={rows}
                valueKey={metric === 'dex' ? 'dexVolume24hUsd' : 'tvlUsd'}
                labelKey="chain"
                name={metric === 'dex' ? t('Volumen DEX 24 h') : 'TVL'}
                color={metric === 'dex' ? SERIES[0] : SERIES[2]}
              />
            </div>
            <table className="w-full self-start text-[12px]">
              <thead className="text-ink-3">
                <tr>
                  <th className="py-1 text-left font-normal">{t('Cadena')}</th>
                  <th className="py-1 text-right font-normal">{t('24 h')}</th>
                  <th className="py-1 text-right font-normal">{t('Δ 1 d')}</th>
                  <th className="py-1 text-right font-normal">{t('30 días')}</th>
                </tr>
              </thead>
              <tbody>
                {d.chains.map((c) => (
                  <tr key={c.chain} className="border-t border-line/60">
                    <td className="py-1.5">{c.chain}</td>
                    <td className="num py-1.5 text-right">{usd(c.dexVolume24hUsd)}</td>
                    <td
                      className={`num py-1.5 text-right ${(c.dexChange1d ?? 0) >= 0 ? 'text-good' : 'text-critical'}`}
                    >
                      {pct(c.dexChange1d, 1)}
                    </td>
                    <td className="py-1 pl-3">
                      <div className="flex justify-end">
                        <LineSpark
                          values={c.dexHistory.map((h) => h.v)}
                          color="var(--color-s1)"
                          width={80}
                          height={20}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    </DatasetCard>
  );
}

export function ContractsCard({ health, now }: P) {
  return (
    <DatasetCard<{ chains: ContractsRow[] }>
      dataset="contracts"
      title={t('Contratos desplegados por blockchain')}
      subtitle={t('Nuevos contratos en 24 h y totales (exploradores Blockscout, cadenas EVM).')}
      icon={<Boxes size={16} />}
      health={health}
      now={now}
      className="xl:col-span-2"
    >
      {(d) => {
        const ok = d.chains
          .filter((c) => c.newContracts24h !== null)
          .sort((a, b) => b.newContracts24h! - a.newContracts24h!);
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <ColoredHBars
              data={ok.map((c) => ({
                label: c.chain,
                value: c.newContracts24h!,
                color: SERIES[6],
              }))}
            />
            <table className="w-full self-start text-[12px]">
              <thead className="text-ink-3">
                <tr>
                  <th className="py-1 text-left font-normal">{t('Cadena')}</th>
                  <th className="py-1 text-right font-normal">{t('Nuevos 24 h')}</th>
                  <th className="py-1 text-right font-normal">{t('Total')}</th>
                  <th className="py-1 text-right font-normal">{t('Verificados')}</th>
                  <th className="py-1 text-right font-normal">{t('Tx hoy')}</th>
                </tr>
              </thead>
              <tbody>
                {d.chains.map((c) => (
                  <tr
                    key={c.chain}
                    className={`border-t border-line/60 ${c.totalContracts === null ? 'text-ink-3' : ''}`}
                  >
                    <td className="py-1.5">{c.chain}</td>
                    <td className="num py-1.5 text-right">
                      {num(c.newContracts24h, { compact: false })}
                    </td>
                    <td className="num py-1.5 text-right">{num(c.totalContracts)}</td>
                    <td className="num py-1.5 text-right">{num(c.verifiedContracts)}</td>
                    <td className="num py-1.5 text-right">{num(c.txToday)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    </DatasetCard>
  );
}

export function L2Card({ health, now }: P) {
  return (
    <DatasetCard<{ chains: L2Row[] }>
      dataset="l2"
      title={t('Actividad de las L2 de Ethereum')}
      subtitle={t('Transacciones y direcciones activas diarias (growthepie).')}
      icon={<Blocks size={16} />}
      health={health}
      now={now}
    >
      {(d) => (
        <table className="w-full text-[12px]">
          <thead className="text-ink-3">
            <tr>
              <th className="py-1 text-left font-normal">{t('Red')}</th>
              <th className="py-1 text-right font-normal">{t('Tx/día')}</th>
              <th className="py-1 text-right font-normal">{t('Activas')}</th>
              <th className="py-1 text-right font-normal">{t('30 d')}</th>
            </tr>
          </thead>
          <tbody>
            {d.chains.slice(0, 10).map((c) => (
              <tr key={c.chain} className="border-t border-line/60">
                <td className="py-1.5">{c.chain}</td>
                <td className="num py-1.5 text-right">{num(c.txcount)}</td>
                <td className="num py-1.5 text-right">{num(c.daa)}</td>
                <td className="py-1 pl-2">
                  <div className="flex justify-end">
                    <LineSpark
                      values={c.history.map((h) => h.txcount)}
                      color="var(--color-s7)"
                      width={70}
                      height={18}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DatasetCard>
  );
}

// ---------------------------------------------------------------- Sentimiento

export function SentimentCard({ health, now }: P) {
  return (
    <DatasetCard<MarketData>
      dataset="market"
      title={t('Sentimiento y red')}
      subtitle={t('Fear & Greed, stablecoins y comisiones.')}
      icon={<GaugeIcon size={16} />}
      health={health}
      now={now}
    >
      {(d) => (
        <div className="space-y-4">
          {d.fearGreed ? (
            <div className="flex items-center gap-4">
              <Gauge value={d.fearGreed.value} label={d.fearGreed.label} />
              <div className="flex-1">
                <div className="text-[11px] text-ink-3">{t('Últimos 30 días')}</div>
                <LineSpark
                  values={d.fearGreed.history.map((h) => h.value)}
                  color="var(--color-accent-2)"
                  width={140}
                  height={44}
                />
              </div>
            </div>
          ) : (
            <div className="text-[12px] text-ink-3">{t('Fear & Greed no disponible.')}</div>
          )}
          {d.stablecoins && (
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-ink-2">{t('Stablecoins en circulación')}</span>
                <span className="num">{usd(d.stablecoins.totalUsd)}</span>
              </div>
              <div
                className="mt-1.5 flex h-2.5 overflow-hidden rounded-full"
                role="img"
                aria-label={t('Reparto de stablecoins')}
              >
                {d.stablecoins.top.map((s, i) => (
                  <div
                    key={s.symbol}
                    title={`${s.symbol}: ${usd(s.usd)}`}
                    style={{
                      width: `${(s.usd / d.stablecoins!.totalUsd) * 100}%`,
                      background: SERIES[i],
                      marginRight: 2,
                    }}
                  />
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-ink-2">
                {d.stablecoins.top.slice(0, 4).map((s, i) => (
                  <span key={s.symbol}>
                    <span
                      className="mr-1 inline-block h-2 w-2 rounded-sm"
                      style={{ background: SERIES[i] }}
                    />
                    {s.symbol} {pct((s.usd / d.stablecoins!.totalUsd) * 100, 0, false)}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl bg-ink/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-ink-3">
                <Zap size={11} /> {t('Comisión BTC (sat/vB)')}
              </div>
              <div className="num mt-1">
                {d.btcFees
                  ? `${d.btcFees.fastest} / ${d.btcFees.hour} / ${d.btcFees.economy}`
                  : '—'}
              </div>
              <div className="text-[10px] text-ink-3">{t('rápida / 1 h / económica')}</div>
            </div>
            <div className="rounded-xl bg-ink/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-ink-3">
                <Zap size={11} /> {t('Gas ETH (gwei)')}
              </div>
              <div className="num mt-1">
                {d.ethGas ? `${d.ethGas.fast} / ${d.ethGas.propose} / ${d.ethGas.safe}` : '—'}
              </div>
              <div className="text-[10px] text-ink-3">
                {d.ethGas ? t('rápido / normal / seguro') : t('Añade ETHERSCAN_API_KEY')}
              </div>
            </div>
          </div>
        </div>
      )}
    </DatasetCard>
  );
}
