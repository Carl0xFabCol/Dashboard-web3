import type { DatasetDef } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';
import { cg } from '../providers/coingecko.js';
import { parsePerps, parseSpot } from './hyperliquid.js';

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
  /** Exchanges centralizados de spot (CoinGecko, sin los DEX que lista). */
  spot: ExchangeRow[];
  /** Derivados CEX y DEX (CoinGecko), marcados con `kind`. */
  derivatives: ExchangeRow[];
  /** DEX de spot agrupados por protocolo (DefiLlama). */
  dexSpot: ExchangeRow[];
  /** Interés abierto de DEX de perpetuos agrupado por protocolo (DefiLlama). */
  dexOpenInterest: ExchangeRow[];
  totals: {
    spotVolumeUsd: number;
    derivativesVolumeUsd: number;
    openInterestUsd: number;
    cex: { spotUsd: number; perpsUsd: number; openInterestUsd: number };
    dex: { spotUsd: number | null; perpsUsd: number; openInterestUsd: number | null };
  };
}

/**
 * CoinGecko mezcla exchanges centralizados y descentralizados sin marcarlos.
 * Se reconocen los DEX por nombre o id (lista conservadora; lo que no casa cuenta como CEX).
 */
const DEX_PATTERN =
  /\b(hyperliquid|dydx|aster|lighter|edgex|apex|gmx|drift|jupiter|paradex|vertex|bluefin|orderly|aevo|variational|omni|pacifica|hibachi|ethereal|nado|standx|reya|kiloex|myx|zeta|helix|woofi|rabbitx|gains network|gtrade|vest|ostium|avantis|extended|grvt|uniswap|pancakeswap|raydium|orca|meteora|aerodrome|velodrome|curve|sushiswap|balancer|trader joe|camelot|ambient|fluid|dex)\b|swap\b/i;
export const isDexName = (...names: (string | undefined | null)[]) =>
  names.some((n) => !!n && DEX_PATTERN.test(n));

/** DefiLlama lista cada versión (Uniswap V2, V3...): se agrupan por protocolo padre. */
export function groupLlamaProtocols(resp: any): { rows: ExchangeRow[]; total: number | null } {
  const list: any[] = Array.isArray(resp?.protocols) ? resp.protocols : [];
  const groups = new Map<string, ExchangeRow & { best: number }>();
  for (const p of list) {
    const v = Number(p.total24h);
    if (!Number.isFinite(v) || v <= 0) continue;
    const key = String(p.parentProtocol ?? p.slug ?? p.name ?? p.displayName);
    const name = String(
      p.parentProtocol ? cleanVersion(p.displayName ?? p.name) : (p.displayName ?? p.name),
    );
    const g = groups.get(key);
    if (g) {
      g.volumeUsd += v;
      if (v > g.best) {
        g.best = v;
        g.change1d = numOrNull(p.change_1d);
      }
      if (name.length < g.name.length) g.name = name;
    } else
      groups.set(key, {
        id: key,
        name,
        image: p.logo ?? null,
        kind: 'dex',
        volumeUsd: v,
        change1d: numOrNull(p.change_1d),
        best: v,
      });
  }
  const rows = [...groups.values()]
    .map(({ best: _b, ...r }) => r)
    .sort((a, b) => b.volumeUsd - a.volumeUsd);
  const top = Number(resp?.total24h);
  return {
    rows,
    total: Number.isFinite(top) && top > 0 ? top : rows.length ? sumOf(rows) : null,
  };
}

const numOrNull = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const sumOf = (rows: { volumeUsd: number }[]) => rows.reduce((s, r) => s + r.volumeUsd, 0);
/** "Uniswap V3" → "Uniswap"; "Raydium AMM" → "Raydium"; "Hyperliquid Perps" → "Hyperliquid". */
export const cleanVersion = (n: string) =>
  String(n)
    .replace(
      /\s+(v\d+(\.\d+)?|amm|clmm|cpmm|cl|stableswap|perps?|spot orderbook|orderbook|perpetual exchange)$/i,
      '',
    )
    .replace(/\s+(v\d+(\.\d+)?|amm|clmm|cpmm|cl)$/i, '')
    .trim();

