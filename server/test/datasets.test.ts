import { describe, expect, it } from 'vitest';
import { DatasetScheduler, type DatasetDef } from '../src/core/datasets.js';
import { HttpClient } from '../src/core/http.js';
import { MetricsStore } from '../src/core/metrics.js';
import { loadConfig } from '../src/config.js';
import { ApiError } from '../src/core/errors.js';

const cfg = loadConfig({});

function setup(defs: DatasetDef[]) {
  const m = new MetricsStore();
  const http = new HttpClient(m, async () => new Response('{}'));
  return new DatasetScheduler(http, cfg, m, defs);
}

describe('DatasetScheduler', () => {
  it('marca parcial cuando falla una fuente y conserva las demás', async () => {
    const s = setup([
      {
        id: 'd',
        title: 'D',
        providers: ['binance'],
        intervalMs: 1000,
        run: async (ctx) =>
          ctx.collect({
            a: async () => 1,
            b: async () => {
              throw new ApiError('bybit', 'rate_limit', 'HTTP 429', 429);
            },
          }),
      },
    ]);
    await s.run('d');
    const st = s.get('d')!;
    expect(st.status).toBe('partial');
    expect(st.data).toEqual({ a: 1 });
    expect(st.sourceErrors[0]).toMatchObject({
      provider: 'bybit',
      source: 'b',
      kind: 'rate_limit',
    });
    s.stop();
  });

  it('mantiene los últimos datos como "stale" si el refresco falla', async () => {
    let fail = false;
    const s = setup([
      {
        id: 'd',
        title: 'D',
        providers: ['mempool'],
        intervalMs: 1000,
        run: async () => {
          if (fail) throw new ApiError('mempool', 'network', 'caído');
          return { v: 1 };
        },
      },
    ]);
    await s.run('d');
    fail = true;
    await s.run('d');
    const st = s.get('d')!;
    expect(st.status).toBe('error');
    expect(st.stale).toBe(true);
    expect(st.data).toEqual({ v: 1 });
    expect(st.error).toMatchObject({ kind: 'network', kindLabel: 'Error de red' });
    s.stop();
  });

  it('falla entero si todas las fuentes fallan', async () => {
    const s = setup([
      {
        id: 'd',
        title: 'D',
        providers: ['okx'],
        intervalMs: 1000,
        run: async (ctx) =>
          ctx.collect({
            a: async () => {
              throw new ApiError('okx', 'http', 'HTTP 500', 500);
            },
          }),
      },
    ]);
    await s.run('d');
    expect(s.get('d')!.status).toBe('error');
    s.stop();
  });
});
