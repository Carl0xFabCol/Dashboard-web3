/**
 * fetch simulado para desarrollo sin red (MOCK_APIS=true).
 * Devuelve respuestas con la misma forma que las APIs reales, con valores
 * aleatorios verosímiles, latencia variable y algún fallo ocasional para
 * poder ver el panel de estado y el manejo de errores en acción.
 * NUNCA se usa si MOCK_APIS no está activado.
 */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const days = (n: number) =>
  Array.from({ length: n }, (_, i) => Date.now() - (n - 1 - i) * 86_400_000);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Paseo aleatorio determinista por día, para que los históricos tengan forma creíble. */
function walk(n: number, start: number, vol: number, seed = 1) {
  let x = start;
  let r = seed;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5;
  return Array.from({ length: n }, () => (x = Math.max(start * 0.2, x * (1 + rand() * vol))));
}
const dayStart = (t: number) => Math.floor(t / 86_400_000) * 86_400_000;

const MOCK_PROTOCOLS: [string, string, number][] = [
  ['Tether', 'Stablecoin Issuer', 2.1e7],
  ['Circle', 'Stablecoin Issuer', 7e6],
  ['Uniswap', 'Dexs', 3.2e6],
  ['Hyperliquid', 'Derivatives', 3e6],
  ['PancakeSwap', 'Dexs', 1.9e6],
  ['Aave', 'Lending', 2.4e6],
  ['Lido', 'Liquid Staking', 2.8e6],
  ['Pump', 'Launchpad', 1.5e6],
  ['Jupiter', 'Dexs', 1.2e6],
  ['Raydium', 'Dexs', 9e5],
  ['Ethena', 'Basis Trading', 1.1e6],
  ['Sky', 'CDP', 8e5],
];

const FAIL_RATE: Record<string, number> = {
  'mempool.space': 0.25,
  'zksync.blockscout.com': 1,
  'api.growthepie.com': 0.1,
};

