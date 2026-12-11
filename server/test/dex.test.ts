import { describe, expect, it } from 'vitest';
import {
  cleanVersion,
  groupLlamaProtocols,
  isDexName,
  parseDydx,
} from '../src/datasets/exchanges.js';

describe('CEX y DEX', () => {
  it('reconoce DEX por nombre sin confundir CEX', () => {
    expect(isDexName('hyperliquid', 'Hyperliquid')).toBe(true);
    expect(isDexName('dydx_perpetual', 'dYdX Chain')).toBe(true);
    expect(isDexName('uniswap_v3', 'Uniswap V3 (Ethereum)')).toBe(true);
    expect(isDexName('binance_futures', 'Binance (Futures)')).toBe(false);
    expect(isDexName('bybit', 'Bybit')).toBe(false);
    expect(isDexName('mexc', 'MEXC Global')).toBe(false);
  });

  it('agrupa versiones de DefiLlama por protocolo padre', () => {
    const { rows, total } = groupLlamaProtocols({
      total24h: 1000,
      protocols: [
        { name: 'Uniswap V3', parentProtocol: 'parent#uniswap', total24h: 300, change_1d: 5 },
        { name: 'Uniswap V2', parentProtocol: 'parent#uniswap', total24h: 100, change_1d: -1 },
        { name: 'Raydium AMM', total24h: 200 },
        { name: 'Muerto', total24h: 0 },
      ],
    });
    expect(total).toBe(1000);
    expect(rows.map((r) => [r.name, r.volumeUsd, r.kind])).toEqual([
      ['Uniswap', 400, 'dex'],
      ['Raydium AMM', 200, 'dex'],
    ]);
    expect(rows[0].change1d).toBe(5);
    expect(cleanVersion('Hyperliquid Perps')).toBe('Hyperliquid');
  });

  it('lee dYdX v4: volumen, OI en USD y funding horario', () => {
    const d = parseDydx({
      markets: {
        'BTC-USD': {
          ticker: 'BTC-USD',
          status: 'ACTIVE',
          oraclePrice: '100000',
          volume24H: '5000000',
          openInterest: '10',
          nextFundingRate: '0.00001',
        },
        'OLD-USD': { ticker: 'OLD-USD', status: 'FINAL_SETTLEMENT', volume24H: '999' },
      },
    });
    expect(d.volumeUsd).toBe(5_000_000);
    expect(d.openInterestUsd).toBe(1_000_000);
    expect(d.markets).toBe(1);
    expect(d.fundingHourly.BTC).toBe(0.00001);
    expect(() => parseDydx({ markets: {} })).toThrow();
  });
});
