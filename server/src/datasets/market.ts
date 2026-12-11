import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';
import { cg } from '../providers/coingecko.js';

export interface MarketData {
  prices: { id: string; symbol: string; usd: number; change24h: number | null }[];
  global: {
    marketCapUsd: number;
    volumeUsd: number;
    btcDominance: number;
    ethDominance: number;
    marketCapChange24h: number;
  } | null;
  fearGreed: { value: number; label: string; history: { t: number; value: number }[] } | null;
  stablecoins: { totalUsd: number; top: { symbol: string; usd: number }[] } | null;
  btcFees: { fastest: number; halfHour: number; hour: number; economy: number } | null;
  ethGas: { safe: number; propose: number; fast: number; baseFee: number } | null;
}

const COINS = [
  ['bitcoin', 'BTC'],
  ['ethereum', 'ETH'],
  ['solana', 'SOL'],
  ['binancecoin', 'BNB'],
  ['ripple', 'XRP'],
  ['hyperliquid', 'HYPE'],
] as const;

export const marketDataset: DatasetDef<MarketData> = {
  id: 'market',
  title: 'Mercado y sentimiento',
  providers: ['coingecko', 'alternative', 'defillama', 'mempool', 'etherscan'],
  intervalMs: 2 * 60_000,
  async run(ctx) {
    const r: Record<string, any> = await ctx.collect({
      prices: () =>
        cg(
          ctx,
          `/simple/price?ids=${COINS.map((c) => c[0]).join(',')}&vs_currencies=usd&include_24hr_change=true`,
        ),
      global: () => cg(ctx, '/global'),
      fng: () =>
        ctx.http.json('alternative', 'https://api.alternative.me/fng/?limit=30', {
          dataset: ctx.datasetId,
        }),
      stables: () =>
        ctx.http.json('defillama', 'https://stablecoins.llama.fi/stablecoins?includePrices=false', {
          dataset: ctx.datasetId,
          timeoutMs: 25_000,
        }),
      fees: () =>
        ctx.http.json('mempool', 'https://mempool.space/api/v1/fees/recommended', {
          dataset: ctx.datasetId,
        }),
      gas: async () => {
        const key = ctx.cfg.ETHERSCAN_API_KEY;
        if (!key) return undefined; // opcional: no cuenta como error
        const j = await ctx.http.json(
          'etherscan',
          `https://api.etherscan.io/v2/api?chainid=1&module=gastracker&action=gasoracle&apikey=${key}`,
          { dataset: ctx.datasetId },
        );
        if (j.status !== '1')
          throw new ApiError(
            'etherscan',
            /key/i.test(j.result) ? 'auth' : 'upstream',
            String(j.result ?? j.message),
          );
        return j.result;
      },
    });

    const prices = r.prices
      ? COINS.map(([id, symbol]) => ({
          id,
          symbol,
          usd: r.prices[id]?.usd ?? 0,
          change24h: r.prices[id]?.usd_24h_change ?? null,
        }))
      : [];

    const g = r.global?.data;
    const fngData: any[] = r.fng?.data ?? [];
    const stableAssets: any[] = r.stables?.peggedAssets ?? [];
    const stableList = stableAssets
      .map((a) => ({ symbol: String(a.symbol), usd: Number(a.circulating?.peggedUSD ?? 0) }))
      .filter((a) => a.usd > 0)
      .sort((a, b) => b.usd - a.usd);

    return {
      prices,
      global: g
        ? {
            marketCapUsd: g.total_market_cap?.usd ?? 0,
            volumeUsd: g.total_volume?.usd ?? 0,
            btcDominance: g.market_cap_percentage?.btc ?? 0,
            ethDominance: g.market_cap_percentage?.eth ?? 0,
            marketCapChange24h: g.market_cap_change_percentage_24h_usd ?? 0,
          }
        : null,
      fearGreed: fngData.length
        ? {
            value: Number(fngData[0].value),
            label: String(fngData[0].value_classification),
            history: fngData
              .map((d) => ({ t: Number(d.timestamp) * 1000, value: Number(d.value) }))
              .reverse(),
          }
        : null,
      stablecoins: stableList.length
        ? { totalUsd: stableList.reduce((s, a) => s + a.usd, 0), top: stableList.slice(0, 6) }
        : null,
      btcFees: r.fees
        ? {
            fastest: r.fees.fastestFee,
            halfHour: r.fees.halfHourFee,
            hour: r.fees.hourFee,
            economy: r.fees.economyFee,
          }
        : null,
      ethGas: r.gas
        ? {
            safe: Number(r.gas.SafeGasPrice),
            propose: Number(r.gas.ProposeGasPrice),
            fast: Number(r.gas.FastGasPrice),
            baseFee: Number(r.gas.suggestBaseFee),
          }
        : null,
    };
  },
};
