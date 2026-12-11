import { EventEmitter } from 'node:events';
import type { ErrorKind } from './errors.js';
import { PROVIDERS, type ProviderDef } from '../providers/registry.js';

export interface CallSample {
  t: number;
  ms: number;
  ok: boolean;
  status?: number;
}

export interface ErrorEvent {
  id: number;
  t: number;
  provider: string;
  kind: ErrorKind;
  message: string;
  status?: number;
  url?: string;
  dataset?: string;
}

export type ProviderStatus = 'up' | 'degraded' | 'down' | 'idle' | 'unconfigured';

interface ProviderState {
  total: number;
  ok: number;
  errors: number;
  samples: CallSample[];
  lastSuccessAt?: number;
  lastErrorAt?: number;
  lastError?: ErrorEvent;
  consecutiveFailures: number;
  rateLimit?: { remaining?: number; limit?: number; used?: number; resetAt?: number };
  month: string;
  monthCalls: number;
}

const MAX_SAMPLES = 60;
const MAX_EVENTS = 200;
const SLOW_MS = 4000;

const monthKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

export class MetricsStore extends EventEmitter {
  private states = new Map<string, ProviderState>();
  private events: ErrorEvent[] = [];
  private nextEventId = 1;
  private configured = new Map<string, boolean>();

  constructor(private providers: ProviderDef[] = PROVIDERS) {
    super();
    for (const p of providers) this.states.set(p.id, this.blank());
  }

  private blank(): ProviderState {
    return {
      total: 0,
      ok: 0,
      errors: 0,
      samples: [],
      consecutiveFailures: 0,
      month: monthKey(),
      monthCalls: 0,
    };
  }

  private get(id: string): ProviderState {
    let s = this.states.get(id);
    if (!s) {
      s = this.blank();
      this.states.set(id, s);
    }
    if (s.month !== monthKey()) {
      s.month = monthKey();
      s.monthCalls = 0;
    }
    return s;
  }

  setConfigured(id: string, configured: boolean) {
    this.configured.set(id, configured);
  }

  restoreMonthCalls(id: string, month: string, calls: number) {
    const s = this.get(id);
    if (s.month === month) s.monthCalls = calls;
  }

  record(provider: string, sample: CallSample, rateLimit?: ProviderState['rateLimit']) {
    const s = this.get(provider);
    s.total++;
    s.monthCalls++;
    s.samples.push(sample);
    if (s.samples.length > MAX_SAMPLES) s.samples.shift();
    if (sample.ok) {
      s.ok++;
      s.lastSuccessAt = sample.t;
      s.consecutiveFailures = 0;
    } else {
      s.errors++;
      s.consecutiveFailures++;
      s.lastErrorAt = sample.t;
    }
    if (rateLimit && Object.values(rateLimit).some((v) => v !== undefined)) s.rateLimit = rateLimit;
    this.emit('change', provider);
  }

  recordError(e: Omit<ErrorEvent, 'id' | 't'> & { t?: number }) {
    const ev: ErrorEvent = { id: this.nextEventId++, t: e.t ?? Date.now(), ...e };
    const s = this.get(e.provider);
    s.lastError = ev;
    s.lastErrorAt = ev.t;
    this.events.push(ev);
    if (this.events.length > MAX_EVENTS) this.events.shift();
    this.emit('error-event', ev);
    this.emit('change', e.provider);
  }

  statusOf(p: ProviderDef): ProviderStatus {
    const s = this.get(p.id);
    if (p.keyMode === 'required' && !this.configured.get(p.id)) return 'unconfigured';
    if (!s.samples.length) return 'idle';
    const recent = s.samples.slice(-10);
    if (s.consecutiveFailures >= 3) return 'down';
    const fail = recent.filter((x) => !x.ok).length;
    const p95 = percentile(
      recent.filter((x) => x.ok).map((x) => x.ms),
      95,
    );
    if (fail > 0 || (p95 !== null && p95 > SLOW_MS)) return 'degraded';
    return 'up';
  }

  snapshot() {
    return this.providers.map((p) => {
      const s = this.get(p.id);
      const okMs = s.samples.filter((x) => x.ok).map((x) => x.ms);
      const recent = s.samples.slice(-20);
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        homepage: p.homepage,
        docs: p.docs,
        limits: p.limits,
        keyMode: p.keyMode,
        keyEnv: p.keyEnv,
        signupUrl: p.signupUrl,
        keyConfigured: p.keyEnv ? Boolean(this.configured.get(p.id)) : null,
        status: this.statusOf(p),
        total: s.total,
        ok: s.ok,
        errors: s.errors,
        successRate: recent.length ? recent.filter((x) => x.ok).length / recent.length : null,
        latency: {
          last: s.samples.at(-1)?.ms ?? null,
          p50: percentile(okMs, 50),
          p95: percentile(okMs, 95),
        },
        samples: s.samples.slice(-30),
        lastSuccessAt: s.lastSuccessAt ?? null,
        lastErrorAt: s.lastErrorAt ?? null,
        lastError: s.lastError ?? null,
        consecutiveFailures: s.consecutiveFailures,
        rateLimit: s.rateLimit ?? null,
        month: s.month,
        monthCalls: s.monthCalls,
        monthlyQuota: p.monthlyQuota ?? null,
      };
    });
  }

  usage() {
    return Object.fromEntries(
      [...this.states].map(([id, s]) => [id, { month: s.month, calls: s.monthCalls }]),
    );
  }

  recentEvents(limit = 50): ErrorEvent[] {
    return this.events.slice(-limit).reverse();
  }
}
