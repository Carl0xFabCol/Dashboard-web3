import { describe, expect, it } from 'vitest';
import { MAX_BATCH, chunk, rpcError } from '../src/providers/evm.js';

describe('EVM RPC', () => {
  it('parte 25 bloques en lotes por debajo del límite de HyperEVM (20)', () => {
    const parts = chunk(
      Array.from({ length: 25 }, (_, i) => i),
      MAX_BATCH,
    );
    expect(parts.map((p) => p.length)).toEqual([10, 10, 5]);
    expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(20);
  });

  it('muestra el error del RPC cuando rechaza el lote', () => {
    const e = rpcError(
      'hyperevm',
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32010,
          message: 'The batch request was too large',
          data: 'Exceeded max limit of 20',
        },
      },
      'Respuesta de bloques inesperada',
    );
    expect(e.message).toContain('The batch request was too large');
    expect(e.message).toContain('Exceeded max limit of 20');
  });

  it('usa el mensaje genérico si la respuesta no trae error', () => {
    expect(rpcError('x', 'html', 'Respuesta de bloques inesperada').message).toContain(
      'Respuesta de bloques inesperada',
    );
  });
});
