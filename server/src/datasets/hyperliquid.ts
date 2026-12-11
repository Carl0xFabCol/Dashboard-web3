import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';
import { sampleEvm, type EvmSample } from '../providers/evm.js';

const HL = 'https://api.hyperliquid.xyz/info';

export interface HlMarket {
  coin: string;
  volumeUsd: number;
  openInterestUsd: number;
  fundingHourly: number;
  markPx: number;
  changePct: number | null;
}

export interface HyperliquidData {
  perps: {
    volumeUsd: number;
    openInterestUsd: number;
    markets: number;
    top: HlMarket[];
    fundingHourly: Record<string, number>;
  };
  spot: {
    volumeUsd: number;
    markets: number;
    top: { name: string; volumeUsd: number; markPx: number; changePct: number | null }[];
  };
  hype: { price: number | null; changePct: number | null };
}

const n = (v: unknown) => (v === undefined || v === null || v === '' ? NaN : Number(v));
const change = (mark: number, prev: number) => (prev > 0 ? ((mark - prev) / prev) * 100 : null);

export function parsePerps(resp: any): HyperliquidData['perps'] {
  if (!Array.isArray(resp) || resp.length < 2)
    throw new ApiError('hyperliquid', 'parse', 'metaAndAssetCtxs inesperado');
  const universe: any[] = resp[0]?.universe ?? [];
  const ctxs: any[] = resp[1] ?? [];
  const markets: HlMarket[] = universe
    .map((u, i) => {
      const c = ctxs[i] ?? {};
      const mark = n(c.markPx);
      return {
        coin: String(u.name),
        delisted: Boolean(u.isDelisted),
        volumeUsd: n(c.dayNtlVlm) || 0,
        openInterestUsd: (n(c.openInterest) || 0) * (mark || 0),
        fundingHourly: n(c.funding) || 0,
        markPx: mark,
        changePct: change(mark, n(c.prevDayPx)),
      };
    })
    .filter((m) => !m.delisted)
    .map(({ delisted: _d, ...m }) => m);
  return {
    volumeUsd: markets.reduce((s, m) => s + m.volumeUsd, 0),
    openInterestUsd: markets.reduce((s, m) => s + m.openInterestUsd, 0),
    markets: markets.length,
    top: [...markets].sort((a, b) => b.volumeUsd - a.volumeUsd).slice(0, 12),
    fundingHourly: Object.fromEntries(
      markets
        .filter((m) => ['BTC', 'ETH', 'SOL'].includes(m.coin))
        .map((m) => [m.coin, m.fundingHourly]),
    ),
  };
}

export function parseSpot(resp: any): HyperliquidData['spot'] & { hype: HyperliquidData['hype'] } {
  if (!Array.isArray(resp) || resp.length < 2)
    throw new ApiError('hyperliquid', 'parse', 'spotMetaAndAssetCtxs inesperado');
  const tokens: any[] = resp[0]?.tokens ?? [];
  const universe: any[] = resp[0]?.universe ?? [];
  const ctxs: any[] = resp[1] ?? [];
  const tokenName = (idx: number) => tokens.find((t) => t.index === idx)?.name ?? `#${idx}`;
  const rows = universe.map((u, i) => {
    const c = ctxs.find((x) => x.coin === u.name) ?? ctxs[i] ?? {};
    const [base, quote] = (u.tokens ?? []).map(tokenName);
    const mark = n(c.markPx);
    return {
      name: base && quote ? `${base}/${quote}` : String(u.name),
      base,
      volumeUsd: n(c.dayNtlVlm) || 0,
      markPx: mark,
      changePct: change(mark, n(c.prevDayPx)),
    };
  });
  const hype = rows.find((r) => r.base === 'HYPE' && r.name.endsWith('USDC'));
  return {
    volumeUsd: rows.reduce((s, r) => s + r.volumeUsd, 0),
    markets: rows.length,
    top: [...rows]
      .sort((a, b) => b.volumeUsd - a.volumeUsd)
      .slice(0, 8)
      .map(({ base: _b, ...r }) => r),
    hype: { price: hype?.markPx ?? null, changePct: hype?.changePct ?? null },
  };
}