function respond(u: URL, body?: any): Response {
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
  if (h === 'community-api.coinmetrics.io') {
    const start = u.searchParams.get('start_time');
    const n = start ? Math.round((Date.now() - Date.parse(start)) / 86_400_000) : 45;
    const data = ['btc', 'eth'].flatMap((asset) => {
      const big = asset === 'btc' ? 1 : 0.6;
      const tx = walk(n, asset === 'eth' ? 1.4e6 : 4.5e5, 0.06, asset === 'eth' ? 21 : 13);
      const fee = walk(n, asset === 'eth' ? 0.9 : 2.2, 0.12, asset === 'eth' ? 4 : 9);
      return days(n).map((t, i) => ({
        asset,
        time: new Date(dayStart(t)).toISOString(),
        FlowInExUSD: String(rnd(1.5e9, 3e9) * big),
        FlowOutExUSD: String(rnd(1.5e9, 3.2e9) * big),
        TxTfrValAdjUSD: String(rnd(8e9, 1.6e10) * big),
        TxCnt: String(Math.round(tx[i])),
        AdrActCnt: String(Math.round(rnd(6e5, 9e5))),
        FeeTotNtv: String((fee[i] * tx[i]) / (asset === 'eth' ? 2400 : 62000)),
      }));
    });
    return json({ data });
  }
  if (h === 'api.llama.fi') {
    if (p === '/overview/fees') {
      const rev = u.searchParams.get('dataType') === 'dailyRevenue';
      return json({
        protocols: [
          ...MOCK_PROTOCOLS.map(([name, cat, fees], i) => ({
            defillamaId: String(i + 1),
            name,
            category: cat,
            chains: ['Ethereum', 'Arbitrum', 'Base'].slice(0, (i % 3) + 1),
            total24h: fees * (rev ? 0.35 : 1) * rnd(0.85, 1.15),
            total7d: fees * 7,
            total30d: fees * 30,
            change_1d: rnd(-15, 15),
          })),
          ...[
            ['Ethereum', 4e6],
            ['Solana', 2.5e6],
            ['BSC', 1.1e6],
            ['Base', 4e5],
            ['Tron', 1.8e6],
            ['Hyperliquid L1', 2e5],
          ].map(([name, v]) => ({
            name,
            category: 'Chain',
            total24h: (v as number) * rnd(0.8, 1.2),
          })),
        ],
      });
    }
    if (p === '/protocols')
      return json(
        MOCK_PROTOCOLS.map(([name, category, fees], i) => ({
          id: String(i + 1),
          name,
          category,
          chains: ['Ethereum'],
          tvl: fees * rnd(400, 3000),
          change_7d: rnd(-12, 12),
        })),
      );
    if (p === '/overview/dexs' && u.searchParams.get('excludeTotalDataChart') === 'true') {
      const protocols = [
        ...MOCK_PROTOCOLS.filter(([, c]) => c === 'Dexs').map(([name, , fees]) => ({
          defillamaId: String(MOCK_PROTOCOLS.findIndex(([n]) => n === name) + 1),
          name,
          displayName: name,
          total24h: fees * rnd(250, 400),
          change_1d: rnd(-20, 20),
        })),
        // Versiones de un mismo protocolo: el servidor las agrupa por parentProtocol.
        ...[
          'Aerodrome Slipstream',
          'Aerodrome V1',
          'Hyperliquid Spot Orderbook',
          'Orca',
          'Meteora DLMM',
        ].map((name, i) => ({
          defillamaId: `x${i}`,
          name,
          displayName: name,
          parentProtocol: name.startsWith('Aerodrome') ? 'parent#aerodrome' : undefined,
          total24h: (9e8 / (i + 1)) * rnd(0.7, 1.3),
          change_1d: rnd(-20, 20),
        })),
      ];
      return json({
        total24h: protocols.reduce((a, x) => a + x.total24h, 0) * 1.25,
        protocols,
      });
    }
    if (p === '/overview/open-interest')
      return json({
        protocols: [
          ['Hyperliquid Perps', 1.5e10],
          ['Aster Perps', 3.1e9],
          ['Lighter', 1.6e9],
          ['edgeX', 9e8],
          ['Jupiter Perpetual Exchange', 7e8],
          ['GMX V2 Perps', 4.2e8],
          ['dYdX V4', 2.4e8],
          ['Drift Trade', 2.1e8],
        ].map(([name, v]) => ({
          name,
          displayName: name,
          total24h: (v as number) * rnd(0.9, 1.1),
          change_1d: rnd(-8, 8),
        })),
      });
    if (p === '/overview/dexs')
      return json({
        totalDataChart: walk(365, 9e9, 0.15, 17).map((v, i) => [
          Math.floor((dayStart(Date.now()) - (364 - i) * 86_400_000) / 1000),
          v,
        ]),
      });
    if (p === '/v2/chains')
      return json(
        [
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
        ].map((name, i) => ({ name, tvl: (6e10 / (i + 1)) * rnd(0.8, 1.2) })),
      );
    if (p.startsWith('/v2/historicalChainTvl/')) {
      const big = p.includes('Elysium') ? 8e6 : 2.2e9;
      return json(
        days(60).map((t) => ({ date: Math.floor(t / 1000), tvl: big * rnd(0.85, 1.15) })),
      );
    }
    const chain = decodeURIComponent(p.split('/').pop() ?? '');
    const base =
      {
        Ethereum: 2.5e9,
        Solana: 3e9,
        BSC: 2e9,
        Base: 1.2e9,
        Arbitrum: 8e8,
        'Hyperliquid L1': 3e8,
        Polygon: 2e8,
        Avalanche: 1.5e8,
        Optimism: 1e8,
        Sui: 3e8,
        Tron: 1e8,
      }[chain] ?? 1e8;
    return json({
      total24h: base * rnd(0.8, 1.2),
      total7d: base * 7,
      change_1d: rnd(-20, 20),
      totalDataChart: days(30).map((t) => [Math.floor(t / 1000), base * rnd(0.6, 1.4)]),
    });
  }
  if (h === 'stablecoins.llama.fi' && p.endsWith('/stablecoincharts/all'))
    return json(
      walk(365, 2.3e11, 0.01, 19).map((v, i) => ({
        date: String(Math.floor((dayStart(Date.now()) - (364 - i) * 86_400_000) / 1000)),
        totalCirculatingUSD: { peggedUSD: v },
      })),
    );
  if (h === 'stablecoins.llama.fi' && p === '/stablecoinchains')
    return json(
      [
        ['Ethereum', 1.6e11],
        ['Tron', 7.5e10],
        ['Solana', 1.4e10],
        ['BSC', 1.2e10],
        ['Base', 4.5e9],
        ['Arbitrum', 3.5e9],
        ['Hyperliquid L1', 5e9],
      ].map(([name, v]) => ({ name, totalCirculatingUSD: { peggedUSD: v } })),
    );
  if (h === 'stablecoins.llama.fi')
    return json({
      peggedAssets: [
        ['USDT', 1.85e11],
        ['USDC', 7.6e10],
        ['USDe', 9e9],
        ['DAI', 5e9],
        ['USDS', 7e9],
        ['PYUSD', 2.5e9],
      ].map(([symbol, v]) => ({ symbol, circulating: { peggedUSD: v } })),
    });
  if (h.endsWith('blockscout.com')) {
    if (p.endsWith('/counters'))
      return json({
        smart_contracts: String(Math.round(rnd(1e6, 9e7))),
        verified_smart_contracts: String(Math.round(rnd(1e4, 9e5))),
        new_smart_contracts_24h: String(Math.round(rnd(800, 60000))),
        new_verified_smart_contracts_24h: String(Math.round(rnd(10, 300))),
      });
    return json({
      transactions_today: String(Math.round(rnd(5e5, 1.2e7))),
      total_addresses: String(Math.round(rnd(1e7, 4e8))),
      average_block_time: rnd(250, 12000),
      network_utilization_percentage: rnd(20, 90),
    });
  }
  if (h === 'api.growthepie.com') {
    const chains = {
      base: 'Base',
      arbitrum: 'Arbitrum One',
      optimism: 'OP Mainnet',
      zksync_era: 'ZKsync Era',
      linea: 'Linea',
      scroll: 'Scroll',
      unichain: 'Unichain',
      mantle: 'Mantle',
    };
    if (p.endsWith('master.json'))
      return json({
        chains: Object.fromEntries(
          Object.entries(chains).map(([k, name]) => [k, { name, deployment: 'PROD' }]),
        ),
      });
    return json(
      Object.keys(chains).flatMap((k, i) =>
        days(30).flatMap((t) => [
          {
            origin_key: k,
            metric_key: 'txcount',
            date: new Date(t).toISOString().slice(0, 10),
            value: (1.2e7 / (i + 1)) * rnd(0.8, 1.2),
          },
          {
            origin_key: k,
            metric_key: 'daa',
            date: new Date(t).toISOString().slice(0, 10),
            value: (1e6 / (i + 1)) * rnd(0.8, 1.2),
          },
        ]),
      ),
    );
  }
  if (h === 'api.alternative.me')
    return json({
      data: days(Number(u.searchParams.get('limit') ?? 30))
        .reverse()
        .map((t, i) => ({
          value: String(Math.round(i === 0 ? 38 : rnd(20, 75))),
          value_classification: 'Fear',
          timestamp: String(Math.floor(t / 1000)),
        })),
    });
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
  if (h === 'api.mainnet-beta.solana.com')
    return json({
      jsonrpc: '2.0',
      id: 1,
      result: Array.from({ length: 60 }, () => ({
        numTransactions: Math.round(rnd(250000, 300000)),
        numNonVoteTransactions: Math.round(rnd(50000, 80000)),
        samplePeriodSecs: 60,
      })),
    });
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
  if (h === 'mempool.space')
    return json({ fastestFee: 6, halfHourFee: 4, hourFee: 3, economyFee: 2, minimumFee: 1 });
  if (h === 'api.etherscan.io')
    return json({
      status: '1',
      result: {
        SafeGasPrice: '0.8',
        ProposeGasPrice: '1.1',
        FastGasPrice: '1.6',
        suggestBaseFee: '0.7',
      },
    });
  return json({ error: 'mock: ruta no simulada' }, 404);
}

export const mockFetch: typeof fetch = async (input, init) => {
  const u = new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
  );
  await new Promise((r) => setTimeout(r, rnd(60, 700)));
  const failRate = FAIL_RATE[u.hostname] ?? 0.02;
  if (Math.random() < failRate) {
    return Math.random() < 0.5
      ? json({ error: 'Too Many Requests (simulado)' }, 429)
      : json({ error: 'Bad Gateway (simulado)' }, 502);
  }
  let body: unknown;
  try {
    body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
  } catch {
    body = undefined;
  }
  return respond(u, body);
};
