import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
describe('auth', () => {
  it('pide contraseña', async () => {
    const { app } = buildApp({
      cfg: loadConfig({ DASHBOARD_PASSWORD: 'secreto123', LOG_LEVEL: 'silent' }),
      datasets: [],
    });
    expect((await app.inject('/api/health')).statusCode).toBe(401);
    const bad = 'Basic ' + Buffer.from('x:mal').toString('base64');
    expect(
      (await app.inject({ url: '/api/health', headers: { authorization: bad } })).statusCode,
    ).toBe(401);
    const ok = 'Basic ' + Buffer.from('carlos:secreto123').toString('base64');
    expect(
      (await app.inject({ url: '/api/health', headers: { authorization: ok } })).statusCode,
    ).toBe(200);
  });
});

describe('dominio de usuario', () => {
  it('usa el host del proyecto de Supabase si no se indica', async () => {
    const { usernameDomain } = await import('../src/app.js');
    const cfg = loadConfig({ VITE_SUPABASE_URL: 'https://abcd1234.supabase.co' });
    expect(usernameDomain(cfg)).toBe('abcd1234.supabase.co');
    expect(usernameDomain({ ...cfg, AUTH_USERNAME_DOMAIN: 'x.example.org' })).toBe('x.example.org');
  });
});
