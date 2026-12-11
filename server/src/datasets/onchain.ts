import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';

// ---------------------------------------------------------------------------
// Coin Metrics Community: flujos a exchanges + volumen onchain (BTC, ETH)
// ---------------------------------------------------------------------------

const CM_BASE = 'https://community-api.coinmetrics.io/v4';
const CM_ASSETS = ['btc', 'eth'] as const;
const FLOW_METRICS = ['FlowInExUSD', 'FlowOutExUSD', 'FlowInExNtv', 'FlowOutExNtv'];
const NETWORK_METRICS = ['TxTfrValAdjUSD', 'TxCnt', 'AdrActCnt'];

export interface CmPoint {
  t: number;
  inflowUsd: number | null;
  outflowUsd: number | null;
  netflowUsd: number | null;
  transferVolumeUsd: number | null;
  txCount: number | null;
  activeAddresses: number | null;
}

export interface NetworkFlowsData {
  assets: { asset: string; series: CmPoint[]; missingMetrics: string[] }[];
}

const n = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v));

export function parseCoinMetrics(rows: any[], assets: readonly string[]): NetworkFlowsData {
  return {
    assets: assets.map((asset) => {
      const own = rows.filter((r) => r.asset === asset);
      const series: CmPoint[] = own.map((r) => {
        const inflow = n(r.FlowInExUSD);
        const outflow = n(r.FlowOutExUSD);
        return {
          t: Date.parse(r.time),
          inflowUsd: inflow,
          outflowUsd: outflow,
          netflowUsd: inflow !== null && outflow !== null ? inflow - outflow : null,
          transferVolumeUsd: n(r.TxTfrValAdjUSD),
          txCount: n(r.TxCnt),
          activeAddresses: n(r.AdrActCnt),
        };
      });
      const all = [...FLOW_METRICS, ...NETWORK_METRICS];
      const missingMetrics = all.filter(
        (m) => !own.some((r) => r[m] !== undefined && r[m] !== null),
      );
      return { asset, series, missingMetrics };
    }),
  };
}

export const networkFlowsDataset: DatasetDef<NetworkFlowsData> = {
  id: 'network-flows',
  title: 'Depósitos/retiradas de exchanges y volumen onchain',
  providers: ['coinmetrics'],
  intervalMs: 30 * 60_000,
  async run(ctx) {
    const start = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
    const params = new URLSearchParams({
      assets: CM_ASSETS.join(','),
      metrics: [...FLOW_METRICS, ...NETWORK_METRICS].join(','),
      frequency: '1d',
      start_time: start,
      page_size: '1000',
      ignore_forbidden_errors: 'true',
      ignore_unsupported_errors: 'true',
    });
    const j = await ctx.http.json(`coinmetrics`, `${CM_BASE}/timeseries/asset-metrics?${params}`, {
      dataset: ctx.datasetId,
      timeoutMs: 25_000,
    });
    if (!Array.isArray(j?.data))
      throw new ApiError('coinmetrics', 'parse', j?.error?.message ?? 'Respuesta sin datos');
    return parseCoinMetrics(j.data, CM_ASSETS);
  },
};

// ---------------------------------------------------------------------------
// DefiLlama: volumen DEX y TVL por blockchain
// ---------------------------------------------------------------------------

export const DEX_CHAINS = [
  'Ethereum',
  'Solana',
  'BSC',
  'Base',
  'Arbitrum',
  'Hyperliquid L1',
  'Polygon',
  'Avalanche',
  'Optimism',
  'Sui',
  'Tron',
];

export interface ChainRow {
  chain: string;
  dexVolume24hUsd: number | null;
  dexVolume7dUsd: number | null;
  dexChange1d: number | null;
  dexHistory: { t: number; v: number }[];
  tvlUsd: number | null;
  /** Comisiones pagadas en la cadena en 24 h (DefiLlama). */
  fees24hUsd: number | null;
  stablecoinsUsd: number | null;
  /** Transacciones al día (sin votos), solo donde hay fuente gratis (Solana por RPC). */
  txPerDay: number | null;
}

/** Nombres con que DefiLlama llama a cada cadena en sus distintas listas. */
const CHAIN_ALIASES: Record<string, string[]> = {
  BSC: ['bsc', 'bnb chain', 'binance', 'bnb smart chain'],
  'Hyperliquid L1': ['hyperliquid l1', 'hyperliquid'],
  Avalanche: ['avalanche', 'avax c-chain'],
  Optimism: ['optimism', 'op mainnet'],
};
const sameChain = (name: unknown, chain: string) =>
  (CHAIN_ALIASES[chain] ?? [chain.toLowerCase()]).includes(String(name).toLowerCase());

