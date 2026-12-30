import type { DatasetState, SourceError } from '../core/datasets.js';

export type Verdict = 'ok' | 'skipped' | 'failed';

/** Textos con los que Binance, CloudFront (Bybit) y Cloudflare (Blockscout) rechazan a quien llama. */
const BLOCKED = /restricted location|block access from your country|just a moment/i;

/**
 * La API no se puede comprobar desde aquí, pero eso no dice que haya cambiado: falta su clave,
 * o rechaza el país o la IP del servidor (los de GitHub Actions están en centros de datos).
 */
export function isNotCheckable(e: SourceError): boolean {
  if (e.kind === 'unconfigured' || e.status === 451) return true;
  return e.status === 403 && BLOCKED.test(e.message);
}

/** Un dataset sin datos es un fallo, salvo que ninguna de sus fuentes se pudiera comprobar. */
export function verdict(d: Pick<DatasetState, 'status' | 'error' | 'sourceErrors'>): Verdict {
  if (d.status !== 'error') return 'ok';
  const causes = d.sourceErrors.length ? d.sourceErrors : d.error ? [d.error] : [];
  return causes.length > 0 && causes.every(isNotCheckable) ? 'skipped' : 'failed';
}
