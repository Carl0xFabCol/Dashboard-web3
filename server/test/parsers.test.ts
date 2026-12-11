import { describe, expect, it } from 'vitest';
import { aggregateBinanceSpot } from '../src/datasets/exchanges.js';
import { parseCoinMetrics, parseGrowthepie } from '../src/datasets/onchain.js';

describe('parsers', () => {
  it('agrega volumen spot de Binance solo en pares contra stablecoins', () => {
    const r = aggregateBinanceSpot([
      { symbol: 'BTCUSDT', quoteVolume: '100', priceChangePercent: '1', count: 10 },
      { symbol: 'ETHBTC', quoteVolume: '999', priceChangePercent: '1', count: 10 },
      { symbol: 'SOLUSDC', quoteVolume: '50', priceChangePercent: '-2', count: 10 },
      { symbol: 'DEADUSDT', quoteVolume: '5', priceChangePercent: '0', count: 0 },
    ]);
    expect(r.total).toBe(150);
    expect(r.top[0].symbol).toBe('BTCUSDT');
  });

  it('calcula netflow y detecta métricas ausentes en Coin Metrics', () => {
    const d = parseCoinMetrics(
      [
        {
          asset: 'btc',
          time: '2026-12-01T00:00:00.000000000Z',
          FlowInExUSD: '300',
          FlowOutExUSD: '100',
          TxCnt: '5',
        },
        { asset: 'eth', time: '2026-12-01T00:00:00.000000000Z', TxTfrValAdjUSD: '7' },
      ],
      ['btc', 'eth'],
    );
    expect(d.assets[0].series[0].netflowUsd).toBe(200);
    expect(d.assets[1].series[0].netflowUsd).toBeNull();
    expect(d.assets[1].missingMetrics).toContain('FlowInExUSD');
  });

  it('agrupa growthepie por cadena y toma el último valor', () => {
    const rows = parseGrowthepie(
      [
        { origin_key: 'base', metric_key: 'txcount', date: '2026-12-01', value: 10 },
        { origin_key: 'base', metric_key: 'txcount', date: '2026-12-02', value: 20 },
        { origin_key: 'base', metric_key: 'daa', date: '2026-12-02', value: 5 },
        { origin_key: 'arbitrum', metric_key: 'txcount', date: '2026-12-02', value: 15 },
      ],
      { base: 'Base', arbitrum: 'Arbitrum One' },
    );
    expect(rows[0]).toMatchObject({ chain: 'Base', txcount: 20, daa: 5 });
    expect(rows[1].chain).toBe('Arbitrum One');
  });
});
