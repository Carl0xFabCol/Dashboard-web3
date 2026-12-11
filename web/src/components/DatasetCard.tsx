import { kindLabel } from '../lib/kinds';
import { t } from '../lib/i18n';
import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CircleAlert, Clock, RefreshCw, ServerCrash } from 'lucide-react';
import { refreshDataset, useDataset } from '../lib/api';
import { ago, ms, until } from '../lib/format';
import { DATASET_STATUS } from '../lib/status';
import type { DatasetState, Health } from '../lib/types';
import { ErrorBoundary } from './ErrorBoundary';
import { StatusDot } from './StatusDot';

interface Props<T> {
  dataset: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  health: Health | null;
  now: number;
  className?: string;
  /** Proveedores a mostrar como fuente (por defecto, los del dataset). */
  sources?: string[];
  skeletonHeight?: number;
  children: (data: T, state: DatasetState<T>) => ReactNode;
}

export function DatasetCard<T>({
  dataset,
  title,
  subtitle,
  icon,
  health,
  now,
  className = '',
  sources,
  skeletonHeight = 220,
  children,
}: Props<T>) {
  const q = useDataset<T>(dataset);
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const s = q.data;
  const providerIds = sources ?? s?.providers ?? [];
  const providers = providerIds
    .map((id) => health?.providers.find((p) => p.id === id))
    .filter(Boolean);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await refreshDataset(dataset);
      qc.setQueryData(['dataset', dataset], next);
    } catch {
      /* el error se refleja en el estado */
    } finally {
      setRefreshing(false);
    }
  };

  const busy = refreshing || s?.running;
  const st = s ? DATASET_STATUS[s.status] : null;

  return (
    <section
      className={`card ds group/card flex min-w-0 flex-col ${className}`}
      aria-busy={busy || undefined}
    >
      <header className="ds-head flex items-start gap-3 px-5 pt-5">
        {icon && (
          <span className="ds-icon mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="ds-title text-[15px] font-semibold leading-tight tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="ds-sub mt-1 text-[12px] leading-snug text-ink-3">{subtitle}</p>
          )}
        </div>
        <div className="ds-meta flex shrink-0 items-center gap-1.5 text-[11px] text-ink-3">
          {s?.updatedAt && (
            <span
              className="ds-stamp num inline-flex items-center gap-1.5 rounded-full px-2 py-1"
              style={{ background: 'color-mix(in srgb, var(--color-ink) 5%, transparent)' }}
              title={t('{state}. Última carga en {d}', {
                state: st?.label ?? '',
                d: ms(s.durationMs),
              })}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: st?.color }} />
              <span className="ds-state">{st?.label}</span>
              {ago(s.updatedAt, now)}
            </span>
          )}
          <button
            onClick={onRefresh}
            disabled={busy}
            className="ds-refresh rounded-lg p-1.5 text-ink-3 opacity-60 transition hover:bg-ink/5 hover:text-accent group-hover/card:opacity-100 focus-visible:opacity-100 disabled:opacity-40"
            aria-label={t('Actualizar ahora')}
            title={t('Actualizar ahora')}
          >
            <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Avisos de estado */}
      <div className="ds-notices px-5">
        {q.isError && (
          <Notice tone="critical" icon={<ServerCrash size={14} />}>
            {(q.error as Error).message}
          </Notice>
        )}
        {s?.status === 'error' && s.error && (
          <Notice tone="critical" icon={<CircleAlert size={14} />}>
            <b>{kindLabel(s.error.kind)}</b> {t('en {x}', { x: s.error.provider })}:{' '}
            {s.error.message}
            {s.stale && s.updatedAt && (
              <span className="block text-ink-2">
                {t('Mostrando los últimos datos válidos ({x}).', { x: ago(s.updatedAt, now) })}
              </span>
            )}
            {s.nextRunAt && s.nextRunAt > now && (
              <span className="block text-ink-3">
                {t('Reintento automático {x}.', { x: until(s.nextRunAt, now) })}
              </span>
            )}
          </Notice>
        )}
        {s?.status !== 'error' && s?.stale && (
          <Notice tone="warn" icon={<Clock size={14} />}>
            {t('Datos guardados de la sesión anterior; actualizando…')}
          </Notice>
        )}
        {s?.sourceErrors?.length ? (
          <Notice tone="warn" icon={<AlertTriangle size={14} />}>
            {t('Datos parciales. Fallaron:')}{' '}
            {s.sourceErrors
              .map((e) => `${e.source} (${e.provider}: ${kindLabel(e.kind).toLowerCase()})`)
              .join(', ')}
            .
          </Notice>
        ) : null}
      </div>

      <div className="ds-body min-h-0 flex-1 px-5 pb-4 pt-4">
        {s?.data ? (
          <ErrorBoundary label={dataset}>{children(s.data, s)}</ErrorBoundary>
        ) : s?.status === 'error' || q.isError ? (
          <div
            className="flex items-center justify-center text-sm text-ink-3"
            style={{ height: skeletonHeight }}
          >
            {t('Sin datos disponibles todavía.')}
          </div>
        ) : (
          <div className="skeleton" style={{ height: skeletonHeight }} />
        )}
      </div>

      {providers.length > 0 && (
        <footer
          className="ds-foot flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-5 py-2.5 text-[10.5px] text-ink-3"
          style={{ borderColor: 'color-mix(in srgb, var(--color-ink) 6%, transparent)' }}
        >
          <span>{t('Fuente')}</span>
          {providers.map((p) => (
            <span key={p!.id} className="inline-flex items-center gap-1.5 text-ink-2">
              <StatusDot status={p!.status} size={6} pulse={false} /> {p!.name}
            </span>
          ))}
        </footer>
      )}
    </section>
  );
}

function Notice({
  tone,
  icon,
  children,
}: {
  tone: 'critical' | 'warn';
  icon: ReactNode;
  children: ReactNode;
}) {
  const color = tone === 'critical' ? 'var(--color-critical)' : 'var(--color-warn)';
  return (
    <div
      role={tone === 'critical' ? 'alert' : 'status'}
      className="ds-notice mt-3 flex gap-2 rounded-xl px-3 py-2 text-[12px] leading-snug text-ink"
      style={{
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 35%, transparent)`,
      }}
    >
      <span style={{ color }} className="mt-px shrink-0">
        {icon}
      </span>
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}
