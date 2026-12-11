import { kindLabel } from '../lib/kinds';
import { k, t } from '../lib/i18n';
import { ArrowLeft, ExternalLink, KeyRound } from 'lucide-react';
import type { ErrorEvent, ProviderHealth } from '../lib/types';
import { ago, clock, ms, num, pct } from '../lib/format';
import { StatusBadge } from './StatusDot';
import { LatencySpark } from './Sparkline';

const KEY_TEXT = {
  none: k('No necesita clave'),
  optional: k('Clave opcional (mejora los límites)'),
  recommended: k('Clave gratuita recomendada'),
  required: k('Clave gratuita obligatoria'),
};

/** Detalle de una API, mostrado dentro del desplegable de estado. */
export function ProviderDetail({
  p,
  events,
  onBack,
  now,
}: {
  p: ProviderHealth;
  events: ErrorEvent[];
  onBack: () => void;
  now: number;
}) {
  const own = events.filter((e) => e.provider === p.id).slice(0, 10);

  return (
    <div role="region" aria-label={t('Detalle de {x}', { x: p.name })} className="p-4">
      <button
        onClick={onBack}
        className="-ml-1 mb-3 flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[12px] text-ink-2 hover:bg-ink/5 hover:text-ink"
      >
        <ArrowLeft size={14} /> {t('Volver')}
      </button>
      <h2 className="text-lg font-semibold">{p.name}</h2>
      <div className="mt-1">
        <StatusBadge status={p.status} />
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
        {[
          [k('Latencia p50'), ms(p.latency.p50)],
          [k('Latencia p95'), ms(p.latency.p95)],
          [k('Éxito (20 últ.)'), p.successRate === null ? '—' : pct(p.successRate * 100, 0, false)],
          [k('Llamadas'), num(p.total)],
          [k('Errores'), num(p.errors)],
          [k('Fallos seguidos'), String(p.consecutiveFailures)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-ink/[0.03] p-2.5">
            <dt className="text-[11px] text-ink-3">{t(k)}</dt>
            <dd className="num mt-0.5 text-sm">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <div className="mb-1 text-[11px] text-ink-3">
          {t('Últimas 30 peticiones (alto = más lento, rojo = fallida)')}
        </div>
        <LatencySpark samples={p.samples} width={380} height={48} fluid />
      </div>

      <section className="mt-5 space-y-1.5 text-sm">
        <div className="text-ink-2">
          {t('Última respuesta correcta:')}{' '}
          <span className="text-ink">{ago(p.lastSuccessAt, now)}</span>
        </div>
        {p.monthlyQuota && (
          <div className="text-ink-2">
            {t('Consumo del mes:')}{' '}
            <span className="num text-ink">{num(p.monthCalls, { compact: false })}</span> /{' '}
            {num(p.monthlyQuota, { compact: false })}
          </div>
        )}
        {p.rateLimit && (
          <div className="text-ink-2">
            {t('Límite informado por la API:')}{' '}
            <span className="num text-ink">
              {p.rateLimit.used !== undefined
                ? t('peso usado {n}/min', { n: p.rateLimit.used })
                : t('{a} restantes de {b}', {
                    a: p.rateLimit.remaining ?? '?',
                    b: p.rateLimit.limit ?? '?',
                  })}
            </span>
          </div>
        )}
        <div className="text-ink-2">
          {t('Límites documentados:')} <span className="text-ink">{t(p.limits)}</span>
        </div>
      </section>

      <section className="mt-5 rounded-xl border border-line p-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <KeyRound size={14} className={p.keyConfigured ? 'text-good' : 'text-ink-2'} />
          {t(KEY_TEXT[p.keyMode])}
        </div>
        {p.keyEnv && (
          <p className="mt-1.5 text-[13px] text-ink-2">
            {t('Variable')} <code className="num rounded bg-ink/5 px-1">{p.keyEnv}</code> {t('en')}{' '}
            <code className="num">.env</code>:{' '}
            {p.keyConfigured ? (
              <span className="text-good">{t('configurada')}</span>
            ) : (
              <span className="text-serious">{t('vacía')}</span>
            )}
          </p>
        )}
        {p.signupUrl && !p.keyConfigured && (
          <a
            href={p.signupUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[13px] text-accent hover:underline"
          >
            {t('Conseguir clave gratuita')} <ExternalLink size={12} />
          </a>
        )}
      </section>

      <section className="mt-5">
        <h3 className="text-sm font-medium">{t('Errores recientes')}</h3>
        {own.length === 0 ? (
          <p className="mt-2 text-[13px] text-ink-3">{t('Ninguno en esta sesión.')}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {own.map((e) => (
              <li
                key={e.id}
                className="rounded-lg border border-critical/30 bg-critical/5 p-2.5 text-[12px]"
              >
                <div className="flex justify-between text-ink-2">
                  <span>
                    {kindLabel(e.kind)}
                    {e.status ? ` · HTTP ${e.status}` : ''}
                  </span>
                  <span className="num">{clock(e.t)}</span>
                </div>
                <div className="mt-1 break-words text-ink">{e.message}</div>
                {e.url && <div className="num mt-1 break-all text-[11px] text-ink-3">{e.url}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex gap-4 text-[13px]">
        <a
          href={p.docs}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-accent hover:underline"
        >
          {t('Documentación')} <ExternalLink size={12} />
        </a>
        <a
          href={p.homepage}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-ink-2 hover:underline"
        >
          {t('Web')} <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
