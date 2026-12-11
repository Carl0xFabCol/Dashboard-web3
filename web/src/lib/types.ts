export type ProviderStatus = 'up' | 'degraded' | 'down' | 'idle' | 'unconfigured';
export type DatasetStatus = 'loading' | 'ok' | 'partial' | 'error';

export interface ErrorEvent {
  id: number;
  t: number;
  provider: string;
  kind: string;
  message: string;
  status?: number;
  url?: string;
  dataset?: string;
}

export interface ProviderHealth {
  id: string;
  name: string;
  category: string;
  homepage: string;
  docs: string;
  limits: string;
  keyMode: 'none' | 'optional' | 'recommended' | 'required';
  keyEnv?: string;
  signupUrl?: string;
  keyConfigured: boolean | null;
  status: ProviderStatus;
  total: number;
  ok: number;
  errors: number;
  successRate: number | null;
  latency: { last: number | null; p50: number | null; p95: number | null };
  samples: { t: number; ms: number; ok: boolean; status?: number }[];
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  lastError: ErrorEvent | null;
  consecutiveFailures: number;
  rateLimit: { remaining?: number; limit?: number; used?: number; resetAt?: number } | null;
  month: string;
  monthCalls: number;
  monthlyQuota: number | null;
}

export interface SourceError {
  provider: string;
  source: string;
  kind: string;
  kindLabel: string;
  message: string;
  status?: number;
}

export interface DatasetState<T = unknown> {
  id: string;
  title: string;
  providers: string[];
  intervalMs: number;
  status: DatasetStatus;
  data: T | null;
  updatedAt: number | null;
  lastAttemptAt: number | null;
  nextRunAt: number | null;
  durationMs: number | null;
  stale: boolean;
  running: boolean;
  error: SourceError | null;
  sourceErrors: SourceError[];
}

export interface Health {
  now: number;
  mock?: boolean;
  startedAt: number;
  counts: Record<ProviderStatus, number>;
  providers: ProviderHealth[];
  datasets: Omit<DatasetState, 'data'>[];
  events: ErrorEvent[];
}

// ---- Datos de cada dataset (espejo de los tipos del servidor) ----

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

export type VenueKind = 'cex' | 'dex';
export interface ExchangeRow {
  id: string;
  name: string;
  image: string | null;
  kind: VenueKind;
  volumeUsd: number;
  trustScore?: number | null;
  openInterestUsd?: number | null;
  perpetualPairs?: number | null;
  change1d?: number | null;
}
export interface CexAggregateData {
  btcUsd: number;
  spot: ExchangeRow[];
  derivatives: ExchangeRow[];
  dexSpot: ExchangeRow[];
  dexOpenInterest: ExchangeRow[];
  totals: {
    spotVolumeUsd: number;
    derivativesVolumeUsd: number;
    openInterestUsd: number;
    cex: { spotUsd: number; perpsUsd: number; openInterestUsd: number };
    dex: { spotUsd: number | null; perpsUsd: number; openInterestUsd: number | null };
  };
}

export interface VenueRow {
  venue: string;
  kind: VenueKind;
  spotVolumeUsd: number | null;
  futuresVolumeUsd: number | null;
  openInterestUsd: number | null;
  funding: Partial<Record<'BTC' | 'ETH' | 'SOL', number>>;
  topSpot: { symbol: string; volumeUsd: number; changePct: number }[];
}
export interface VenuesData {
  venues: VenueRow[];
  movers: { symbol: string; changePct: number; volumeUsd: number }[];
}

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

export interface ChainRow {
  chain: string;
  dexVolume24hUsd: number | null;
  dexVolume7dUsd: number | null;
  dexChange1d: number | null;
  dexHistory: { t: number; v: number }[];
  tvlUsd: number | null;
  fees24hUsd: number | null;
  stablecoinsUsd: number | null;
  txPerDay: number | null;
}
export interface ChainsData {
  chains: ChainRow[];
  totalDexVolume24hUsd: number;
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

export interface L2Row {
  chain: string;
  txcount: number | null;
  daa: number | null;
  feesUsd: number | null;
  history: { t: number; txcount: number }[];
}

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
export interface EvmSample {
  latestBlock: number;
  gasPriceGwei: number | null;
  sampleBlocks: number;
  avgBlockTimeSec: number | null;
  txInSample: number;
  tps: number | null;
  contractsInSample: number;
  contractsPerDayEst: number | null;
  txPerDayEst: number | null;
}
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

export type HistUnit = 'price' | 'funding' | 'usd' | 'count' | 'fee' | 'index';
export interface HistSeries {
  id: string;
  label: string;
  category: 'Precio' | 'Funding' | 'Flujos' | 'Volumen' | 'On-chain' | 'Comisiones' | 'Mercado';
  unit: HistUnit;
  panel: string;
  panelLabel: string;
  entity: string;
  provider: string;
  points: [number, number][];
}
export interface HistoryData {
  series: HistSeries[];
  missing: { id: string; label: string; reason: string }[];
}

export interface ProtocolRow {
  id: string;
  name: string;
  category: string;
  chains: string[];
  tvlUsd: number | null;
  tvlChange7d: number | null;
  fees24hUsd: number | null;
  fees7dUsd: number | null;
  fees30dUsd: number | null;
  feesChange1d: number | null;
  revenue24hUsd: number | null;
  volume24hUsd: number | null;
}
export interface ProtocolsData {
  protocols: ProtocolRow[];
}

export interface EtfAsset {
  symbol: string;
  lastDate: string | null;
  lastNetFlowUsd: number | null;
  net7dUsd: number | null;
  net30dUsd: number | null;
  days: { t: number; v: number }[];
}
export interface EtfData {
  assets: EtfAsset[];
  others: { symbol: string; date: string; netFlowUsd: number }[];
  updatedAt: string | null;
}
