import { describe, expect, it } from 'vitest';
import { BLOCKSCOUT_CHAINS, blockscoutTarget } from '../src/datasets/onchain.js';

const chain = (name: string) => BLOCKSCOUT_CHAINS.find((c) => c.chain === name)!;

describe('blockscoutTarget', () => {
  it('usa la API multichain con la clave en cadenas no marcadas como públicas', () => {
    const t = blockscoutTarget(chain('Ethereum'), 'proapi_test');
    expect(t.base).toBe('https://api.blockscout.com/1/api/v2');
    expect(t.headers.authorization).toBe('Bearer proapi_test');
  });

  it('usa el explorador público sin clave en cadenas publicOnly (zkSync)', () => {
    const t = blockscoutTarget(chain('zkSync Era'), 'proapi_test');
    expect(t.base).toBe('https://zksync.blockscout.com/api/v2');
    expect(t.headers).toEqual({});
  });

  it('sin clave usa siempre el explorador público', () => {
    expect(blockscoutTarget(chain('Ethereum')).base).toBe('https://eth.blockscout.com/api/v2');
  });

  it('Base y Polygon ya no están en la lista', () => {
    const names = BLOCKSCOUT_CHAINS.map((c) => c.chain);
    expect(names).not.toContain('Base');
    expect(names).not.toContain('Polygon');
  });
});
