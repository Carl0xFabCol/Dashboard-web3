/** Respuestas simuladas: DEX de perpetuos: Hyperliquid (y sus RPC), dYdX, Aster, Lighter y Variational. */
import { rnd, json } from './util.js';

export function mockDex(u: URL, body?: any): Response | undefined {
  const h = u.hostname;
  const p = u.pathname;

  if (h === 'api.hyperliquid.xyz') {
    if (body?.type === 'fundingHistory') {
      const from = Number(body.startTime ?? Date.now() - 20 * 86_400_000);
      const out = [];
      for (let t = from; t < Date.now() && out.length < 500; t += 3_600_000)
        out.push({
          coin: body.coin,
          time: t,
          fundingRate: String(0.0000125 * (1 + Math.sin(t / 3e8)) + rnd(-0.000005, 0.000005)),
        });
      return json(out);
    }
    if (body?.type === 'spotMetaAndAssetCtxs') {
      const names = ['HYPE', 'UBTC', 'UETH', 'PURR', 'USOL', 'FARTCOIN', 'PUMP', 'KNTQ'];
      const tokens = [
        { name: 'USDC', index: 0 },
        ...names.map((name, i) => ({ name, index: i + 1 })),
      ];
      const universe = names.map((_, i) => ({ name: `@${i + 1}`, tokens: [i + 1, 0] }));
      const ctxs = names.map((_, i) => ({
        coin: `@${i + 1}`,
        dayNtlVlm: String((4e8 / (i + 1)) * rnd(0.7, 1.3)),
        markPx: i === 0 ? String(rnd(38, 44)) : '1',
        prevDayPx: i === 0 ? '40' : '1',
      }));
      return json([{ tokens, universe }, ctxs]);
    }
    const coins = [
      'BTC',
      'ETH',
      'SOL',
      'HYPE',
      'XRP',
      'DOGE',
      'SUI',
      'kPEPE',
      'ENA',
      'FARTCOIN',
      'PUMP',
      'AVAX',
      'LINK',
      'WLD',
    ];
    const px: Record<string, number> = { BTC: 90000, ETH: 3100, SOL: 140, HYPE: 40 };
    return json([
      { universe: coins.map((name) => ({ name, szDecimals: 2, maxLeverage: 20 })) },
      coins.map((c, i) => {
        const mark = (px[c] ?? 1) * rnd(0.98, 1.02);
        return {
          dayNtlVlm: String((5e9 / (i + 1)) * rnd(0.7, 1.3)),
          openInterest: String(3e9 / (i + 1) / (px[c] ?? 1)),
          funding: String(rnd(-0.00002, 0.00004)),
          markPx: String(mark),
          prevDayPx: String((px[c] ?? 1) * rnd(0.95, 1.05)),
        };
      }),
    ]);
  }
  if (h === 'rpc.hyperliquid.xyz' || h === 'rpc.elysium.kinetiq.xyz') {
    const calls: any[] = Array.isArray(body) ? body : [body];
    const head = h === 'rpc.elysium.kinetiq.xyz' ? 4_200_000 : 21_500_000;
    const bt = h === 'rpc.elysium.kinetiq.xyz' ? 0.5 : 1;
    return json(
      calls.map((c) => {
        if (c.method === 'eth_blockNumber')
          return { jsonrpc: '2.0', id: c.id, result: `0x${head.toString(16)}` };
        if (c.method === 'eth_gasPrice')
          return {
            jsonrpc: '2.0',
            id: c.id,
            result: `0x${Math.round(rnd(0.1, 2) * 1e9).toString(16)}`,
          };
        const num = parseInt(c.params[0], 16);
        const txs = Array.from({ length: Math.round(rnd(2, 30)) }, () => ({
          to: Math.random() < 0.03 ? null : '0xabc',
        }));
        return {
          jsonrpc: '2.0',
          id: c.id,
          result: {
            number: `0x${num.toString(16)}`,
            timestamp: `0x${Math.round(1.76e9 + (num - head) * bt).toString(16)}`,
            transactions: txs,
          },
        };
      }),
    );
  }
  if (h === 'indexer.dydx.trade') {
    const m: Record<string, any> = {};
    (
      [
        ['BTC', 90000, 1.2e8],
        ['ETH', 3100, 6e7],
        ['SOL', 140, 3e7],
        ['DOGE', 0.3, 8e6],
        ['LINK', 20, 5e6],
      ] as const
    ).forEach(([a, px, vol]) => {
      m[`${a}-USD`] = {
        ticker: `${a}-USD`,
        status: 'ACTIVE',
        oraclePrice: String(px * rnd(0.98, 1.02)),
        volume24H: String(vol * rnd(0.7, 1.3)),
        openInterest: String((vol * 0.8) / px),
        nextFundingRate: String(rnd(-0.00001, 0.00002)),
        priceChange24H: String(px * rnd(-0.04, 0.04)),
      };
    });
    return json({ markets: m });
  }
  if (h === 'fapi.asterdex.com') {
    const syms = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ASTERUSDT', 'BNBUSDT', 'XRPUSDT'];
    if (p.endsWith('/premiumIndex'))
      return json(
        syms.map((symbol) => ({ symbol, lastFundingRate: String(rnd(-0.0001, 0.0002)) })),
      );
    return json(
      syms.map((symbol, i) => ({
        symbol,
        quoteVolume: String((2.5e9 / (i + 1)) * rnd(0.7, 1.3)),
        priceChangePercent: String(rnd(-6, 6)),
      })),
    );
  }
  if (h === 'mainnet.zklighter.elliot.ai') {
    if (p.endsWith('/exchangeStats')) return json({ code: 200, daily_usd_volume: rnd(6e9, 9e9) });
    return json({
      code: 200,
      order_book_details: (
        [
          ['BTC', 90000],
          ['ETH', 3100],
          ['SOL', 140],
          ['HYPE', 40],
        ] as const
      ).map(([symbol, px], i) => ({
        symbol,
        last_trade_price: px,
        daily_quote_token_volume: (3e9 / (i + 1)) * rnd(0.7, 1.3),
        open_interest: 4e8 / (i + 1) / px,
      })),
    });
  }
  if (h === 'omni-client-api.prod.ap-northeast-1.variational.io')
    return json({
      total_volume_24h: String(rnd(1e9, 2e9)),
      open_interest: String(rnd(8e8, 1.2e9)),
      listings: ['BTC', 'ETH', 'SOL'].map((ticker) => ({
        ticker,
        volume_24h: String(rnd(1e8, 5e8)),
        funding: { interval_seconds: 28800, last: { interval_rate: String(rnd(-0.0001, 0.0002)) } },
      })),
    });
  return undefined;
}