/** Comisiones de la propia cadena: en /overview/fees aparecen con categoría "Chain". */
export function chainFees(protocols: any[], chain: string): number | null {
  const p = protocols.find(
    (x) => String(x?.category).toLowerCase() === 'chain' && sameChain(x?.name, chain),
  );
  return typeof p?.total24h === 'number' ? p.total24h : null;
}
export function chainStables(list: any[], chain: string): number | null {
  const c = list.find((x) => sameChain(x?.name, chain));
  const v = c?.totalCirculatingUSD?.peggedUSD;
  return typeof v === 'number' ? v : null;
}
/** Transacciones de usuario (sin votos de validadores) al día, a partir de las muestras del RPC. */
export function solanaTxPerDay(
  samples: { numNonVoteTransactions?: number; samplePeriodSecs?: number }[],
): number | null {
  let tx = 0;
  let secs = 0;
  for (const s of samples) {
    if (typeof s.numNonVoteTransactions !== 'number' || !s.samplePeriodSecs) continue;
    tx += s.numNonVoteTransactions;
    secs += s.samplePeriodSecs;
  }
  return secs ? Math.round((tx / secs) * 86_400) : null;
}

export interface ChainsData {
  chains: ChainRow[];
  totalDexVolume24hUsd: number;
}

export const chainsDataset: DatasetDef<ChainsData> = {
  id: 'chains',
  title: 'Volumen DEX y TVL por blockchain (DefiLlama)',
  providers: ['defillama', 'solana'],
  intervalMs: 10 * 60_000,
  async run(ctx) {
    const tasks: Record<string, () => Promise<any>> = {
      tvl: () =>
        ctx.http.json<any[]>('defillama', 'https://api.llama.fi/v2/chains', {
          dataset: ctx.datasetId,
        }),
    };
    tasks.fees = () =>
      ctx.http.json<any>(
        'defillama',
        'https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true',
        { dataset: ctx.datasetId, timeoutMs: 30_000 },
      );
    tasks.stables = () =>
      ctx.http.json<any[]>('defillama', 'https://stablecoins.llama.fi/stablecoinchains', {
        dataset: ctx.datasetId,
      });
    tasks.solana = async () => {
      const j = await ctx.http.json<any>('solana', 'https://api.mainnet-beta.solana.com', {
        dataset: ctx.datasetId,
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: {
          jsonrpc: '2.0',
          id: 1,
          method: 'getRecentPerformanceSamples',
          params: [60],
        },
      });
      if (!Array.isArray(j?.result))
        throw new ApiError('solana', 'parse', j?.error?.message ?? 'Sin muestras de rendimiento');
      return solanaTxPerDay(j.result);
    };
    for (const c of DEX_CHAINS) {
      tasks[c] = () =>
        ctx.http.json(
          'defillama',
          `https://api.llama.fi/overview/dexs/${encodeURIComponent(c)}?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true`,
          { dataset: ctx.datasetId, timeoutMs: 25_000 },
        );
    }
    const r = (await ctx.collect(tasks)) as Record<string, any>;
    const tvlList: any[] = r.tvl ?? [];
    const chains: ChainRow[] = DEX_CHAINS.map((chain) => {
      const d = r[chain];
      const tvl = tvlList.find((x) => String(x.name).toLowerCase() === chain.toLowerCase());
      const chart: [number, number][] = d?.totalDataChart ?? [];
      return {
        chain,
        dexVolume24hUsd: d?.total24h ?? null,
        dexVolume7dUsd: d?.total7d ?? null,
        dexChange1d: d?.change_1d ?? null,
        dexHistory: chart.slice(-30).map(([t, v]) => ({ t: t * 1000, v })),
        tvlUsd: tvl?.tvl ?? null,
        fees24hUsd: chainFees(r.fees?.protocols ?? [], chain),
        stablecoinsUsd: chainStables(r.stables ?? [], chain),
        txPerDay: chain === 'Solana' ? (r.solana ?? null) : null,
      };
    });
    return {
      chains: chains.sort((a, b) => (b.dexVolume24hUsd ?? -1) - (a.dexVolume24hUsd ?? -1)),
      totalDexVolume24hUsd: chains.reduce((s, c) => s + (c.dexVolume24hUsd ?? 0), 0),
    };
  },
};

// ---------------------------------------------------------------------------
// Blockscout: contratos desplegados y actividad por blockchain (EVM)
// ---------------------------------------------------------------------------

/**
 * Con la clave gratuita, la API multichain de Blockscout rechaza algunas cadenas
 * (Base, Polygon, zkSync piden plan de pago). zkSync se consulta en su explorador
 * público sin clave (`publicOnly`). Base y Polygon quedan fuera: su explorador
 * público bloquea las consultas automáticas.
 */
export const BLOCKSCOUT_CHAINS: {
  chain: string;
  chainId: number;
  host: string;
  publicOnly?: boolean;
}[] = [
  { chain: 'Ethereum', chainId: 1, host: 'eth.blockscout.com' },
  { chain: 'Optimism', chainId: 10, host: 'optimism.blockscout.com' },
  { chain: 'Arbitrum', chainId: 42161, host: 'arbitrum.blockscout.com' },
  { chain: 'Gnosis', chainId: 100, host: 'gnosis.blockscout.com' },
  { chain: 'Scroll', chainId: 534352, host: 'scroll.blockscout.com' },
  { chain: 'zkSync Era', chainId: 324, host: 'zksync.blockscout.com', publicOnly: true },
];

