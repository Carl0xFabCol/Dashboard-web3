/** Respuestas simuladas: Exchanges centralizados, CoinGecko y ETF. */
import { rnd, days, json, walk, dayStart } from './util.js';

export function mockCex(u: URL, _body?: any): Response | undefined {
  const h = u.hostname;
  const p = u.pathname;

  if (h === 'api.coingecko.com') {
    if (p.endsWith('/simple/price'))
      return json({
        bitcoin: { usd: rnd(88000, 92000), usd_24h_change: rnd(-3, 3) },
        ethereum: { usd: rnd(3000, 3300), usd_24h_change: rnd(-4, 4) },
        solana: { usd: rnd(130, 150), usd_24h_change: rnd(-6, 6) },
        binancecoin: { usd: rnd(850, 900), usd_24h_change: rnd(-3, 3) },
        ripple: { usd: rnd(2, 2.3), usd_24h_change: rnd(-5, 5) },
        hyperliquid: { usd: rnd(38, 44), usd_24h_change: rnd(-6, 6) },
      });
    if (p.endsWith('/global'))
      return json({
        data: {
          total_market_cap: { usd: 3.1e12 },
          total_volume: { usd: 1.1e11 },
          market_cap_percentage: { btc: 58.2, eth: 12.1 },
          market_cap_change_percentage_24h_usd: rnd(-3, 3),
        },
      });
    if (p.endsWith('/derivatives/exchanges'))
      return json(
        [
          'Binance (Futures)',
          'Bybit (Futures)',
          'OKX (Futures)',
          'Bitget Futures',
          'Gate Futures',
          'Hyperliquid',
          'Aster',
          'Lighter',
          'edgeX',
          'Variational Omni',
          'Paradex',
          'Extended',
          'GRVT',
          'CME Group',
          'Deribit',
          'MEXC Futures',
          'BingX Futures',
        ].map((name, i) => ({
          id: name.toLowerCase().replace(/\W+/g, '_'),
          name,
          image: null,
          open_interest_btc: (380000 / (i + 1)) * rnd(0.8, 1.2),
          trade_volume_24h_btc: (900000 / (i + 1)) * rnd(0.8, 1.2),
          number_of_perpetual_pairs: Math.round(rnd(200, 600)),
        })),
      );
    if (p.endsWith('/exchanges'))
      return json(
        [
          'Binance',
          'Bybit',
          'Coinbase Exchange',
          'OKX',
          'Upbit',
          'Bitget',
          'Gate',
          'MEXC',
          'Kraken',
          'HTX',
          'KuCoin',
          'Crypto.com',
        ].map((name, i) => ({
          id: name.toLowerCase(),
          name,
          image: null,
          trust_score: 10 - (i % 3),
          trade_volume_24h_btc: (160000 / (i + 1.2)) * rnd(0.8, 1.2),
        })),
      );
  }
  if (h === 'data-api.binance.vision' || h === 'fapi.binance.com') {
    if (p.endsWith('/klines')) {
      const sym = u.searchParams.get('symbol') ?? 'BTCUSDT';
      const n = Number(u.searchParams.get('limit') ?? 365);
      const eth = sym.startsWith('ETH');
      const price = walk(n, eth ? 2400 : 62000, 0.06, eth ? 7 : 3);
      const vol = walk(n, h === 'fapi.binance.com' ? 1.6e10 : 2.5e9, 0.25, 11);
      return json(
        days(n).map((t, i) => [
          dayStart(t),
          String(price[i]),
          String(price[i] * 1.02),
          String(price[i] * 0.98),
          String(price[i]),
          '0',
          dayStart(t) + 86_399_999,
          String(vol[i]),
        ]),
      );
    }
    if (p.endsWith('/fundingRate')) {
      const eth = (u.searchParams.get('symbol') ?? '').startsWith('ETH');
      return json(
        Array.from({ length: 270 }, (_, i) => ({
          fundingTime: Date.now() - (270 - i) * 8 * 3_600_000,
          fundingRate: String(0.0001 * Math.sin(i / (eth ? 9 : 12)) + rnd(-0.00004, 0.00006)),
        })),
      );
    }
    if (p.endsWith('/openInterestHist'))
      return json(
        walk(30, 9e9, 0.05, 5).map((v, i) => ({
          timestamp: dayStart(Date.now()) - (29 - i) * 86_400_000,
          sumOpenInterestValue: String(v),
        })),
      );
    if (p.endsWith('premiumIndex'))
      return json(
        ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map((symbol) => ({
          symbol,
          lastFundingRate: String(rnd(-0.0002, 0.0003)),
        })),
      );
    const syms = [
      'BTC',
      'ETH',
      'SOL',
      'XRP',
      'DOGE',
      'BNB',
      'SUI',
      'PEPE',
      'ADA',
      'LINK',
      'AVAX',
      'WIF',
      'TRX',
      'ENA',
    ];
    const scale = h === 'fapi.binance.com' ? 4 : 1;
    return json(
      syms.map((s, i) => ({
        symbol: `${s}USDT`,
        quoteVolume: String((3e9 / (i + 1)) * scale * rnd(0.7, 1.3)),
        priceChangePercent: String(rnd(-12, 12)),
        count: 1000,
      })),
    );
  }
  if (h === 'api.bybit.com') {
    if (p.endsWith('/funding/history')) {
      const end = Number(u.searchParams.get('endTime') ?? Date.now());
      const list = Array.from({ length: 200 }, (_, i) => {
        const t = end - i * 8 * 3_600_000;
        return {
          fundingRateTimestamp: String(t),
          fundingRate: String(0.0001 * Math.sin(t / 3.5e8) + rnd(-0.00005, 0.00005)),
        };
      });
      return json({ retCode: 0, retMsg: 'OK', result: { list } });
    }
    const linear = u.searchParams.get('category') === 'linear';
    const list = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'SUI', 'PEPE'].map((s, i) => ({
      symbol: `${s}USDT`,
      turnover24h: String((1.2e9 / (i + 1)) * (linear ? 5 : 1) * rnd(0.7, 1.3)),
      price24hPcnt: String(rnd(-0.08, 0.08)),
      fundingRate: String(rnd(-0.0002, 0.0003)),
      openInterestValue: String((2.5e9 / (i + 1)) * rnd(0.8, 1.2)),
    }));
    return json({ retCode: 0, retMsg: 'OK', result: { list } });
  }
  if (h === 'www.okx.com') {
    if (p.includes('funding-rate-history')) {
      const after = Number(u.searchParams.get('after') || Date.now());
      const oldest = Date.now() - 92 * 86_400_000;
      const data = Array.from({ length: 100 }, (_, i) => after - (i + 1) * 8 * 3_600_000)
        .filter((t) => t > oldest)
        .map((t) => ({
          fundingTime: String(t),
          realizedRate: String(0.00008 * Math.sin(t / 4e8) + rnd(-0.00004, 0.00005)),
        }));
      return json({ code: '0', data });
    }
    if (p.includes('funding-rate'))
      return json({ code: '0', data: [{ fundingRate: String(rnd(-0.0002, 0.0003)) }] });
    if (p.includes('open-interest'))
      return json({
        code: '0',
        data: ['BTC', 'ETH', 'SOL'].map((s, i) => ({
          instId: `${s}-USDT-SWAP`,
          oiUsd: String((3e9 / (i + 1)) * rnd(0.8, 1.2)),
        })),
      });
    const swap = u.searchParams.get('instType') === 'SWAP';
    return json({
      code: '0',
      data: ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'].map((s, i) => ({
        instId: swap ? `${s}-USDT-SWAP` : `${s}-USDT`,
        last: '100',
        open24h: String(rnd(92, 108)),
        volCcy24h: String(swap ? (2e7 / (i + 1)) * rnd(0.8, 1.2) : (8e8 / (i + 1)) * rnd(0.8, 1.2)),
      })),
    });
  }
  if (h === 'api.cryptoetf.today') {
    const ids: Record<string, [string, number]> = {
      btc: ['BTC', 250],
      eth: ['ETH', 60],
      sol: ['SOL', 8],
      xrp: ['XRP', 5],
      hyp: ['HYPE', 2],
    };
    if (p.endsWith('/flows/summary'))
      return json({
        assets: [...Object.values(ids), ['DOGE', 1], ['LTC', 0.5], ['AVAX', 0.8]].map(
          ([symbol, s]) => ({
            symbol,
            date: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
            netFlowUsdM: Math.round(rnd(-s as number, s as number) * 10) / 10,
          }),
        ),
        updatedAt: new Date().toISOString(),
      });
    const id = p.split('/').pop() ?? '';
    const [symbol, scale] = ids[id] ?? ['BTC', 100];
    return json({
      symbol,
      windowDays: 30,
      days: days(30).map((t) => ({
        date: new Date(t).toISOString().slice(0, 10),
        netFlowUsdM: Math.round(rnd(-scale, scale * 1.3) * 10) / 10,
      })),
    });
  }
  return undefined;
}
