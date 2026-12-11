/** Respuestas simuladas: Datos on-chain: Coin Metrics, Blockscout, growthepie, RPC de Solana, gas y miedo/codicia. */
import { rnd, days, json, walk, dayStart } from './util.js';

export function mockOnchain(u: URL, _body?: any): Response | undefined {
  const h = u.hostname;
  const p = u.pathname;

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
  return undefined;
}
