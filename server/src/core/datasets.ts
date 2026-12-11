import { EventEmitter } from 'node:events';
import type { Config } from '../config.js';
import { ApiError, KIND_LABEL, toApiError, type ErrorKind } from './errors.js';
import type { HttpClient } from './http.js';
import type { MetricsStore } from './metrics.js';

export interface SourceError {
  provider: string;
  source: string;
  kind: ErrorKind;
  kindLabel: string;
  message: string;
  status?: number;
}

export interface DatasetContext {
  http: HttpClient;
  cfg: Config;
  datasetId: string;
  /** Ejecuta varias fuentes en paralelo; las que fallan se registran como errores parciales. */
  collect<R extends Record<string, () => Promise<unknown>>>(
    tasks: R,
  ): Promise<{ [K in keyof R]: Awaited<ReturnType<R[K]>> | undefined }>;
}

export interface DatasetResult<T> {
  data: T;
}

export interface DatasetDef<T = unknown> {
  id: string;
  title: string;
  providers: string[];
  intervalMs: number;
  run(ctx: DatasetContext): Promise<T>;
}

export type DatasetStatus = 'loading' | 'ok' | 'partial' | 'error';

export interface DatasetState<T = unknown> {
  id: string;
  title: string;
  providers: string[];
  intervalMs: number;
  status: DatasetStatus;
  data: T | null;
  updatedAt: number | null;
  lastAttemptAt: number | null;
  nextRunAt: number | null;
  durationMs: number | null;
  stale: boolean;
  running: boolean;
  error: SourceError | null;
  sourceErrors: SourceError[];
}

const toSourceError = (e: ApiError, source: string): SourceError => ({
  provider: e.provider,
  source,
  kind: e.kind,
  kindLabel: KIND_LABEL[e.kind],
  message: e.message,
  status: e.status,
});

export class DatasetScheduler extends EventEmitter {
  private defs = new Map<string, DatasetDef>();
  private states = new Map<string, DatasetState>();
  private timers = new Map<string, NodeJS.Timeout>();
  private stopped = true;

  constructor(
    private http: HttpClient,
    private cfg: Config,
    private metrics: MetricsStore,
    defs: DatasetDef[],
  ) {
    super();
    for (const d of defs) {
      const intervalMs = Math.round(d.intervalMs * cfg.REFRESH_MULTIPLIER);
      this.defs.set(d.id, { ...d, intervalMs });
      this.states.set(d.id, {
        id: d.id,
        title: d.title,
        providers: d.providers,
        intervalMs,
        status: 'loading',
        data: null,
        updatedAt: null,
        lastAttemptAt: null,
        nextRunAt: null,
        durationMs: null,
        stale: false,
        running: false,
        error: null,
        sourceErrors: [],
      });
    }
  }

  /** Restaura datos persistidos (se muestran como "stale" hasta el primer refresco). */
  hydrate(id: string, data: unknown, updatedAt: number) {
    const s = this.states.get(id);
    if (!s || s.data) return;
    s.data = data;
    s.updatedAt = updatedAt;
    s.stale = true;
  }

  start() {
    this.stopped = false;
    let offset = 0;
    for (const id of this.defs.keys()) {
      this.schedule(id, offset);
      offset += 700;
    }
  }

  stop() {
    this.stopped = true;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  private schedule(id: string, delay: number) {
    if (this.stopped) return;
    clearTimeout(this.timers.get(id));
    const s = this.states.get(id)!;
    s.nextRunAt = Date.now() + delay;
    this.timers.set(
      id,
      setTimeout(() => void this.run(id), delay),
    );
  }

  list(): DatasetState[] {
    return [...this.states.values()];
  }

  get(id: string): DatasetState | undefined {
    return this.states.get(id);
  }

  /** Refresco manual; ignora si ya está corriendo o se refrescó hace menos de 10 s. */
  async refresh(id: string): Promise<DatasetState | undefined> {
    const s = this.states.get(id);
    if (!s) return undefined;
    if (s.running || (s.lastAttemptAt && Date.now() - s.lastAttemptAt < 10_000)) return s;
    await this.run(id);
    return this.states.get(id);
  }

  async run(id: string): Promise<void> {
    const def = this.defs.get(id);
    const s = this.states.get(id);
    if (!def || !s || s.running) return;
    s.running = true;
    s.lastAttemptAt = Date.now();
    this.emit('change', id);
    const partial: SourceError[] = [];
    const ctx: DatasetContext = {
      http: this.http,
      cfg: this.cfg,
      datasetId: id,
      collect: async (tasks) => {
        const keys = Object.keys(tasks);
        const settled = await Promise.allSettled(keys.map((k) => tasks[k]()));
        const out: Record<string, unknown> = {};
        settled.forEach((r, i) => {
          if (r.status === 'fulfilled') out[keys[i]] = r.value;
          else {
            const err = toApiError(def.providers[0] ?? 'unknown', r.reason);
            partial.push(toSourceError(err, keys[i]));
          }
        });
        if (keys.length && partial.length === keys.length) {
          const first = partial[0];
          throw new ApiError(
            first.provider,
            first.kind,
            `Todas las fuentes fallaron. ${first.message}`,
            first.status,
          );
        }
        return out as never;
      },
    };
    const started = performance.now();
    try {
      const data = await def.run(ctx);
      s.data = data;
      s.updatedAt = Date.now();
      s.stale = false;
      s.error = null;
      s.sourceErrors = partial;
      s.status = partial.length ? 'partial' : 'ok';
      this.schedule(id, def.intervalMs);
    } catch (e) {
      const err = toApiError(def.providers[0] ?? 'unknown', e);
      s.error = toSourceError(err, def.title);
      s.sourceErrors = partial;
      s.status = 'error';
      s.stale = s.data !== null;
      // Fallos de configuración no se reintentan rápido.
      const retry = err.kind === 'unconfigured' ? def.intervalMs : Math.min(def.intervalMs, 60_000);
      this.schedule(id, retry);
      if (err.kind === 'unconfigured') {
        this.metrics.setConfigured(err.provider, false);
      }
    } finally {
      s.durationMs = Math.round(performance.now() - started);
      s.running = false;
      this.emit('change', id);
    }
  }
}
