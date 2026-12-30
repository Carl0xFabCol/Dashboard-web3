import { describe, expect, it } from 'vitest';
import { verdict } from '../src/cli/verdict.js';
import type { SourceError } from '../src/core/datasets.js';

const err = (e: Partial<SourceError>): SourceError => ({
  provider: 'x',
  source: 'x',
  kind: 'http',
  kindLabel: '',
  message: '',
  ...e,
});
const failed = (...sourceErrors: SourceError[]) =>
  verdict({ status: 'error', error: err({ kind: 'upstream' }), sourceErrors });

const cloudflare = err({
  kind: 'auth',
  status: 403,
  message: 'HTTP 403: <!DOCTYPE html><html lang="en-US"><head><title>Just a moment...</title>',
});
const cloudfront = err({
  kind: 'auth',
  status: 403,
  message:
    'HTTP 403: { error:The Amazon CloudFront distribution is configured to block access from your country }',
});
const binance = err({
  status: 451,
  message: 'HTTP 451: Service unavailable from a restricted location',
});

describe('verdict', () => {
  it('da por buenos los datasets con datos, aunque falte alguna fuente', () => {
    expect(verdict({ status: 'ok', error: null, sourceErrors: [] })).toBe('ok');
    expect(verdict({ status: 'partial', error: null, sourceErrors: [binance] })).toBe('ok');
  });

  it('no cuenta como fallo un bloqueo por país o antibots', () => {
    expect(failed(cloudflare, cloudflare)).toBe('skipped');
    expect(failed(cloudfront, binance)).toBe('skipped');
  });

  it('no cuenta como fallo una clave sin configurar', () => {
    const error = err({ kind: 'unconfigured' });
    expect(verdict({ status: 'error', error, sourceErrors: [] })).toBe('skipped');
  });

  it('falla si la API rechaza la clave, cambia de formato o desaparece', () => {
    expect(failed(err({ kind: 'auth', status: 403, message: 'HTTP 403: invalid key' }))).toBe(
      'failed',
    );
    expect(failed(err({ kind: 'auth', status: 401 }))).toBe('failed');
    expect(failed(err({ kind: 'parse', status: 200 }))).toBe('failed');
    expect(failed(err({ status: 404 }))).toBe('failed');
    expect(failed(err({ kind: 'timeout' }))).toBe('failed');
  });

  it('falla si hay un solo error real entre los bloqueos', () => {
    expect(failed(cloudflare, err({ kind: 'parse', status: 200 }))).toBe('failed');
  });

  it('falla si no se sabe la causa', () => {
    expect(verdict({ status: 'error', error: null, sourceErrors: [] })).toBe('failed');
  });
});
