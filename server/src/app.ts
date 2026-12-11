import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Config } from './config.js';
import { DatasetScheduler, type DatasetDef } from './core/datasets.js';
import { HttpClient, type FetchLike } from './core/http.js';
import { MetricsStore } from './core/metrics.js';
import { PROVIDERS, keyFor } from './providers/registry.js';

export interface AppDeps {
  cfg: Config;
  datasets: DatasetDef<any>[];
  fetchImpl?: FetchLike;
  staticDir?: string;
}

/**
 * Dominio de los emails internos (usuario@dominio) que exige Supabase. Supabase rechaza
 * dominios que no resuelven en DNS; por defecto se usa el host del propio proyecto
 * de Supabase, que no tiene buzones. No debe cambiar una vez haya usuarios: forma parte
 * de su identificador de acceso.
 */
export function usernameDomain(cfg: Config): string {
  if (cfg.AUTH_USERNAME_DOMAIN) return cfg.AUTH_USERNAME_DOMAIN;
  return new URL(cfg.VITE_SUPABASE_URL!).hostname;
}

export function buildApp({ cfg, datasets, fetchImpl, staticDir }: AppDeps) {
  const metrics = new MetricsStore();
  for (const p of PROVIDERS) metrics.setConfigured(p.id, Boolean(keyFor(cfg, p.id)));
  const http = new HttpClient(metrics, fetchImpl);
  const scheduler = new DatasetScheduler(http, cfg, metrics, datasets);
  const startedAt = Date.now();

  const app: FastifyInstance = Fastify({
    logger: cfg.LOG_LEVEL === 'silent' ? false : { level: cfg.LOG_LEVEL },
  });
  void app.register(cors, { origin: true });

  // Comprobación de vida para Railway: sin contraseña y sin datos.
  app.get('/healthz', async () => ({ ok: true }));

  // Contraseña opcional (HTTP Basic) para publicarlo en internet: DASHBOARD_PASSWORD.
  if (cfg.DASHBOARD_PASSWORD) {
    const digest = (v: string) => createHash('sha256').update(v).digest();
    const expected = digest(cfg.DASHBOARD_PASSWORD);
    app.addHook('onRequest', async (req, reply) => {
      if (req.url === '/healthz') return;
      const h = req.headers.authorization ?? '';
      const pass = h.startsWith('Basic ')
        ? Buffer.from(h.slice(6), 'base64').toString('utf8').split(':').slice(1).join(':')
        : '';
      if (timingSafeEqual(digest(pass), expected)) return;
      return reply
        .code(401)
        .header('www-authenticate', 'Basic realm="Pulso", charset="UTF-8"')
        .send({ error: 'Contraseña requerida' });
    });
  }

  const health = () => {
    const providers = metrics.snapshot();
    const counts = { up: 0, degraded: 0, down: 0, idle: 0, unconfigured: 0 };
    for (const p of providers) counts[p.status]++;
    return {
      now: Date.now(),
      startedAt,
      mock: cfg.MOCK_APIS,
      counts,
      providers,
      datasets: scheduler.list().map(({ data: _data, ...rest }) => rest),
      events: metrics.recentEvents(30),
    };
  };

  app.get('/api/health', async () => health());

  // Configuración pública para el navegador (cuentas de usuario). Nunca incluye claves secretas.
  app.get('/api/config', async () => ({
    supabase:
      cfg.VITE_SUPABASE_URL && cfg.VITE_SUPABASE_PUBLISHABLE_KEY
        ? {
            url: cfg.VITE_SUPABASE_URL,
            key: cfg.VITE_SUPABASE_PUBLISHABLE_KEY,
            usernameDomain: usernameDomain(cfg),
          }
        : null,
  }));

  app.get('/api/datasets', async () => scheduler.list());

  app.get<{ Params: { id: string } }>('/api/datasets/:id', async (req, reply) => {
    const s = scheduler.get(req.params.id);
    if (!s) return reply.code(404).send({ error: `Dataset desconocido: ${req.params.id}` });
    return s;
  });

  app.post<{ Params: { id: string } }>('/api/datasets/:id/refresh', async (req, reply) => {
    const s = await scheduler.refresh(req.params.id);
    if (!s) return reply.code(404).send({ error: `Dataset desconocido: ${req.params.id}` });
    return s;
  });

  app.get('/api/events', async () => metrics.recentEvents(200));

  // Server-Sent Events: estado de las APIs y avisos de datos nuevos en tiempo real.
  app.get('/api/stream', (req, reply) => {
    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    const send = (event: string, data: unknown) =>
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send('health', health());
    let pending = false;
    const flush = () => {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        send('health', health());
      }, 500);
    };
    const onDataset = (id: string) => {
      const s = scheduler.get(id);
      if (s && !s.running) send('dataset', { id, updatedAt: s.updatedAt, status: s.status });
      flush();
    };
    const onError = (ev: unknown) => send('api-error', ev);
    metrics.on('change', flush);
    metrics.on('error-event', onError);
    scheduler.on('change', onDataset);
    const ping = setInterval(() => send('health', health()), 5000);
    req.raw.on('close', () => {
      clearInterval(ping);
      metrics.off('change', flush);
      metrics.off('error-event', onError);
      scheduler.off('change', onDataset);
    });
  });

  if (staticDir && existsSync(staticDir)) {
    void app.register(fastifyStatic, { root: staticDir });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'No encontrado' });
      return reply.sendFile('index.html');
    });
  }

  return { app, scheduler, metrics, http };
}