export const hyperliquidDataset: DatasetDef<HyperliquidData> = {
  id: 'hyperliquid',
  title: 'Hyperliquid (HyperCore)',
  providers: ['hyperliquid'],
  intervalMs: 60_000,
  async run(ctx) {
    const post = (type: string) =>
      ctx.http.json('hyperliquid', HL, {
        method: 'POST',
        body: { type },
        headers: { 'content-type': 'application/json' },
        dataset: ctx.datasetId,
      });
    const r: Record<string, any> = await ctx.collect({
      perps: async () => parsePerps(await post('metaAndAssetCtxs')),
      spot: async () => parseSpot(await post('spotMetaAndAssetCtxs')),
    });
    const { hype, ...spot } = r.spot ?? {
      hype: { price: null, changePct: null },
      volumeUsd: 0,
      markets: 0,
      top: [],
    };
    return {
      perps: r.perps ?? {
        volumeUsd: 0,
        openInterestUsd: 0,
        markets: 0,
        top: [],
        fundingHourly: {},
      },
      spot,
      hype,
    };
  },
};

// ---------------------------------------------------------------------------
// Ecosistema EVM de Hyperliquid: HyperEVM y Elysium (L2 de Kinetiq)
// ---------------------------------------------------------------------------

export const HYPER_CHAINS = [
  {
    id: 'hyperevm',
    name: 'HyperEVM',
    chainId: 999,
    rpc: 'https://rpc.hyperliquid.xyz/evm',
    llama: 'Hyperliquid L1',
  },
  {
    id: 'elysium',
    name: 'Elysium',
    chainId: 99901,
    rpc: 'https://rpc.elysium.kinetiq.xyz',
    llama: 'Elysium',
  },
] as const;

export interface HyperChainRow {
  id: string;
  name: string;
  chainId: number;
  rpc: EvmSample | null;
  tvlUsd: number | null;
  dexVolume24hUsd: number | null;
  dexChange1d: number | null;
  tvlHistory: { t: number; v: number }[];
}

export const hyperChainsDataset: DatasetDef<{ chains: HyperChainRow[] }> = {
  id: 'hyper-chains',
  title: 'HyperEVM y Elysium',
  providers: ['hyperevm', 'elysium', 'defillama'],
  intervalMs: 5 * 60_000,
  async run(ctx) {
    const d = ctx.datasetId;
    const tasks: Record<string, () => Promise<any>> = {
      tvl: () =>
        ctx.http.json<any[]>('defillama', 'https://api.llama.fi/v2/chains', { dataset: d }),
    };
    for (const c of HYPER_CHAINS) {
      tasks[`${c.name} RPC`] = () => sampleEvm(ctx, c.id, c.rpc);
      tasks[`${c.name} DEX`] = () =>
        ctx.http.json(
          'defillama',
          `https://api.llama.fi/overview/dexs/${encodeURIComponent(c.llama)}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`,
          { dataset: d, retries: 0 },
        );
      tasks[`${c.name} TVL`] = () =>
        ctx.http.json<any[]>(
          'defillama',
          `https://api.llama.fi/v2/historicalChainTvl/${encodeURIComponent(c.llama)}`,
          { dataset: d, retries: 0 },
        );
    }
    const r = (await ctx.collect(tasks)) as Record<string, any>;
    return {
      chains: HYPER_CHAINS.map((c) => {
        const tvl = (r.tvl ?? []).find(
          (x: any) => String(x.name).toLowerCase() === c.llama.toLowerCase(),
        );
        const hist: any[] = Array.isArray(r[`${c.name} TVL`]) ? r[`${c.name} TVL`] : [];
        return {
          id: c.id,
          name: c.name,
          chainId: c.chainId,
          rpc: r[`${c.name} RPC`] ?? null,
          tvlUsd: tvl?.tvl ?? hist.at(-1)?.tvl ?? null,
          dexVolume24hUsd: r[`${c.name} DEX`]?.total24h ?? null,
          dexChange1d: r[`${c.name} DEX`]?.change_1d ?? null,
          tvlHistory: hist.slice(-60).map((h) => ({ t: Number(h.date) * 1000, v: Number(h.tvl) })),
        };
      }),
    };
  },
};
