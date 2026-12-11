import type { DatasetContext } from '../core/datasets.js';

const BASE = 'https://api.coingecko.com/api/v3';

export function cg<T = any>(ctx: DatasetContext, path: string): Promise<T> {
  const key = ctx.cfg.COINGECKO_DEMO_API_KEY;
  return ctx.http.json<T>('coingecko', `${BASE}${path}`, {
    headers: key ? { 'x-cg-demo-api-key': key } : {},
    dataset: ctx.datasetId,
  });
}
