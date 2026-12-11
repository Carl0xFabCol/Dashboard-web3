import type { DatasetContext } from '../core/datasets.js';
import { ApiError } from '../core/errors.js';

export interface EvmSample {
  latestBlock: number;
  gasPriceGwei: number | null;
  sampleBlocks: number;
  avgBlockTimeSec: number | null;
  txInSample: number;
  tps: number | null;
  contractsInSample: number;
  /** Estimación diaria extrapolada de la muestra. */
  contractsPerDayEst: number | null;
  txPerDayEst: number | null;
}

const hex = (h: string | undefined | null) => (h ? parseInt(h, 16) : NaN);

/** Analiza bloques completos (con transacciones) de un nodo EVM. */
export function analyseBlocks(blocks: any[], gasPriceHex?: string): EvmSample {
  const valid = blocks.filter((b) => b && b.number).sort((a, b) => hex(a.number) - hex(b.number));
  if (!valid.length) throw new Error('El nodo no devolvió bloques');
  const first = valid[0];
  const last = valid.at(-1)!;
  const span = hex(last.timestamp) - hex(first.timestamp);
  const txs = valid.flatMap((b) => (Array.isArray(b.transactions) ? b.transactions : []));
  const contracts = txs.filter(
    (t) => t && typeof t === 'object' && (t.to === null || t.to === undefined),
  ).length;
  const avgBlockTimeSec = valid.length > 1 && span > 0 ? span / (valid.length - 1) : null;
  const tps = span > 0 ? txs.length / span : null;
  return {
    latestBlock: hex(last.number),
    gasPriceGwei: gasPriceHex ? hex(gasPriceHex) / 1e9 : null,
    sampleBlocks: valid.length,
    avgBlockTimeSec,
    txInSample: txs.length,
    tps,
    contractsInSample: contracts,
    contractsPerDayEst: span > 0 ? Math.round((contracts / span) * 86_400) : null,
    txPerDayEst: tps !== null ? Math.round(tps * 86_400) : null,
  };
}

/** Tamaño máximo de lote JSON-RPC (HyperEVM rechaza más de 20). */
export const MAX_BATCH = 10;

/** Parte una lista en trozos de tamaño `size`. */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Error legible a partir de una respuesta JSON-RPC que no es un lote. */
export function rpcError(provider: string, body: any, fallback: string): ApiError {
  const msg = body && typeof body === 'object' ? body.error?.message : undefined;
  const data = body?.error?.data;
  return msg
    ? new ApiError(provider, 'upstream', typeof data === 'string' ? `${msg} (${data})` : msg)
    : new ApiError(provider, 'parse', fallback);
}

/** Toma una muestra de los últimos `n` bloques mediante JSON-RPC por lotes. */
export async function sampleEvm(
  ctx: DatasetContext,
  provider: string,
  rpc: string,
  n = 25,
): Promise<EvmSample> {
  const call = (body: unknown) =>
    ctx.http.json<any>(provider, rpc, {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json' },
      dataset: ctx.datasetId,
      timeoutMs: 20_000,
    });
  const head = await call([
    { jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] },
    { jsonrpc: '2.0', id: 2, method: 'eth_gasPrice', params: [] },
  ]);
  if (!Array.isArray(head)) throw rpcError(provider, head, 'El RPC no admite peticiones por lotes');
  const latest = hex(head.find((r: any) => r.id === 1)?.result);
  if (!Number.isFinite(latest))
    throw new ApiError(provider, 'upstream', head[0]?.error?.message ?? 'Sin número de bloque');
  const gas = head.find((r: any) => r.id === 2)?.result;
  const requests = Array.from({ length: n }, (_, i) => ({
    jsonrpc: '2.0',
    id: 100 + i,
    method: 'eth_getBlockByNumber',
    params: [`0x${(latest - i).toString(16)}`, true],
  }));
  // Algunos RPC (HyperEVM) limitan el tamaño del lote a 20: se pide en trozos.
  const res: any[] = [];
  for (const batch of chunk(requests, MAX_BATCH)) {
    const part = await call(batch);
    if (!Array.isArray(part)) throw rpcError(provider, part, 'Respuesta de bloques inesperada');
    res.push(...part);
  }
  const err = res.find((r: any) => r.error);
  if (err && res.every((r: any) => !r.result))
    throw new ApiError(provider, 'upstream', err.error.message);
  return analyseBlocks(
    res.map((r: any) => r.result),
    gas,
  );
}
