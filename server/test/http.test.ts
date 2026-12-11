import { describe, expect, it } from 'vitest';
import { HttpClient } from '../src/core/http.js';
import { MetricsStore } from '../src/core/metrics.js';
import { redactUrl } from '../src/core/errors.js';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('HttpClient', () => {
  it('registra éxito y latencia', async () => {
    const m = new MetricsStore();
    const http = new HttpClient(m, async () =>
      json({ ok: 1 }, 200, { 'x-mbx-used-weight-1m': '42' }),
    );
    await expect(http.json('binance', 'https://x.test/a')).resolves.toEqual({ ok: 1 });
    const p = m.snapshot().find((x) => x.id === 'binance')!;
    expect(p.status).toBe('up');
    expect(p.total).toBe(1);
    expect(p.rateLimit?.used).toBe(42);
  });

  it('reintenta en 429 y clasifica como rate_limit', async () => {
    const m = new MetricsStore();
    let calls = 0;
    const http = new HttpClient(m, async () => (calls++, json({ error: 'slow down' }, 429)), {
      baseBackoffMs: 1,
    });
    await expect(http.json('mempool', 'https://x.test/b', { retries: 2 })).rejects.toMatchObject({
      kind: 'rate_limit',
      status: 429,
    });
    expect(calls).toBe(3);
    const p = m.snapshot().find((x) => x.id === 'mempool')!;
    expect(p.status).toBe('down');
    expect(m.recentEvents()[0]).toMatchObject({ provider: 'mempool', kind: 'rate_limit' });
  });

  it('no reintenta errores de autenticación', async () => {
    const m = new MetricsStore();
    let calls = 0;
    const http = new HttpClient(m, async () => (calls++, json({}, 401)), { baseBackoffMs: 1 });
    await expect(http.json('mempool', 'https://x.test/c')).rejects.toMatchObject({ kind: 'auth' });
    expect(calls).toBe(1);
  });

  it('detecta timeouts', async () => {
    const m = new MetricsStore();
    const http = new HttpClient(
      m,
      (_u, init) =>
        new Promise((_r, rej) =>
          init?.signal?.addEventListener('abort', () => rej(new Error('aborted'))),
        ),
      { baseBackoffMs: 1 },
    );
    await expect(
      http.json('mempool', 'https://x.test/d', { timeoutMs: 20, retries: 0 }),
    ).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('detecta JSON inválido', async () => {
    const m = new MetricsStore();
    const http = new HttpClient(m, async () => new Response('<html>', { status: 200 }));
    await expect(http.json('mempool', 'https://x.test/e')).rejects.toMatchObject({ kind: 'parse' });
  });

  it('oculta claves en las URLs', () => {
    expect(redactUrl('https://a.io/api?module=x&apikey=SECRET')).toBe(
      'https://a.io/api?module=x&apikey=***',
    );
  });
});
