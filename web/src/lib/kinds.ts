import { k, t } from './i18n';

/** Tipo de error del servidor, traducido (mismos textos que server/src/core/errors.ts). */
const KIND: Record<string, string> = {
  timeout: k('Tiempo de espera agotado'),
  network: k('Error de red'),
  rate_limit: k('Límite de peticiones alcanzado'),
  auth: k('Clave API inválida o sin permiso'),
  http: k('Error HTTP'),
  parse: k('Respuesta inesperada'),
  unconfigured: k('Falta clave API'),
  upstream: k('Error devuelto por la API'),
};
export const kindLabel = (kind: string) => t(KIND[kind] ?? kind);

const CATEGORY: Record<string, string> = {
  exchange: k('Exchange'),
  aggregator: k('Agregador'),
  onchain: k('On-chain'),
  sentiment: k('Sentimiento'),
};
export const categoryLabel = (c: string) => t(CATEGORY[c] ?? c);
