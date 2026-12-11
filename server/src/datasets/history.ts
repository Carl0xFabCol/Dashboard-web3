import type { DatasetContext, DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';

/*
 * Históricos diarios para comparar series en el tiempo: precio, funding por
 * exchange, flujos a exchanges, volumen, actividad on-chain, comisiones,
 * sentimiento y liquidez. Todo con APIs gratuitas y sin clave.
 * Cada serie se normaliza a un punto por día (00:00 UTC).
 */

export type HistUnit = 'price' | 'funding' | 'usd' | 'count' | 'fee' | 'index';

export interface HistSeries {
  id: string;
  label: string;
  /** Categoría para el selector. */
  category: 'Precio' | 'Funding' | 'Flujos' | 'Volumen' | 'On-chain' | 'Comisiones' | 'Mercado';
  unit: HistUnit;
  /** Las series con el mismo panel comparten eje (misma unidad y escala). */
  panel: string;
  panelLabel: string;
  /** Entidad para el color (exchange o activo). */
  entity: string;
  provider: string;
  points: [number, number][];
}

export interface HistoryData {
  series: HistSeries[];
  /** Series que no se pudieron obtener (se informan, no se inventan). */
  missing: { id: string; label: string; reason: string }[];
}

const DAY = 86_400_000;
export const dayOf = (t: number) => Math.floor(t / DAY) * DAY;
const num = (v: unknown) => (v === undefined || v === null || v === '' ? NaN : Number(v));

/** Agrupa muestras por día UTC y devuelve la media de cada día, ordenado. */
export function dailyMean(samples: [number, number][]): [number, number][] {
  const acc = new Map<number, { s: number; n: number }>();
  for (const [t, v] of samples) {
    if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const d = dayOf(t);
    const a = acc.get(d) ?? { s: 0, n: 0 };
    a.s += v;
    a.n += 1;
    acc.set(d, a);
  }
  return [...acc.entries()].sort((a, b) => a[0] - b[0]).map(([d, a]) => [d, a.s / a.n]);
}

// ----------------------------------------------------------------- parsers

/** Velas diarias de Binance: [openTime, open, high, low, close, vol, closeTime, quoteVol, ...]. */
export function parseKlines(rows: any[]) {
  const ok = Array.isArray(rows) ? rows : [];
  return {
    close: ok.map((k) => [dayOf(Number(k[0])), num(k[4])] as [number, number]),
    quoteVolume: ok.map((k) => [dayOf(Number(k[0])), num(k[7])] as [number, number]),
  };
}

/** Funding (tasa por periodo de 8 h) a % por 8 h, media diaria. */
export const fundingDaily = (samples: [number, number][], hourly = false) =>
  dailyMean(samples.map(([t, r]) => [t, r * (hourly ? 8 : 1) * 100]));

// ----------------------------------------------------------------- fuentes

const FUNDING_DAYS = 90;

async function binanceFunding(ctx: DatasetContext, a: string) {
  const start = Date.now() - FUNDING_DAYS * DAY;
  const j = await ctx.http.json<any[]>(
    'binance',
    `https://fapi.binance.com/fapi/v1/fundingRate?symbol=${a}USDT&startTime=${start}&limit=1000`,
    { dataset: ctx.datasetId },
  );
  if (!Array.isArray(j)) throw new ApiError('binance', 'parse', 'Funding histórico sin datos');
  return fundingDaily(j.map((x) => [Number(x.fundingTime), num(x.fundingRate)]));
}

async function bybitFunding(ctx: DatasetContext, a: string) {
  const start = Date.now() - FUNDING_DAYS * DAY;
  const out: [number, number][] = [];
  let end = Date.now();
  for (let page = 0; page < 4 && end > start; page++) {
    const j = await ctx.http.json<any>(
      'bybit',
      `https://api.bybit.com/v5/market/funding/history?category=linear&symbol=${a}USDT&limit=200&endTime=${end}`,
      { dataset: ctx.datasetId },
    );
    if (String(j?.retCode) !== '0') throw new ApiError('bybit', 'upstream', String(j?.retMsg));
    const list: any[] = j.result?.list ?? [];
    if (!list.length) break;
    for (const x of list) out.push([Number(x.fundingRateTimestamp), num(x.fundingRate)]);
    end = Math.min(...list.map((x) => Number(x.fundingRateTimestamp))) - 1;
  }
  return fundingDaily(out.filter(([t]) => t >= start));
}

async function okxFunding(ctx: DatasetContext, a: string) {
  // OKX solo guarda unos 3 meses; se pagina hacia atrás con "after".
  const out: [number, number][] = [];
  let after = '';
  for (let page = 0; page < 4; page++) {
    const j = await ctx.http.json<any>(
      'okx',
      `https://www.okx.com/api/v5/public/funding-rate-history?instId=${a}-USDT-SWAP&limit=100${after ? `&after=${after}` : ''}`,
      { dataset: ctx.datasetId },
    );
    if (String(j?.code) !== '0') throw new ApiError('okx', 'upstream', String(j?.msg));
    const list: any[] = j.data ?? [];
    if (!list.length) break;
    for (const x of list) out.push([Number(x.fundingTime), num(x.realizedRate ?? x.fundingRate)]);
    after = String(Math.min(...list.map((x) => Number(x.fundingTime))));
    if (list.length < 100) break;
  }
  const start = Date.now() - FUNDING_DAYS * DAY;
  return fundingDaily(out.filter(([t]) => t >= start));
}

async function hyperliquidFunding(ctx: DatasetContext, a: string) {
  // Funding horario; máximo 500 registros por llamada (~20 días).
  const start = Date.now() - FUNDING_DAYS * DAY;
  const out: [number, number][] = [];
  let from = start;
  for (let page = 0; page < 6 && from < Date.now(); page++) {
    const j = await ctx.http.json<any[]>('hyperliquid', 'https://api.hyperliquid.xyz/info', {
      method: 'POST',
      body: { type: 'fundingHistory', coin: a, startTime: from },
      headers: { 'content-type': 'application/json' },
      dataset: ctx.datasetId,
    });
    if (!Array.isArray(j) || !j.length) break;
    for (const x of j) out.push([Number(x.time), num(x.fundingRate)]);
    from = Math.max(...j.map((x) => Number(x.time))) + 1;
    if (j.length < 500) break;
  }
  return fundingDaily(out, true);
}

const CM_METRICS = [
  'FlowInExUSD',
  'FlowOutExUSD',
  'TxCnt',
  'AdrActCnt',
  // El plan gratuito no da comisiones ni valor transferido en USD: se usa la comisión total
  // en moneda nativa y se pasa a USD con el precio diario de Binance.
  'FeeTotNtv',
] as const;

async function coinMetrics(ctx: DatasetContext) {
  const start = new Date(Date.now() - 366 * DAY).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    assets: 'btc,eth',
    metrics: CM_METRICS.join(','),
    frequency: '1d',
    start_time: start,
    page_size: '2000',
    ignore_forbidden_errors: 'true',
    ignore_unsupported_errors: 'true',
  });
  const rows: any[] = [];
  let url: string | null =
    `https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?${params}`;
  for (let page = 0; url && page < 3; page++) {
    const j: any = await ctx.http.json('coinmetrics', url, {
      dataset: ctx.datasetId,
      timeoutMs: 25_000,
    });
    if (!Array.isArray(j?.data))
      throw new ApiError('coinmetrics', 'parse', j?.error?.message ?? 'Respuesta sin datos');
    rows.push(...j.data);
    url = j.next_page_url ?? null;
  }
  return rows;
}