export function blockscoutTarget(c: (typeof BLOCKSCOUT_CHAINS)[number], key?: string) {
  if (key && !c.publicOnly) {
    return {
      base: `https://api.blockscout.com/${c.chainId}/api/v2`,
      headers: { authorization: `Bearer ${key}` },
    };
  }
  return { base: `https://${c.host}/api/v2`, headers: {} as Record<string, string> };
}

export interface ContractsRow {
  chain: string;
  totalContracts: number | null;
  newContracts24h: number | null;
  verifiedContracts: number | null;
  newVerified24h: number | null;
  txToday: number | null;
  totalAddresses: number | null;
  avgBlockTimeMs: number | null;
  utilizationPct: number | null;
}

export const contractsDataset: DatasetDef<{ chains: ContractsRow[] }> = {
  id: 'contracts',
  title: 'Contratos desplegados por blockchain (Blockscout)',
  providers: ['blockscout'],
  intervalMs: 15 * 60_000,
  async run(ctx) {
    const key = ctx.cfg.BLOCKSCOUT_API_KEY;
    const tasks: Record<string, () => Promise<any>> = {};
    for (const c of BLOCKSCOUT_CHAINS) {
      tasks[c.chain] = async () => {
        const { base, headers } = blockscoutTarget(c, key);
        const [counters, stats] = await Promise.all([
          ctx.http.json('blockscout', `${base}/smart-contracts/counters`, {
            dataset: ctx.datasetId,
            headers,
          }),
          ctx.http.json('blockscout', `${base}/stats`, { dataset: ctx.datasetId, headers }),
        ]);
        return { counters, stats };
      };
    }
    const r = (await ctx.collect(tasks)) as Record<string, any>;
    const num = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v));
    return {
      chains: BLOCKSCOUT_CHAINS.map(({ chain }) => {
        const d = r[chain];
        return {
          chain,
          totalContracts: num(d?.counters?.smart_contracts),
          newContracts24h: num(d?.counters?.new_smart_contracts_24h),
          verifiedContracts: num(d?.counters?.verified_smart_contracts),
          newVerified24h: num(d?.counters?.new_verified_smart_contracts_24h),
          txToday: num(d?.stats?.transactions_today),
          totalAddresses: num(d?.stats?.total_addresses),
          avgBlockTimeMs: num(d?.stats?.average_block_time),
          utilizationPct: num(d?.stats?.network_utilization_percentage),
        };
      }),
    };
  },
};

// ---------------------------------------------------------------------------
// growthepie: actividad de L2 de Ethereum
// ---------------------------------------------------------------------------

export interface L2Row {
  chain: string;
  txcount: number | null;
  daa: number | null;
  feesUsd: number | null;
  history: { t: number; txcount: number }[];
}

export function parseGrowthepie(rows: any[], names: Record<string, string>): L2Row[] {
  const byChain = new Map<string, Map<string, { date: string; value: number }[]>>();
  for (const r of rows) {
    if (!r?.origin_key || !r?.metric_key) continue;
    const m = byChain.get(r.origin_key) ?? new Map();
    const arr = m.get(r.metric_key) ?? [];
    arr.push({ date: r.date, value: Number(r.value) });
    m.set(r.metric_key, arr);
    byChain.set(r.origin_key, m);
  }
  const latest = (arr?: { date: string; value: number }[]) =>
    arr?.length ? [...arr].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!.value : null;
  return [...byChain.entries()]
    .map(([key, m]) => ({
      chain: names[key] ?? key,
      txcount: latest(m.get('txcount')),
      daa: latest(m.get('daa')),
      feesUsd: latest(m.get('fees_paid_usd')),
      history: (m.get('txcount') ?? [])
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-30)
        .map((x) => ({ t: Date.parse(x.date), txcount: x.value })),
    }))
    .filter((x) => x.txcount !== null)
    .sort((a, b) => (b.txcount ?? 0) - (a.txcount ?? 0));
}

export const l2Dataset: DatasetDef<{ chains: L2Row[] }> = {
  id: 'l2',
  title: 'Actividad de L2 (growthepie)',
  providers: ['growthepie'],
  intervalMs: 60 * 60_000,
  async run(ctx) {
    const master = await ctx.http.json('growthepie', 'https://api.growthepie.com/v1/master.json', {
      dataset: ctx.datasetId,
      timeoutMs: 30_000,
    });
    const names: Record<string, string> = {};
    for (const [k, v] of Object.entries<any>(master?.chains ?? {})) {
      if (v?.deployment === 'DEV' || v?.deployment === 'ARCHIVED') continue;
      names[k] = v?.name ?? k;
    }
    const rows = await ctx.http.json<any[]>(
      'growthepie',
      'https://api.growthepie.com/v1/fundamentals.json',
      {
        dataset: ctx.datasetId,
        timeoutMs: 45_000,
      },
    );
    if (!Array.isArray(rows))
      throw new ApiError('growthepie', 'parse', 'fundamentals.json no es una lista');
    const filtered = rows.filter((r) => names[r.origin_key]);
    return { chains: parseGrowthepie(filtered, names).slice(0, 12) };
  },
};
