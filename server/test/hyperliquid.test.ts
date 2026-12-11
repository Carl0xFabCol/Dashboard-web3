import { describe, expect, it } from 'vitest';
import { parsePerps, parseSpot } from '../src/datasets/hyperliquid.js';
import { analyseBlocks } from '../src/providers/evm.js';
import { BLOCKSCOUT_CHAINS, blockscoutTarget } from '../src/datasets/onchain.js';

describe('Hyperliquid', () => {
  it('calcula volumen, OI en USD y excluye mercados retirados', () => {
    const p = parsePerps([
      { universe: [{ name: 'BTC' }, { name: 'OLD', isDelisted: true }, { name: 'ETH' }] },
      [
        {
          dayNtlVlm: '1000',
          openInterest: '2',
          markPx: '100',
          funding: '0.00001',
          prevDayPx: '50',
        },
        { dayNtlVlm: '999', openInterest: '9', markPx: '1', funding: '0', prevDayPx: '1' },
        { dayNtlVlm: '500', openInterest: '1', markPx: '10', funding: '-0.00002', prevDayPx: '10' },
      ],
    ]);
    expect(p.markets).toBe(2);
    expect(p.volumeUsd).toBe(1500);
    expect(p.openInterestUsd).toBe(210);
    expect(p.top[0]).toMatchObject({ coin: 'BTC', changePct: 100 });
    expect(p.fundingHourly).toEqual({ BTC: 0.00001, ETH: -0.00002 });
  });

  it('resuelve nombres de pares spot y el precio de HYPE', () => {
    const s = parseSpot([
      {
        tokens: [
          { name: 'USDC', index: 0 },
          { name: 'HYPE', index: 150 },
        ],
        universe: [{ name: '@107', tokens: [150, 0] }],
      },
      [{ coin: '@107', dayNtlVlm: '42', markPx: '40', prevDayPx: '38' }],
    ]);
    expect(s.top[0].name).toBe('HYPE/USDC');
    expect(s.hype.price).toBe(40);
  });

  it('rechaza respuestas con formato inesperado', () => {
    expect(() => parsePerps({ error: 'x' })).toThrow();
  });
});

describe('muestreo EVM', () => {
  it('cuenta transacciones y despliegues de contratos (to = null)', () => {
    const blk = (n: number, ts: number, tos: (string | null)[]) => ({
      number: `0x${n.toString(16)}`,
      timestamp: `0x${ts.toString(16)}`,
      transactions: tos.map((to) => ({ to })),
    });
    const s = analyseBlocks(
      [blk(12, 120, ['0x1', null]), blk(10, 100, ['0x1']), blk(11, 110, [null, null, '0x2'])],
      '0x3b9aca00',
    );
    expect(s.latestBlock).toBe(12);
    expect(s.avgBlockTimeSec).toBe(10);
    expect(s.txInSample).toBe(6);
    expect(s.contractsInSample).toBe(3);
    expect(s.gasPriceGwei).toBe(1);
    expect(s.contractsPerDayEst).toBe(Math.round((3 / 20) * 86400));
  });
});

describe('Blockscout', () => {
  it('usa la API multichain con clave salvo en cadenas solo públicas', () => {
    const eth = BLOCKSCOUT_CHAINS.find((c) => c.chain === 'Ethereum')!;
    const zk = BLOCKSCOUT_CHAINS.find((c) => c.publicOnly)!;
    expect(blockscoutTarget(eth, 'k').base).toBe('https://api.blockscout.com/1/api/v2');
    expect(blockscoutTarget(zk, 'k').base).toBe('https://zksync.blockscout.com/api/v2');
    expect(blockscoutTarget(eth).headers).toEqual({});
  });
});
