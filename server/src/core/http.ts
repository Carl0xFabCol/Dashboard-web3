import { ApiError, redactUrl } from './errors.js';
import type { MetricsStore } from './metrics.js';
import { providerById } from '../providers/registry.js';

export interface RequestOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Etiqueta del dataset que hace la petición (para el registro de errores). */
  dataset?: string;
}

export type FetchLike = typeof fetch;

const USER_AGENT = 'CryptoDashboard/0.1 (+https://github.com/)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function num(v: string | null): number | undefined {
  if (v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Extrae cabeceras de límite de peticiones conocidas de cada proveedor. */
export function readRateLimit(h: Headers) {
  return {
    remaining: num(h.get('x-ratelimit-remaining')) ?? num(h.get('x-bapi-limit-status')),
    limit: num(h.get('x-ratelimit-limit')) ?? num(h.get('x-bapi-limit')),
    used: num(h.get('x-mbx-used-weight-1m')),
    resetAt: num(h.get('x-ratelimit-reset')),
  };
}

export class HttpClient {
  private queues = new Map<string, Promise<void>>();

  constructor(
    private metrics: MetricsStore,
    private fetchImpl: FetchLike = fetch,
    private opts: { baseBackoffMs?: number } = {},
  ) {}

  /** Serializa las peticiones de cada proveedor respetando una separación mínima. */
  private async throttle(provider: string): Promise<() => void> {
    const gap = providerById.get(provider)?.minGapMs ?? 0;
    const prev = this.queues.get(provider) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((r) => (release = r));
    this.queues.set(
      provider,
      prev.then(() => next),
    );
    await prev;
    return () => setTimeout(release, gap);
  }

  async json<T = any>(provider: string, url: string, o: RequestOptions = {}): Promise<T> {
    const retries = o.retries ?? 2;
    const base = this.opts.baseBackoffMs ?? 800;
    let lastErr: ApiError | undefined;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.once<T>(provider, url, o);
      } catch (e) {
        lastErr = e as ApiError;
        const retryable =
          ['timeout', 'network', 'rate_limit'].includes(lastErr.kind) ||
          (lastErr.status !== undefined && lastErr.status >= 500);
        if (!retryable || attempt === retries) break;
        const wait =
          (lastErr as ApiError & { retryAfterMs?: number }).retryAfterMs ??
          base * 2 ** attempt + Math.random() * 250;
        await sleep(Math.min(wait, 30_000));
      }
    }
    this.metrics.recordError({
      provider,
      kind: lastErr!.kind,
      message: lastErr!.message,
      status: lastErr!.status,
      url: lastErr!.url,
      dataset: o.dataset,
    });
    throw lastErr!;
  }

  private async once<T>(provider: string, url: string, o: RequestOptions): Promise<T> {
    const release = await this.throttle(provider);
    const safeUrl = redactUrl(url);
    const started = performance.now();
    const t = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 15_000);
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: o.method ?? 'GET',
        headers: { accept: 'application/json', 'user-agent': USER_AGENT, ...o.headers },
        body: o.body ? JSON.stringify(o.body) : undefined,
        signal: ctrl.signal,
      });
    } catch (e) {
      const ms = Math.round(performance.now() - started);
      this.metrics.record(provider, { t, ms, ok: false });
      const aborted = ctrl.signal.aborted;
      const cause = (e as { cause?: { code?: string } })?.cause?.code;
      throw new ApiError(
        provider,
        aborted ? 'timeout' : 'network',
        aborted
          ? `Sin respuesta en ${o.timeoutMs ?? 15_000} ms`
          : `No se pudo conectar${cause ? ` (${cause})` : ''}`,
        undefined,
        safeUrl,
      );
    } finally {
      clearTimeout(timer);
      release();
    }

    const ms = Math.round(performance.now() - started);
    const rl = readRateLimit(res.headers);
    if (!res.ok) {
      this.metrics.record(provider, { t, ms, ok: false, status: res.status }, rl);
      const text = await res.text().catch(() => '');
      const snippet = text.slice(0, 200).replace(/\s+/g, ' ');
      const kind =
        res.status === 429 || res.status === 418
          ? 'rate_limit'
          : res.status === 401 || res.status === 403
            ? 'auth'
            : 'http';
      const err = new ApiError(
        provider,
        kind,
        `HTTP ${res.status}${snippet ? `: ${snippet}` : ''}`,
        res.status,
        safeUrl,
      );
      const ra = num(res.headers.get('retry-after'));
      if (ra !== undefined) (err as ApiError & { retryAfterMs?: number }).retryAfterMs = ra * 1000;
      throw err;
    }
    let body: T;
    try {
      body = (await res.json()) as T;
    } catch {
      this.metrics.record(provider, { t, ms, ok: false, status: res.status }, rl);
      throw new ApiError(provider, 'parse', 'La respuesta no es JSON válido', res.status, safeUrl);
    }
    this.metrics.record(provider, { t, ms, ok: true, status: res.status }, rl);
    return body;
  }
}
