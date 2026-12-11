/** Respuestas simuladas: DefiLlama (DEX, TVL, comisiones, stablecoins, protocolos). */
import { rnd, days, json, walk, dayStart, MOCK_PROTOCOLS } from './util.js';

export function mockDefillama(u: URL, _body?: any): Response | undefined {
  const h = u.hostname;
  const p = u.pathname;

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
  return undefined;
}
