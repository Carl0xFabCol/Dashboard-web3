import { t } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Activity, KeyRound } from 'lucide-react';
import type { Health, ProviderHealth } from '../lib/types';
import { ago, ms, pct } from '../lib/format';
import { PROVIDER_STATUS } from '../lib/status';
import { StatusDot } from './StatusDot';
import { LatencySpark } from './Sparkline';
import { ProviderDetail } from './ProviderDetail';

const ORDER = { down: 0, unconfigured: 1, degraded: 2, idle: 3, up: 4 } as const;

/**
 * Estado de las APIs: botón siempre visible en la barra superior que despliega
 * la lista (y el detalle de cada API) igual que el selector de tema.
 */
export function ApiStatusMenu({ health, now }: { health: Health | null; now: number }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  // Al cerrar se vuelve siempre a la lista.
  useEffect(() => {
    if (!open) setSelected(null);
  }, [open]);

  const providers = [...(health?.providers ?? [])].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name),
  );
  const counts = health?.counts;
  const operational = (counts?.up ?? 0) + (counts?.degraded ?? 0);
  const down = counts?.down ?? 0;
  const degraded = counts?.degraded ?? 0;
  const noKey = counts?.unconfigured ?? 0;
  // Clases literales para que Tailwind las detecte.
  const tone = down ? 'text-critical' : degraded || noKey ? 'text-warn' : 'text-good';
  const selectedProvider = providers.find((p) => p.id === selected) ?? null;
  const summary = health
    ? t('{a} de {b} APIs respondiendo', { a: operational, b: providers.length }) +
      (down ? t(', {n} caídas', { n: down }) : '') +
      (degraded ? t(', {n} degradadas', { n: degraded }) : '') +
      (noKey ? t(', {n} sin clave', { n: noKey }) : '')
    : t('Conectando con el servidor');

  return (
    <div className="picker relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('Estado de las APIs: {x}', { x: summary })}
        title={summary}
        className={`picker-btn flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] text-ink-2 transition hover:text-ink ${
          down ? 'ring-1 ring-critical' : ''
        }`}
        style={{
          background: down
            ? 'color-mix(in srgb, var(--color-critical) 12%, transparent)'
            : 'color-mix(in srgb, var(--color-ink) 5%, transparent)',
        }}
      >
        <Activity size={14} className={tone} />
        <span className="hidden items-center gap-1 xl:flex" aria-hidden>
          {providers.map((p) => (
            <StatusDot key={p.id} status={p.status} pulse={false} size={6} />
          ))}
        </span>
        {health ? (
          <span className="num">
            <span className={tone}>{operational}</span>
            <span className="text-ink-3">/{providers.length}</span>
          </span>
        ) : (
          <span className="text-ink-3">…</span>
        )}
        {noKey > 0 && (
          <span className="hidden items-center gap-0.5 text-serious sm:flex">
            <KeyRound size={11} />
            <span className="num">{noKey}</span>
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t('Estado de las APIs')}
          // Opaco: dentro de la barra superior el desenfoque de .glass no actúa.
          style={{ background: 'var(--color-panel)' }}
          className="picker-pop glass dropdown-in scroll-thin fixed left-3 right-3 top-16 z-50 flex max-h-[calc(100vh-90px)] flex-col overflow-y-auto shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-11 sm:w-[360px]"
        >
          {selectedProvider ? (
            <ProviderDetail
              p={selectedProvider}
              events={health?.events ?? []}
              onBack={() => setSelected(null)}
              now={now}
            />
          ) : (
            <>
              <header className="border-b border-line px-4 py-3">
                <div className="text-sm font-semibold">{t('Estado de las APIs')}</div>
                <div className="text-[11px] text-ink-2">
                  {health ? (
                    <>
                      <span className="num text-ink">{operational}</span>/{providers.length}{' '}
                      {t('respondiendo')}
                      {down ? (
                        <span className="text-critical">
                          {' '}
                          · {down} {t('caídas')}
                        </span>
                      ) : null}
                      {noKey ? (
                        <span className="text-serious">
                          {' '}
                          · {noKey} {t('sin clave')}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    'Conectando…'
                  )}
                </div>
              </header>
              <ul className="p-2">
                {!health &&
                  Array.from({ length: 8 }).map((_, i) => (
                    <li key={i} className="skeleton my-1.5 h-11" />
                  ))}
                {providers.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => setSelected(p.id)}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-ink/[0.04] focus-visible:outline focus-visible:outline-accent"
                      title={t('{a}: {b}', { a: p.name, b: PROVIDER_STATUS[p.status].label })}
                    >
                      <StatusDot status={p.status} />
                      <ProviderRow p={p} now={now} />
                    </button>
                  </li>
                ))}
              </ul>
              {health && (
                <footer className="border-t border-line px-4 py-2 text-[11px] text-ink-3">
                  {health.events.length ? (
                    <span>
                      {t('Último error:')}{' '}
                      <span className="text-ink-2">{health.events[0].provider}</span>{' '}
                      {ago(health.events[0].t, now)}
                    </span>
                  ) : (
                    <span>{t('Sin errores registrados')}</span>
                  )}
                </footer>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ProviderRow({ p, now }: { p: ProviderHealth; now: number }) {
  const quota = p.monthlyQuota ? p.monthCalls / p.monthlyQuota : null;
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5">
        <span className="truncate text-[13px] font-medium">{p.name}</span>
        {p.keyMode !== 'none' && (
          <KeyRound
            size={11}
            className={
              p.keyConfigured
                ? 'text-good'
                : p.keyMode === 'optional'
                  ? 'text-ink-3'
                  : 'text-serious'
            }
            aria-label={p.keyConfigured ? t('Clave configurada') : t('Sin clave')}
          />
        )}
        <span className="num ml-auto text-[11px] text-ink-2">{ms(p.latency.p50)}</span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <LatencySpark samples={p.samples} />
        <div className="ml-auto text-right text-[10px] leading-tight text-ink-3">
          <div className="num">
            {p.successRate === null ? '—' : pct(p.successRate * 100, 0, false)} {t('ok')}
          </div>
          <div>
            {(p.status === 'down' || p.status === 'degraded') && p.lastErrorAt
              ? t('error {x}', { x: ago(p.lastErrorAt, now) })
              : ago(p.lastSuccessAt, now)}
          </div>
        </div>
      </div>
      {quota !== null && (
        <div
          className="mt-1 h-1 overflow-hidden rounded bg-ink/5"
          title={t('{a} de {b} llamadas este mes', { a: p.monthCalls, b: p.monthlyQuota ?? '' })}
        >
          <div
            className="h-full rounded"
            style={{
              width: `${Math.min(100, quota * 100)}%`,
              background:
                quota > 0.9
                  ? 'var(--color-critical)'
                  : quota > 0.7
                    ? 'var(--color-warn)'
                    : 'var(--color-accent)',
            }}
          />
        </div>
      )}
    </div>
  );
}
