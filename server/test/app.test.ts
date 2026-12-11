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

describe('despliegue en Railway', () => {
  it('/healthz responde sin contraseña aunque el resto la pida', async () => {
    const cfg = {
      ...loadConfig({ DASHBOARD_PASSWORD: 'secreto123' }),
      LOG_LEVEL: 'silent' as const,
    };
    const { app } = buildApp({ cfg, datasets: [] });
    expect((await app.inject({ method: 'GET', url: '/healthz' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(401);
    await app.close();
  });

  it('en Railway corrige HOST=127.0.0.1 a 0.0.0.0', () => {
    const cfg = loadConfig({ RAILWAY_ENVIRONMENT: 'production', HOST: '127.0.0.1' });
    expect(cfg.HOST).toBe('0.0.0.0');
    expect(cfg.hostForced).toBe('127.0.0.1');
    expect(loadConfig({ HOST: '127.0.0.1' }).HOST).toBe('127.0.0.1');
  });
});