const cmSeries = (rows: any[], asset: string, metric: string, transform = (v: number) => v) =>
  rows
    .filter((r) => r.asset === asset && r[metric] !== undefined && r[metric] !== null)
    .map((r) => [dayOf(Date.parse(r.time)), transform(num(r[metric]))] as [number, number]);

/** Comisión media por transacción en USD = comisión total nativa × precio ÷ transacciones. */
export function feeMeanUsd(
  feeTotNtv: [number, number][],
  txCount: [number, number][],
  price: [number, number][],
): [number, number][] {
  const tx = new Map(txCount);
  const px = new Map(price);
  return feeTotNtv
    .filter(([t]) => (tx.get(t) ?? 0) > 0 && px.has(t))
    .map(([t, fee]) => [t, (fee * px.get(t)!) / tx.get(t)!]);
}

// ----------------------------------------------------------------- dataset

export const historyDataset: DatasetDef<HistoryData> = {
  id: 'history',
  title: 'Históricos para comparar (precio, funding, flujos, volumen, on-chain)',
  providers: ['binance', 'bybit', 'okx', 'hyperliquid', 'coinmetrics', 'alternative', 'defillama'],
  intervalMs: 30 * 60_000,
  async run(ctx) {
    const d = ctx.datasetId;
    const klines = (host: string, path: string, symbol: string) =>
      ctx.http
        .json<any[]>('binance', `https://${host}${path}?symbol=${symbol}&interval=1d&limit=365`, {
          dataset: d,
          timeoutMs: 20_000,
        })
        .then(parseKlines);

    const r = await ctx.collect({
      btcSpot: () => klines('data-api.binance.vision', '/api/v3/klines', 'BTCUSDT'),
      ethSpot: () => klines('data-api.binance.vision', '/api/v3/klines', 'ETHUSDT'),
      btcPerp: () => klines('fapi.binance.com', '/fapi/v1/klines', 'BTCUSDT'),
      btcOi: () =>
        ctx.http
          .json<any[]>(
            'binance',
            'https://fapi.binance.com/futures/data/openInterestHist?symbol=BTCUSDT&period=1d&limit=30',
            { dataset: d },
          )
          .then((j) =>
            (Array.isArray(j) ? j : []).map(
              (x) => [dayOf(Number(x.timestamp)), num(x.sumOpenInterestValue)] as [number, number],
            ),
          ),
      fBinanceBTC: () => binanceFunding(ctx, 'BTC'),
      fBinanceETH: () => binanceFunding(ctx, 'ETH'),
      fBybitBTC: () => bybitFunding(ctx, 'BTC'),
      fBybitETH: () => bybitFunding(ctx, 'ETH'),
      fOkxBTC: () => okxFunding(ctx, 'BTC'),
      fOkxETH: () => okxFunding(ctx, 'ETH'),
      fHlBTC: () => hyperliquidFunding(ctx, 'BTC'),
      fHlETH: () => hyperliquidFunding(ctx, 'ETH'),
      cm: () => coinMetrics(ctx),
      fng: () =>
        ctx.http
          .json<any>('alternative', 'https://api.alternative.me/fng/?limit=365', { dataset: d })
          .then((j) =>
            ((j?.data ?? []) as any[]).map(
              (x) => [dayOf(Number(x.timestamp) * 1000), num(x.value)] as [number, number],
            ),
          ),
      stables: () =>
        ctx.http
          .json<any[]>('defillama', 'https://stablecoins.llama.fi/stablecoincharts/all', {
            dataset: d,
            timeoutMs: 25_000,
          })
          .then((j) =>
            (Array.isArray(j) ? j : []).map(
              (x) =>
                [dayOf(Number(x.date) * 1000), num(x.totalCirculatingUSD?.peggedUSD)] as [
                  number,
                  number,
                ],
            ),
          ),
      dex: () =>
        ctx.http
          .json<any>(
            'defillama',
            'https://api.llama.fi/overview/dexs?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true',
            { dataset: d, timeoutMs: 25_000 },
          )
          .then((j) =>
            ((j?.totalDataChart ?? []) as any[]).map(
              (x) => [dayOf(Number(x[0]) * 1000), num(x[1])] as [number, number],
            ),
          ),
    });

    const series: HistSeries[] = [];
    const missing: HistoryData['missing'] = [];
    const add = (s: Omit<HistSeries, 'points'>, points: [number, number][] | undefined) => {
      const clean = (points ?? [])
        .filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v))
        .sort((a, b) => a[0] - b[0])
        .filter(([t], i, arr) => i === 0 || t !== arr[i - 1][0]);
      // El último día aún no ha cerrado en las fuentes diarias: se mantiene solo si hay datos.
      if (clean.length >= 3) series.push({ ...s, points: clean.slice(-366) });
      else
        missing.push({
          id: s.id,
          label: s.label,
          reason: points ? 'La fuente no devolvió datos suficientes' : 'La fuente falló',
        });
    };

    add(
      {
        id: 'btc-price',
        label: 'Precio BTC',
        category: 'Precio',
        unit: 'price',
        panel: 'btc-price',
        panelLabel: 'Precio BTC (USD)',
        entity: 'btc',
        provider: 'binance',
      },
      r.btcSpot?.close,
    );
    add(
      {
        id: 'eth-price',
        label: 'Precio ETH',
        category: 'Precio',
        unit: 'price',
        panel: 'eth-price',
        panelLabel: 'Precio ETH (USD)',
        entity: 'eth',
        provider: 'binance',
      },
      r.ethSpot?.close,
    );

    const venues = [
      ['Binance', 'binance', r.fBinanceBTC, r.fBinanceETH],
      ['Bybit', 'bybit', r.fBybitBTC, r.fBybitETH],
      ['OKX', 'okx', r.fOkxBTC, r.fOkxETH],
      ['Hyperliquid', 'hyperliquid', r.fHlBTC, r.fHlETH],
    ] as const;
    for (const [name, provider, btc, eth] of venues) {
      add(
        {
          id: `funding-btc-${provider}`,
          label: `Funding BTC ${name}`,
          category: 'Funding',
          unit: 'funding',
          panel: 'funding-btc',
          panelLabel: 'Funding BTC (% cada 8 h, media diaria)',
          entity: name,
          provider,
        },
        btc,
      );
      add(
        {
          id: `funding-eth-${provider}`,
          label: `Funding ETH ${name}`,
          category: 'Funding',
          unit: 'funding',
          panel: 'funding-eth',
          panelLabel: 'Funding ETH (% cada 8 h, media diaria)',
          entity: name,
          provider,
        },
        eth,
      );
    }

    const cm = r.cm ?? [];
    const flow = (asset: 'btc' | 'eth', A: string) => {
      const inflow = cmSeries(cm, asset, 'FlowInExUSD');
      const outflow = cmSeries(cm, asset, 'FlowOutExUSD');
      const outMap = new Map(outflow);
      const net = inflow
        .filter(([t]) => outMap.has(t))
        .map(([t, v]) => [t, v - outMap.get(t)!] as [number, number]);
      const base = {
        category: 'Flujos' as const,
        unit: 'usd' as const,
        provider: 'coinmetrics',
        entity: asset,
      };
      add(
        {
          ...base,
          id: `${asset}-inflow`,
          label: `Depósitos ${A} en exchanges`,
          panel: `${asset}-flows`,
          panelLabel: `Depósitos y retiradas ${A} (USD/día)`,
        },
        r.cm ? inflow : undefined,
      );
      add(
        {
          ...base,
          id: `${asset}-outflow`,
          label: `Retiradas ${A} de exchanges`,
          panel: `${asset}-flows`,
          panelLabel: `Depósitos y retiradas ${A} (USD/día)`,
        },
        r.cm ? outflow : undefined,
      );
      add(
        {
          ...base,
          id: `${asset}-netflow`,
          label: `Flujo neto ${A} a exchanges`,
          panel: `${asset}-netflow`,
          panelLabel: `Flujo neto ${A} a exchanges (USD/día, positivo = entra)`,
        },
        r.cm ? net : undefined,
      );
    };
    flow('btc', 'BTC');
    flow('eth', 'ETH');

    add(
      {
        id: 'btc-vol-spot',
        label: 'Volumen spot BTC/USDT Binance',
        category: 'Volumen',
        unit: 'usd',
        panel: 'btc-volume',
        panelLabel: 'Volumen BTC en Binance (USD/día)',
        entity: 'spot',
        provider: 'binance',
      },
      r.btcSpot?.quoteVolume,
    );
    add(
      {
        id: 'btc-vol-perp',
        label: 'Volumen perpetuo BTC/USDT Binance',
        category: 'Volumen',
        unit: 'usd',
        panel: 'btc-volume',
        panelLabel: 'Volumen BTC en Binance (USD/día)',
        entity: 'perp',
        provider: 'binance',
      },
      r.btcPerp?.quoteVolume,
    );
    add(
      {
        id: 'btc-oi',
        label: 'Interés abierto BTC Binance',
        category: 'Volumen',
        unit: 'usd',
        panel: 'btc-oi',
        panelLabel: 'Interés abierto BTC en Binance (USD, 30 días)',
        entity: 'Binance',
        provider: 'binance',
      },
      r.btcOi as [number, number][] | undefined,
    );
    add(
      {
        id: 'dex-volume',
        label: 'Volumen DEX total',
        category: 'Volumen',
        unit: 'usd',
        panel: 'dex-volume',
        panelLabel: 'Volumen DEX de todas las cadenas (USD/día)',
        entity: 'dex',
        provider: 'defillama',
      },
      r.dex as [number, number][] | undefined,
    );

    for (const [asset, A] of [
      ['btc', 'BTC'],
      ['eth', 'ETH'],
    ] as const) {
      const base = { category: 'On-chain' as const, provider: 'coinmetrics', entity: asset };
      add(
        {
          ...base,
          id: `${asset}-txcnt`,
          label: `Transacciones ${A}`,
          unit: 'count',
          panel: `${asset}-txcnt`,
          panelLabel: `Transacciones ${A} por día`,
        },
        r.cm ? cmSeries(cm, asset, 'TxCnt') : undefined,
      );
      add(
        {
          ...base,
          id: `${asset}-active`,
          label: `Direcciones activas ${A}`,
          unit: 'count',
          panel: `${asset}-active`,
          panelLabel: `Direcciones activas ${A} por día`,
        },
        r.cm ? cmSeries(cm, asset, 'AdrActCnt') : undefined,
      );
      add(
        {
          ...base,
          id: `${asset}-fee`,
          label: `Comisión media ${A}`,
          category: 'Comisiones',
          unit: 'fee',
          panel: `${asset}-fee`,
          panelLabel: `Comisión media por transacción ${A} (USD)`,
        },
        r.cm
          ? feeMeanUsd(
              cmSeries(cm, asset, 'FeeTotNtv'),
              cmSeries(cm, asset, 'TxCnt'),
              (asset === 'btc' ? r.btcSpot : r.ethSpot)?.close ?? [],
            )
          : undefined,
      );
    }

    add(
      {
        id: 'fear-greed',
        label: 'Miedo y codicia',
        category: 'Mercado',
        unit: 'index',
        panel: 'fear-greed',
        panelLabel: 'Índice de miedo y codicia (0 a 100)',
        entity: 'fng',
        provider: 'alternative',
      },
      r.fng as [number, number][] | undefined,
    );
    add(
      {
        id: 'stablecoins',
        label: 'Stablecoins en circulación',
        category: 'Mercado',
        unit: 'usd',
        panel: 'stablecoins',
        panelLabel: 'Stablecoins en circulación (USD)',
        entity: 'stable',
        provider: 'defillama',
      },
      r.stables as [number, number][] | undefined,
    );

    if (!series.length)
      throw new ApiError('binance', 'upstream', 'No se pudo obtener ningún histórico');
    return { series, missing };
  },
};
