import { describe, expect, it } from 'vitest';
import { dailyMean, dayOf, fundingDaily, parseKlines } from '../src/datasets/history.js';

const D = 86_400_000;

describe('históricos', () => {
  it('agrupa por día UTC con la media y en orden', () => {
    const t = Date.UTC(2026, 0, 2, 3);
    const out = dailyMean([
      [t + D, 4],
      [t, 1],
      [t + 3_600_000, 3],
      [t, NaN],
    ]);
    expect(out).toEqual([
      [dayOf(t), 2],
      [dayOf(t + D), 4],
    ]);
  });

  it('pasa el funding a % por 8 h (el horario de Hyperliquid se multiplica por 8)', () => {
    const t = Date.UTC(2026, 0, 2);
    expect(fundingDaily([[t, 0.0001]])[0][1]).toBeCloseTo(0.01);
    expect(fundingDaily([[t, 0.0000125]], true)[0][1]).toBeCloseTo(0.01);
  });

  it('lee cierre y volumen en USD de las velas de Binance', () => {
    const t = Date.UTC(2026, 0, 2);
    const k = parseKlines([[t, '1', '2', '0.5', '1.5', '10', t + D - 1, '15']]);
    expect(k.close).toEqual([[t, 1.5]]);
    expect(k.quoteVolume).toEqual([[t, 15]]);
    expect(parseKlines(null as any).close).toEqual([]);
  });
});

describe('comisión media', () => {
  it('pasa la comisión total nativa a USD por transacción', async () => {
    const { feeMeanUsd } = await import('../src/datasets/history.js');
    const t = Date.UTC(2026, 0, 2);
    expect(feeMeanUsd([[t, 2]], [[t, 1000]], [[t, 50_000]])).toEqual([[t, 100]]);
    expect(feeMeanUsd([[t, 2]], [[t, 0]], [[t, 50_000]])).toEqual([]);
  });
});
