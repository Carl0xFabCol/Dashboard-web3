import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

describe('API HTTP', () => {
  it('expone /api/health con todos los proveedores', async () => {
    const { app } = buildApp({ cfg: { ...loadConfig({}), LOG_LEVEL: 'silent' }, datasets: [] });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.providers.length).toBeGreaterThan(5);
    expect(body.providers.find((p: any) => p.id === 'etherscan').status).toBe('unconfigured');
    await app.close();
  });

  it('devuelve 404 para datasets desconocidos', async () => {
    const { app } = buildApp({ cfg: { ...loadConfig({}), LOG_LEVEL: 'silent' }, datasets: [] });
    const res = await app.inject({ method: 'GET', url: '/api/datasets/nope' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
