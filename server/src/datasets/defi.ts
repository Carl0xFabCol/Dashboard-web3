import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';

// ---------------------------------------------------------------------------
// Ranking de protocolos (DefiLlama, gratis): TVL, comisiones, ingresos y volumen.
// Los usuarios activos por protocolo solo están en el plan Pro de DefiLlama.
// ---------------------------------------------------------------------------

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

const OVERVIEW = '?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true';
const TOP = 60;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** Las cadenas aparecen en /overview/fees como "protocolos" de categoría Chain: aquí sobran. */
const isChain = (p: any) => String(p?.category ?? '').toLowerCase() === 'chain';

/** Une las tres listas de DefiLlama por id (defillamaId) o, si falta, por nombre. */
export function mergeProtocols(
  tvl: any[],
  fees: any[],
  revenue: any[],
  dexs: any[],
): ProtocolRow[] {
  const keyOf = (p: any) => String(p?.defillamaId ?? p?.id ?? p?.name ?? '');
  const byName = (list: any[]) => new Map(list.map((p) => [String(p?.name).toLowerCase(), p]));
  const index = (list: any[]) => new Map(list.map((p) => [keyOf(p), p]));
  const tvlById = index(tvl);
  const tvlByName = byName(tvl);
  const revById = index(revenue);
  const dexById = index(dexs);
  const find = (m: Map<string, any>, names: Map<string, any>, p: any) =>
    m.get(keyOf(p)) ?? names.get(String(p?.name).toLowerCase());

  const rows = fees
    .filter((p) => !isChain(p) && num(p?.total24h))
    .map((p): ProtocolRow => {
      const t = find(tvlById, tvlByName, p);
      const r = revById.get(keyOf(p));
      const d = dexById.get(keyOf(p));
      return {
        id: keyOf(p),
        name: String(p.displayName ?? p.name),
        category: String(p.category ?? t?.category ?? ''),
        chains: Array.isArray(p.chains) ? p.chains : (t?.chains ?? []),
        tvlUsd: num(t?.tvl),
        tvlChange7d: num(t?.change_7d),
        fees24hUsd: num(p.total24h),
        fees7dUsd: num(p.total7d),
        fees30dUsd: num(p.total30d),
        feesChange1d: num(p.change_1d),
        revenue24hUsd: num(r?.total24h),
        volume24hUsd: num(d?.total24h),
      };
    });
  return rows.sort((a, b) => (b.fees24hUsd ?? 0) - (a.fees24hUsd ?? 0)).slice(0, TOP);
}

export const protocolsDataset: DatasetDef<ProtocolsData> = {
  id: 'protocols',
  title: 'Ranking de protocolos (DefiLlama)',
  providers: ['defillama'],
  intervalMs: 30 * 60_000,
  async run(ctx) {
    const get = (url: string) =>
      ctx.http.json<any>('defillama', url, { dataset: ctx.datasetId, timeoutMs: 30_000 });
    const r = (await ctx.collect({
      fees: () => get(`https://api.llama.fi/overview/fees${OVERVIEW}`),
      revenue: () => get(`https://api.llama.fi/overview/fees${OVERVIEW}&dataType=dailyRevenue`),
      dexs: () => get(`https://api.llama.fi/overview/dexs${OVERVIEW}`),
      tvl: () => get('https://api.llama.fi/protocols'),
    })) as Record<string, any>;
    if (!r.fees?.protocols) throw new ApiError('defillama', 'parse', 'Sin lista de comisiones');
    return {
      protocols: mergeProtocols(
        Array.isArray(r.tvl) ? r.tvl : [],
        r.fees.protocols,
        r.revenue?.protocols ?? [],
        r.dexs?.protocols ?? [],
      ),
    };
  },
};

// ---------------------------------------------------------------------------
// Flujos de los ETF al contado (cryptoetf.today, clave gratuita, últimos 30 días).
// El plan gratuito exige enlazar a cryptoetf.today junto a los datos.
// ---------------------------------------------------------------------------

/** Activos con ETF que se muestran (id de la ruta en la API → símbolo). */
export const ETF_ASSETS = [
  ['btc', 'BTC'],
  ['eth', 'ETH'],
  ['sol', 'SOL'],
  ['xrp', 'XRP'],
  ['hyp', 'HYPE'],
] as const;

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
  /** Resumen de todos los activos con ETF (último día). */
  others: { symbol: string; date: string; netFlowUsd: number }[];
  updatedAt: string | null;
}

const M = 1e6;
export function parseEtfFlows(symbol: string, j: any): EtfAsset {
  const days: { t: number; v: number }[] = (Array.isArray(j?.days) ? j.days : [])
    .filter((d: any) => typeof d?.netFlowUsdM === 'number' && typeof d?.date === 'string')
    .map((d: any) => ({ t: Date.parse(`${d.date}T00:00:00Z`), v: d.netFlowUsdM * M }));
  // Los días aún sin publicar (hoy) y los festivos llegan a 0 al final: no cuentan como último día.
  while (days.length && days.at(-1)!.v === 0) days.pop();
  const sum = (n: number) => (days.length ? days.slice(-n).reduce((s, d) => s + d.v, 0) : null);
  const last = days.at(-1);
  return {
    symbol,
    lastDate: last ? new Date(last.t).toISOString().slice(0, 10) : null,
    lastNetFlowUsd: last?.v ?? null,
    net7dUsd: sum(7),
    net30dUsd: sum(30),
    days,
  };
}

export const etfDataset: DatasetDef<EtfData> = {
  id: 'etf',
  title: 'Flujos de ETF al contado (cryptoetf.today)',
  providers: ['cryptoetf'],
  intervalMs: 60 * 60_000,
  async run(ctx) {
    const key = ctx.cfg.ETF_API_KEY;
    if (!key) throw new ApiError('cryptoetf', 'unconfigured', 'Falta ETF_API_KEY en .env');
    const get = (path: string) =>
      ctx.http.json<any>('cryptoetf', `https://api.cryptoetf.today/v1${path}`, {
        dataset: ctx.datasetId,
        headers: { 'x-api-key': key },
      });
    const tasks: Record<string, () => Promise<any>> = { summary: () => get('/flows/summary') };
    for (const [id] of ETF_ASSETS) tasks[id] = () => get(`/flows/${id}`);
    const r = (await ctx.collect(tasks)) as Record<string, any>;
    const assets = ETF_ASSETS.map(([id, symbol]) => r[id] && parseEtfFlows(symbol, r[id])).filter(
      (a): a is EtfAsset => !!a && a.days.length > 0,
    );
    if (!assets.length && !r.summary) throw new ApiError('cryptoetf', 'parse', 'Sin datos de ETF');
    const shown = new Set<string>(ETF_ASSETS.map(([, s]) => s));
    const others = (r.summary?.assets ?? [])
      .filter((a: any) => typeof a?.netFlowUsdM === 'number' && !shown.has(String(a.symbol)))
      .map((a: any) => ({
        symbol: String(a.symbol),
        date: String(a.date),
        netFlowUsd: a.netFlowUsdM * M,
      }));
    return { assets, others, updatedAt: r.summary?.updatedAt ?? null };
  },
};
