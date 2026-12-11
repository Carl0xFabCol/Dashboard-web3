import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';
import { cg } from '../providers/coingecko.js';
import { parsePerps, parseSpot } from './hyperliquid.js';

export interface ExchangeRow {
  id: string;
  name: string;
  image: string | null;
  volumeUsd: number;
  trustScore?: number | null;
  openInterestUsd?: number | null;
  perpetualPairs?: number | null;
}

export interface CexAggregateData {
  btcUsd: number;
  spot: ExchangeRow[];
  derivatives: ExchangeRow[];
  totals: { spotVolumeUsd: number; derivativesVolumeUsd: number; openInterestUsd: number };
}

export const cexAggregateDataset: DatasetDef<CexAggregateData> = {
  id: 'cex-aggregate',
  title: 'Volumen por exchange (CoinGecko)',
  providers: ['coingecko'],
  intervalMs: 5 * 60_000,
  async run(ctx) {
    const price = await cg(ctx, '/simple/price?ids=bitcoin&vs_currencies=usd');
    const btcUsd = Number(price?.bitcoin?.usd);
    if (!btcUsd) throw new ApiError('coingecko', 'parse', 'No se obtuvo el precio de BTC');
    const r = await ctx.collect({
      spot: () => cg<any[]>(ctx, '/exchanges?per_page=20&page=1'),
      deriv: () =>
        cg<any[]>(ctx, '/derivatives/exchanges?order=open_interest_btc_desc&per_page=20&page=1'),
    });
    const spot: ExchangeRow[] = (r.spot ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      image: e.image ?? null,
      volumeUsd: Number(e.trade_volume_24h_btc ?? 0) * btcUsd,
      trustScore: e.trust_score ?? null,
    }));
    const derivatives: ExchangeRow[] = (r.deriv ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      image: e.image ?? null,
      volumeUsd: Number(e.trade_volume_24h_btc ?? 0) * btcUsd,
      openInterestUsd: e.open_interest_btc != null ? Number(e.open_interest_btc) * btcUsd : null,
      perpetualPairs: e.number_of_perpetual_pairs ?? null,
    }));
    return {
      btcUsd,
      spot,
      derivatives,
      totals: {
        spotVolumeUsd: spot.reduce((s, e) => s + e.volumeUsd, 0),
        derivativesVolumeUsd: derivatives.reduce((s, e) => s + e.volumeUsd, 0),
        openInterestUsd: derivatives.reduce((s, e) => s + (e.openInterestUsd ?? 0), 0),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Exchanges directos (sin clave): Binance, Bybit, OKX
// ---------------------------------------------------------------------------

const STABLE_QUOTES = ['USDT', 'USDC', 'FDUSD', 'USD'];
const FUNDING_ASSETS = ['BTC', 'ETH', 'SOL'] as const;

export interface VenueRow {
  venue: 'Binance' | 'Bybit' | 'OKX' | 'Hyperliquid';
  spotVolumeUsd: number | null;
  futuresVolumeUsd: number | null;
  openInterestUsd: number | null;
  funding: Partial<Record<(typeof FUNDING_ASSETS)[number], number>>;
  topSpot: { symbol: string; volumeUsd: number; changePct: number }[];
}

export interface VenuesData {
  venues: VenueRow[];
  movers: { symbol: string; changePct: number; volumeUsd: number }[];
}

const quoteOf = (symbol: string) => STABLE_QUOTES.find((q) => symbol.endsWith(q));

export function aggregateBinanceSpot(tickers: any[]) {
  const rows = tickers
    .filter((t) => quoteOf(t.symbol) && Number(t.count) > 0)
    .map((t) => ({
      symbol: t.symbol as string,
      volumeUsd: Number(t.quoteVolume),
      changePct: Number(t.priceChangePercent),
    }));
  return {
    total: rows.reduce((s, r) => s + r.volumeUsd, 0),
    top: [...rows].sort((a, b) => b.volumeUsd - a.volumeUsd).slice(0, 8),
    rows,
  };
}

export const venuesDataset: DatasetDef<VenuesData> = {
  id: 'venues',
  title: 'Spot y futuros directos (Binance · Bybit · OKX · Hyperliquid)',
  providers: ['binance', 'bybit', 'okx', 'hyperliquid'],
  intervalMs: 2 * 60_000,
  async run(ctx) {
    const d = ctx.datasetId;
    // Bybit y OKX devuelven retCode/code != 0 en errores con HTTP 200.
    const check = (provider: string, j: any, codeField: 'retCode' | 'code') => {
      if (j && String(j[codeField]) !== '0')
        throw new ApiError(provider, 'upstream', String(j.retMsg ?? j.msg));
      return j;
    };

    const r = await ctx.collect({
      binanceSpot: () =>
        ctx.http.json<any[]>('binance', 'https://data-api.binance.vision/api/v3/ticker/24hr', {
          dataset: d,
          timeoutMs: 25_000,
        }),
      binanceFut: () =>
        ctx.http.json<any[]>('binance', 'https://fapi.binance.com/fapi/v1/ticker/24hr', {
          dataset: d,
          timeoutMs: 25_000,
        }),
      binancePremium: () =>
        ctx.http.json<any[]>('binance', 'https://fapi.binance.com/fapi/v1/premiumIndex', {
          dataset: d,
        }),
      bybitSpot: () =>
        ctx.http
          .json('bybit', 'https://api.bybit.com/v5/market/tickers?category=spot', { dataset: d })
          .then((j) => check('bybit', j, 'retCode')),
      bybitLinear: () =>
        ctx.http
          .json('bybit', 'https://api.bybit.com/v5/market/tickers?category=linear', { dataset: d })
          .then((j) => check('bybit', j, 'retCode')),
      okxSpot: () =>
        ctx.http
          .json('okx', 'https://www.okx.com/api/v5/market/tickers?instType=SPOT', { dataset: d })
          .then((j) => check('okx', j, 'code')),
      okxSwap: () =>
        ctx.http
          .json('okx', 'https://www.okx.com/api/v5/market/tickers?instType=SWAP', { dataset: d })
          .then((j) => check('okx', j, 'code')),
      okxOi: () =>
        ctx.http
          .json('okx', 'https://www.okx.com/api/v5/public/open-interest?instType=SWAP', {
            dataset: d,
          })
          .then((j) => check('okx', j, 'code')),
      hlPerps: async () =>
        parsePerps(
          await ctx.http.json('hyperliquid', 'https://api.hyperliquid.xyz/info', {
            method: 'POST',
            body: { type: 'metaAndAssetCtxs' },
            headers: { 'content-type': 'application/json' },
            dataset: d,
          }),
        ),
      hlSpot: async () =>
        parseSpot(
          await ctx.http.json('hyperliquid', 'https://api.hyperliquid.xyz/info', {
            method: 'POST',
            body: { type: 'spotMetaAndAssetCtxs' },
            headers: { 'content-type': 'application/json' },
            dataset: d,
          }),
        ),
      okxFunding: async () => {
        const out: Record<string, number> = {};
        for (const a of FUNDING_ASSETS) {
          const j = await ctx.http.json(
            'okx',
            `https://www.okx.com/api/v5/public/funding-rate?instId=${a}-USDT-SWAP`,
            { dataset: d },
          );
          out[a] = Number(j?.data?.[0]?.fundingRate);
        }
        return out;
      },
    });

    // --- Binance
    const bSpot = r.binanceSpot ? aggregateBinanceSpot(r.binanceSpot) : null;
    const bFut = r.binanceFut
      ? r.binanceFut.filter((t) => quoteOf(t.symbol)).reduce((s, t) => s + Number(t.quoteVolume), 0)
      : null;
    const bFunding: VenueRow['funding'] = {};
    for (const p of r.binancePremium ?? []) {
      const a = FUNDING_ASSETS.find((x) => p.symbol === `${x}USDT`);
      if (a) bFunding[a] = Number(p.lastFundingRate);
    }

    // --- Bybit
    const bySpotList: any[] = r.bybitSpot?.result?.list ?? [];
    const byLinList: any[] = r.bybitLinear?.result?.list ?? [];
    const bySpotRows = bySpotList
      .filter((t) => quoteOf(t.symbol))
      .map((t) => ({
        symbol: t.symbol,
        volumeUsd: Number(t.turnover24h),
        changePct: Number(t.price24hPcnt) * 100,
      }));
    const byFunding: VenueRow['funding'] = {};
    for (const t of byLinList) {
      const a = FUNDING_ASSETS.find((x) => t.symbol === `${x}USDT`);
      if (a) byFunding[a] = Number(t.fundingRate);
    }

    // --- OKX
    const okSpotList: any[] = r.okxSpot?.data ?? [];
    const okSwapList: any[] = r.okxSwap?.data ?? [];
    const okOiList: any[] = r.okxOi?.data ?? [];
    const okSpotRows = okSpotList
      .filter((t) => /-(USDT|USDC|USD)$/.test(t.instId))
      .map((t) => {
        const last = Number(t.last);
        const open = Number(t.open24h);
        return {
          symbol: t.instId.replace('-', ''),
          volumeUsd: Number(t.volCcy24h),
          changePct: open ? ((last - open) / open) * 100 : 0,
        };
      });
    const okSwapUsd = okSwapList
      .filter((t) => /-USDT-SWAP$|-USDC-SWAP$/.test(t.instId))
      .reduce((s, t) => s + Number(t.volCcy24h) * Number(t.last), 0);

    const sum = (rows: { volumeUsd: number }[]) =>
      rows.reduce((s, x) => s + (Number.isFinite(x.volumeUsd) ? x.volumeUsd : 0), 0);
    const top = (rows: VenueRow['topSpot']) =>
      [...rows].sort((a, b) => b.volumeUsd - a.volumeUsd).slice(0, 8);

    const venues: VenueRow[] = [
      {
        venue: 'Binance',
        spotVolumeUsd: bSpot?.total ?? null,
        futuresVolumeUsd: bFut,
        openInterestUsd: null, // Binance solo da OI por símbolo; se omite para no gastar peso.
        funding: bFunding,
        topSpot: bSpot?.top ?? [],
      },
      {
        venue: 'Bybit',
        spotVolumeUsd: r.bybitSpot ? sum(bySpotRows) : null,
        futuresVolumeUsd: r.bybitLinear
          ? byLinList.reduce((s, t) => s + Number(t.turnover24h || 0), 0)
          : null,
        openInterestUsd: r.bybitLinear
          ? byLinList.reduce((s, t) => s + Number(t.openInterestValue || 0), 0)
          : null,
        funding: byFunding,
        topSpot: top(bySpotRows),
      },
      {
        venue: 'OKX',
        spotVolumeUsd: r.okxSpot ? sum(okSpotRows) : null,
        futuresVolumeUsd: r.okxSwap ? okSwapUsd : null,
        openInterestUsd: r.okxOi ? okOiList.reduce((s, t) => s + Number(t.oiUsd || 0), 0) : null,
        funding: r.okxFunding ?? {},
        topSpot: top(okSpotRows),
      },
      {
        venue: 'Hyperliquid',
        spotVolumeUsd: r.hlSpot?.volumeUsd ?? null,
        futuresVolumeUsd: r.hlPerps?.volumeUsd ?? null,
        openInterestUsd: r.hlPerps?.openInterestUsd ?? null,
        // Hyperliquid paga funding cada hora: se normaliza a 8 h para compararlo.
        funding: Object.fromEntries(
          FUNDING_ASSETS.map((a) => [a, r.hlPerps?.fundingHourly?.[a]])
            .filter(([, v]) => typeof v === 'number')
            .map(([a, v]) => [a, (v as number) * 8]),
        ),
        topSpot: (r.hlSpot?.top ?? []).map((t: any) => ({
          symbol: t.name,
          volumeUsd: t.volumeUsd,
          changePct: t.changePct ?? 0,
        })),
      },
    ];

    const movers = (bSpot?.rows ?? [])
      .filter((x) => x.volumeUsd > 5_000_000 && x.symbol.endsWith('USDT'))
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
      .slice(0, 10);

    return { venues, movers };
  },
};