const LLAMA_Q = '?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true';

export const cexAggregateDataset: DatasetDef<CexAggregateData> = {
  id: 'cex-aggregate',
  title: 'Ranking de exchanges CEX y DEX (CoinGecko · DefiLlama)',
  providers: ['coingecko', 'defillama'],
  intervalMs: 5 * 60_000,
  async run(ctx) {
    const d = ctx.datasetId;
    const price = await cg(ctx, '/simple/price?ids=bitcoin&vs_currencies=usd');
    const btcUsd = Number(price?.bitcoin?.usd);
    if (!btcUsd) throw new ApiError('coingecko', 'parse', 'No se obtuvo el precio de BTC');
    const r = await ctx.collect({
      spot: () => cg<any[]>(ctx, '/exchanges?per_page=100&page=1'),
      deriv: () =>
        cg<any[]>(ctx, '/derivatives/exchanges?order=open_interest_btc_desc&per_page=100&page=1'),
      dexSpot: () =>
        ctx.http.json('defillama', `https://api.llama.fi/overview/dexs${LLAMA_Q}`, { dataset: d }),
      dexOi: () =>
        ctx.http.json('defillama', `https://api.llama.fi/overview/open-interest${LLAMA_Q}`, {
          dataset: d,
        }),
    });
    const spot: ExchangeRow[] = (r.spot ?? [])
      .filter((e) => !isDexName(e.id, e.name))
      .map((e) => ({
        id: e.id,
        name: e.name,
        image: e.image ?? null,
        kind: 'cex' as const,
        volumeUsd: Number(e.trade_volume_24h_btc ?? 0) * btcUsd,
        trustScore: e.trust_score ?? null,
      }));
    const derivatives: ExchangeRow[] = (r.deriv ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      image: e.image ?? null,
      kind: isDexName(e.id, e.name) ? ('dex' as const) : ('cex' as const),
      volumeUsd: Number(e.trade_volume_24h_btc ?? 0) * btcUsd,
      openInterestUsd: e.open_interest_btc != null ? Number(e.open_interest_btc) * btcUsd : null,
      perpetualPairs: e.number_of_perpetual_pairs ?? null,
    }));
    const dexSpot = r.dexSpot ? groupLlamaProtocols(r.dexSpot) : { rows: [], total: null };
    const oi = r.dexOi ? groupLlamaProtocols(r.dexOi) : { rows: [], total: null };
    const dexOpenInterest = oi.rows.map(({ volumeUsd, ...x }) => ({
      ...x,
      volumeUsd: 0,
      openInterestUsd: volumeUsd,
    }));

    const cexD = derivatives.filter((e) => e.kind === 'cex');
    const dexD = derivatives.filter((e) => e.kind === 'dex');
    const oiSum = (rows: ExchangeRow[]) => rows.reduce((s, e) => s + (e.openInterestUsd ?? 0), 0);
    return {
      btcUsd,
      spot,
      derivatives,
      dexSpot: dexSpot.rows.slice(0, 30),
      dexOpenInterest: dexOpenInterest.slice(0, 30),
      totals: {
        spotVolumeUsd: sumOf(spot),
        derivativesVolumeUsd: sumOf(derivatives),
        openInterestUsd: oiSum(derivatives),
        cex: { spotUsd: sumOf(spot), perpsUsd: sumOf(cexD), openInterestUsd: oiSum(cexD) },
        dex: {
          spotUsd: dexSpot.total,
          perpsUsd: sumOf(dexD),
          // DefiLlama cubre más DEX de perpetuos que CoinGecko; si falla, se usa CoinGecko.
          openInterestUsd: oi.total ?? (dexD.length ? oiSum(dexD) : null),
        },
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
  venue: string;
  kind: VenueKind;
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
  title: 'Spot y perpetuos directos de CEX y DEX',
  providers: ['binance', 'bybit', 'okx', 'hyperliquid', 'dydx', 'aster', 'lighter', 'variational'],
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
      dydx: async () =>
        parseDydx(
          await ctx.http.json('dydx', 'https://indexer.dydx.trade/v4/perpetualMarkets', {
            dataset: d,
            timeoutMs: 25_000,
          }),
        ),
      asterFut: () =>
        ctx.http.json<any[]>('aster', 'https://fapi.asterdex.com/fapi/v1/ticker/24hr', {
          dataset: d,
          timeoutMs: 25_000,
        }),
      asterPremium: () =>
        ctx.http.json<any[]>('aster', 'https://fapi.asterdex.com/fapi/v1/premiumIndex', {
          dataset: d,
        }),
      lighterStats: () =>
        ctx.http.json<any>('lighter', 'https://mainnet.zklighter.elliot.ai/api/v1/exchangeStats', {
          dataset: d,
        }),
      lighterBooks: async () =>
        parseLighterBooks(
          await ctx.http.json(
            'lighter',
            'https://mainnet.zklighter.elliot.ai/api/v1/orderBookDetails?filter=perp',
            { dataset: d, timeoutMs: 25_000 },
          ),
        ),
      variational: async () =>
        parseVariational(
          await ctx.http.json(
            'variational',
            'https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats',
            { dataset: d },
          ),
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

    // --- Aster (API compatible con Binance; BTC/ETH/SOL liquidan funding cada 8 h)
    const asterFunding: VenueRow['funding'] = {};
    for (const p of r.asterPremium ?? []) {
      const a = FUNDING_ASSETS.find((x) => p.symbol === `${x}USDT`);
      if (a && p.lastFundingRate !== undefined) asterFunding[a] = Number(p.lastFundingRate);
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
        kind: 'cex',
        spotVolumeUsd: bSpot?.total ?? null,
        futuresVolumeUsd: bFut,
        openInterestUsd: null, // Binance solo da OI por símbolo; se omite para no gastar peso.
        funding: bFunding,
        topSpot: bSpot?.top ?? [],
      },
      {
        venue: 'Bybit',
        kind: 'cex',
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
        kind: 'cex',
        spotVolumeUsd: r.okxSpot ? sum(okSpotRows) : null,
        futuresVolumeUsd: r.okxSwap ? okSwapUsd : null,
        openInterestUsd: r.okxOi ? okOiList.reduce((s, t) => s + Number(t.oiUsd || 0), 0) : null,
        funding: r.okxFunding ?? {},
        topSpot: top(okSpotRows),
      },
      {
        venue: 'Hyperliquid',
        kind: 'dex',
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
      {
        venue: 'dYdX',
        kind: 'dex',
        spotVolumeUsd: null, // dYdX v4 solo negocia perpetuos.
        futuresVolumeUsd: r.dydx?.volumeUsd ?? null,
        openInterestUsd: r.dydx?.openInterestUsd ?? null,
        // dYdX v4 también paga funding cada hora: se normaliza a 8 h.
        funding: Object.fromEntries(
          Object.entries(r.dydx?.fundingHourly ?? {}).map(([a, v]) => [a, v * 8]),
        ),
        topSpot: [],
      },
      {
        venue: 'Aster',
        kind: 'dex',
        spotVolumeUsd: null, // Solo se leen sus perpetuos.
        futuresVolumeUsd: r.asterFut
          ? r.asterFut
              .filter((t) => quoteOf(t.symbol))
              .reduce((s, t) => s + (Number(t.quoteVolume) || 0), 0)
          : null,
        openInterestUsd: null, // Aster solo da OI por símbolo (como Binance).
        funding: asterFunding,
        topSpot: [],
      },
      {
        venue: 'Lighter',
        kind: 'dex',
        spotVolumeUsd: null,
        // exchangeStats da el volumen total; si falla, se suma el de los libros de perpetuos.
        futuresVolumeUsd:
          numOr(r.lighterStats?.daily_usd_volume) ?? r.lighterBooks?.volumeUsd ?? null,
        openInterestUsd: r.lighterBooks?.openInterestUsd ?? null,
        funding: {}, // Su API pública no da el funding por mercado en el mismo formato: se omite.
        topSpot: [],
      },
      {
        venue: 'Variational',
        kind: 'dex',
        spotVolumeUsd: null,
        futuresVolumeUsd: r.variational?.volumeUsd ?? null,
        openInterestUsd: r.variational?.openInterestUsd ?? null,
        funding: r.variational?.funding8h ?? {},
        topSpot: [],
      },
    ];

    const movers = (bSpot?.rows ?? [])
      .filter((x) => x.volumeUsd > 5_000_000 && x.symbol.endsWith('USDT'))
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
      .slice(0, 10);

    return { venues, movers };
  },
};

/** dYdX v4: `perpetualMarkets` devuelve un mapa por ticker; OI en unidades del activo. */
export function parseDydx(resp: any) {
  const markets: any[] = Object.values(resp?.markets ?? {});
  if (!markets.length) throw new ApiError('dydx', 'parse', 'perpetualMarkets sin mercados');
  const active = markets.filter((m) => !m.status || m.status === 'ACTIVE');
  const fundingHourly: Record<string, number> = {};
  for (const a of FUNDING_ASSETS) {
    const m = active.find((x) => x.ticker === `${a}-USD`);
    if (m && m.nextFundingRate !== undefined) fundingHourly[a] = Number(m.nextFundingRate);
  }
  return {
    volumeUsd: active.reduce((s, m) => s + (Number(m.volume24H) || 0), 0),
    openInterestUsd: active.reduce(
      (s, m) => s + (Number(m.openInterest) || 0) * (Number(m.oraclePrice) || 0),
      0,
    ),
    markets: active.length,
    fundingHourly,
  };
}

const numOr = (v: unknown) => {
  const x = Number(v);
  return v === null || v === undefined || v === '' || !Number.isFinite(x) ? null : x;
};

/** Lighter: libros de perpetuos con volumen diario en USD y OI en unidades del activo. */
export function parseLighterBooks(resp: any) {
  const books: any[] = resp?.order_book_details ?? resp?.orderBookDetails ?? [];
  if (!Array.isArray(books) || !books.length)
    throw new ApiError('lighter', 'parse', 'orderBookDetails sin mercados');
  return {
    volumeUsd: books.reduce((s, b) => s + (numOr(b.daily_quote_token_volume) ?? 0), 0),
    openInterestUsd: books.reduce(
      (s, b) => s + (numOr(b.open_interest) ?? 0) * (numOr(b.last_trade_price) ?? 0),
      0,
    ),
    markets: books.length,
  };
}

/**
 * Variational Omni: `open_interest` global es de doble lado (largos + cortos), así que
 * se divide entre 2 para compararlo con el resto. Funding normalizado a 8 h con su intervalo.
 */
export function parseVariational(resp: any) {
  const listings: any[] = resp?.listings ?? [];
  if (!resp || (!listings.length && resp.total_volume_24h === undefined))
    throw new ApiError('variational', 'parse', 'stats sin mercados');
  const funding8h: Record<string, number> = {};
  for (const a of FUNDING_ASSETS) {
    const l = listings.find((x) => String(x.ticker ?? x.underlying ?? '').toUpperCase() === a);
    const rate = numOr(l?.funding?.last?.interval_rate ?? l?.funding_rate);
    const secs = numOr(l?.funding?.interval_seconds) ?? 28_800;
    if (rate !== null && secs > 0) funding8h[a] = (rate * 28_800) / secs;
  }
  const listOi = listings.reduce(
    (s, l) =>
      s +
      (numOr(l?.open_interest?.long_open_interest) ?? 0) +
      (numOr(l?.open_interest?.short_open_interest) ?? 0),
    0,
  );
  const globalOi = numOr(resp.open_interest);
  return {
    volumeUsd:
      numOr(resp.total_volume_24h) ?? listings.reduce((s, l) => s + (numOr(l.volume_24h) ?? 0), 0),
    openInterestUsd: globalOi !== null ? globalOi / 2 : listOi ? listOi / 2 : null,
    funding8h,
  };
}
