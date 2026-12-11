import { describe, expect, it } from 'vitest';
import { mergeProtocols, parseEtfFlows } from '../src/datasets/defi.js';
import { chainFees, chainStables, solanaTxPerDay } from '../src/datasets/onchain.js';

describe('mergeProtocols', () => {
  it('une comisiones, ingresos, volumen y TVL y quita las cadenas', () => {
    const rows = mergeProtocols(
      [
        {
          id: '1',
          name: 'Uniswap',
          tvl: 5e9,
          change_7d: 2,
          category: 'Dexs',
          chains: ['Ethereum'],
        },
      ],
      [
        { defillamaId: '1', name: 'Uniswap', category: 'Dexs', total24h: 3e6, total7d: 2e7 },
        { name: 'Ethereum', category: 'Chain', total24h: 9e6 },
        { defillamaId: '2', name: 'Aave', category: 'Lending', total24h: 4e6 },
      ],
      [{ defillamaId: '1', total24h: 1e6 }],
      [{ defillamaId: '1', total24h: 2e9 }],
    );
    expect(rows.map((r) => r.name)).toEqual(['Aave', 'Uniswap']);
    expect(rows[1]).toMatchObject({ tvlUsd: 5e9, revenue24hUsd: 1e6, volume24hUsd: 2e9 });
    expect(rows[0].tvlUsd).toBeNull();
  });
});

describe('parseEtfFlows', () => {
  it('pasa millones a dólares y suma 7 y 30 días', () => {
    const days = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-12-0${i}`.replace('-0' + i, i < 10 ? `-0${i}` : `-${i}`),
      netFlowUsdM: 1,
    }));
    days[9].date = '2026-12-09';
    const a = parseEtfFlows('BTC', { days });
    expect(a.lastNetFlowUsd).toBe(1e6);
    expect(a.net7dUsd).toBe(7e6);
    expect(a.net30dUsd).toBe(10e6);
    expect(a.lastDate).toBe('2026-12-09');
  });
});

describe('cadenas', () => {
  it('encuentra comisiones y stablecoins con alias', () => {
    expect(chainFees([{ name: 'BNB Chain', category: 'Chain', total24h: 5 }], 'BSC')).toBe(5);
    expect(chainFees([{ name: 'BSC', category: 'Dexs', total24h: 5 }], 'BSC')).toBeNull();
    expect(
      chainStables([{ name: 'Solana', totalCirculatingUSD: { peggedUSD: 7 } }], 'Solana'),
    ).toBe(7);
  });
  it('calcula tx/día de Solana sin votos', () => {
    expect(solanaTxPerDay([{ numNonVoteTransactions: 600, samplePeriodSecs: 60 }])).toBe(864_000);
    expect(solanaTxPerDay([])).toBeNull();
  });
});

describe('parseEtfFlows (días sin publicar)', () => {
  it('ignora los ceros del final al elegir el último día', () => {
    const a = parseEtfFlows('BTC', {
      days: [
        { date: '2026-12-08', netFlowUsdM: 418.1 },
        { date: '2026-12-09', netFlowUsdM: 177.1 },
        { date: '2026-12-10', netFlowUsdM: 0 },
      ],
    });
    expect(a.lastDate).toBe('2026-12-09');
    expect(a.lastNetFlowUsd).toBeCloseTo(177.1e6);
    expect(a.days).toHaveLength(2);
  });
});
