import { categoryLabel, kindLabel } from '../lib/kinds';
import { k, t } from '../lib/i18n';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  LayoutDashboard,
  RefreshCw,
  Server,
  type LucideIcon,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshDataset } from '../lib/api';
import { useApp } from '../lib/appContext';
import { ago, ms, num, pct, usd } from '../lib/format';
import { useHashPage } from '../lib/layout';
import { COMPARE, type SECTIONS } from '../lib/sections';
import { useSections } from '../lib/sectionPrefs';
import { CompareCard } from '../components/Compare';
import { DATASET_STATUS, PROVIDER_STATUS } from '../lib/status';
import { useSummary } from '../lib/summary';
import type { DatasetStatus, ProviderHealth, ProviderStatus } from '../lib/types';
import { Banners, Controls, LiveBadge } from '../components/Shell';
import { Badge, Button, DataTable, Panel, StatTile, Tabs, type Tone } from './sistema/ui';
import { Guide } from './sistema/Guide';
import './sistema.css';

type Page = { id: string; title: string; icon: LucideIcon; group: 'Panel' | 'Sistema' };
// Con getters: los textos se traducen al leerlos, no al cargar el módulo.
const page = (id: string, es: string, icon: LucideIcon, group: Page['group']): Page => ({
  id,
  get title() {
    return t(es);
  },
  icon,
  group,
});
const pagesFor = (sections: typeof SECTIONS): Page[] => [
  page('resumen', k('Resumen'), LayoutDashboard, 'Panel'),
  {
    ...COMPARE,
    group: 'Panel',
    get title() {
      return COMPARE.title;
    },
  },
  ...sections.map((s) => ({
    id: s.id,
    get title() {
      return s.title;
    },
    icon: s.icon,
    group: 'Panel' as const,
  })),
  page('apis', k('APIs'), Server, 'Sistema'),
  page('guia', k('Guía de estilo'), BookOpen, 'Sistema'),
];

export const PROVIDER_TONE: Record<ProviderStatus, Tone> = {
  up: 'good',
  degraded: 'warn',
  down: 'critical',
  idle: 'neutral',
  unconfigured: 'serious',
};
const DATASET_TONE: Record<DatasetStatus, Tone> = {
  loading: 'neutral',
  ok: 'good',
  partial: 'warn',
  error: 'critical',
};
const DATASET_ICON: Record<DatasetStatus, string> = {
  loading: '○',
  ok: '●',
  partial: '▲',
  error: '✕',
};

type Density = 'compacto' | 'comodo';
function useDensity() {
  const [d, setD] = useState<Density>(() =>
    localStorage.getItem('pulso-densidad') === 'comodo' ? 'comodo' : 'compacto',
  );
  useEffect(() => localStorage.setItem('pulso-densidad', d), [d]);
  return [d, setD] as const;
}

function Overview({ go }: { go: (p: string) => void }) {
  const s = useSummary();
  const { health, now } = useApp();
  const qc = useQueryClient();
  const net = s.btcNet?.netflowUsd ?? null;
  const datasets = health?.datasets ?? [];
  const nameOf = (id: string) => health?.providers.find((p) => p.id === id)?.name ?? id;

  return (
    <>
      <div className="ss-stats">
        <StatTile
          label={t('Capitalización')}
          value={usd(s.marketCap)}
          delta={s.marketCapChange}
          onClick={() => go('flujos')}
        />
        <StatTile
          label={t('Spot 24 h')}
          value={usd(s.spotTotal)}
          note={t('4 exchanges')}
          onClick={() => go('exchanges')}
        />
        <StatTile
          label={t('Futuros 24 h')}
          value={usd(s.futuresTotal)}
          note={t('OI {v}', { v: usd(s.oiTotal) })}
          onClick={() => go('exchanges')}
        />
        <StatTile
          label={t('BTC neto a exchanges')}
          value={usd(net)}
          note={t(net === null ? 'sin datos' : net > 0 ? 'entrada neta' : 'salida neta')}
          onClick={() => go('flujos')}
        />
        <StatTile
          label={t('Volumen DEX 24 h')}
          value={usd(s.dexTotal)}
          note={t('{n} cadenas', { n: s.chains?.chains.length ?? 0 })}
          onClick={() => go('onchain')}
        />
        <StatTile
          label={t('Contratos 24 h')}
          value={num(s.contracts24h, { compact: false })}
          note={t('{n} cadenas EVM', { n: s.contractChains })}
          onClick={() => go('contratos')}
        />
      </div>

      <div className="ss-cols">
        <Panel title={t('Conjuntos de datos')} flush>
          <DataTable
            caption={t('Estado de cada conjunto de datos')}
            rows={datasets}
            rowKey={(d) => d.id}
            initialSort={{ key: 'estado', dir: 'desc' }}
            columns={[
              {
                key: 'nombre',
                label: t('Conjunto'),
                sort: (d) => d.title,
                render: (d) => t(d.title),
              },
              {
                key: 'estado',
                label: t('Estado'),
                sort: (d) => ['ok', 'loading', 'partial', 'error'].indexOf(d.status),
                render: (d) => (
                  <Badge tone={DATASET_TONE[d.status]} icon={DATASET_ICON[d.status]}>
                    {DATASET_STATUS[d.status].label}
                    {d.stale ? ` (${t('guardado')})` : ''}
                  </Badge>
                ),
              },
              {
                key: 'act',
                label: t('Actualizado'),
                align: 'right',
                sort: (d) => d.updatedAt,
                render: (d) => <span className="num">{ago(d.updatedAt, now)}</span>,
              },
              {
                key: 'dur',
                label: t('Duración'),
                align: 'right',
                sort: (d) => d.durationMs,
                render: (d) => <span className="num">{ms(d.durationMs)}</span>,
              },
              {
                key: 'acc',
                label: '',
                align: 'right',
                render: (d) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('Actualizar {x}', { x: t(d.title) })}
                    disabled={d.running}
                    onClick={async () => {
                      try {
                        qc.setQueryData(['dataset', d.id], await refreshDataset(d.id));
                      } catch {
                        /* el error se refleja en el estado */
                      }
                    }}
                  >
                    <RefreshCw size={12} className={d.running ? 'animate-spin' : ''} />
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
        <Panel
          title={t('Eventos recientes')}
          actions={
            <Button variant="ghost" size="sm" onClick={() => go('apis')}>
              {t('Ver APIs')}
            </Button>
          }
          flush
        >
          <EventList limit={8} nameOf={nameOf} />
        </Panel>
      </div>
    </>
  );
}

function EventList({ limit, nameOf }: { limit?: number; nameOf: (id: string) => string }) {
  const { health, now } = useApp();
  const events = (health?.events ?? []).slice(0, limit);
  if (!events.length)
    return <p className="ss-empty">{t('Sin errores registrados desde el arranque.')}</p>;
  return (
    <ul className="ss-events">
      {events.map((e) => (
        <li key={e.id}>
          <Badge tone="critical" icon="✕">
            {kindLabel(e.kind)}
          </Badge>
          <span className="ss-ev-main">
            <b>{nameOf(e.provider)}</b> {e.message}
          </span>
          <span className="num ss-ev-t">{ago(e.t, now)}</span>
        </li>
      ))}
    </ul>
  );
}

function ApisPage() {
  const { health, now } = useApp();
  const [filter, setFilter] = useState<'todas' | 'problemas'>('todas');
  const all = health?.providers ?? [];
  const rows = filter === 'todas' ? all : all.filter((p) => p.status !== 'up');
  const nameOf = (id: string) => all.find((p) => p.id === id)?.name ?? id;
  return (
    <>
      <div className="ss-stats ss-stats-4">
        {(['up', 'degraded', 'down', 'unconfigured'] as const).map((st) => (
          <StatTile
            key={st}
            label={PROVIDER_STATUS[st].label}
            value={health?.counts[st] ?? '—'}
            note={
              <Badge tone={PROVIDER_TONE[st]} icon={PROVIDER_STATUS[st].icon}>
                {t(st === 'up' ? 'sin incidencias' : 'revisar')}
              </Badge>
            }
          />
        ))}
      </div>
      <Panel
        title={t('Proveedores')}
        actions={
          <Tabs
            label={t('Filtro')}
            value={filter}
            onChange={setFilter}
            items={[
              ['todas', t('Todas ({n})', { n: all.length })],
              [
                'problemas',
                t('Con incidencias ({n})', { n: all.filter((p) => p.status !== 'up').length }),
              ],
            ]}
          />
        }
        flush
      >
        <DataTable<ProviderHealth>
          caption={t('Rendimiento de cada API')}
          rows={rows}
          rowKey={(p) => p.id}
          initialSort={{ key: 'estado', dir: 'asc' }}
          columns={[
            {
              key: 'nombre',
              label: t('API'),
              sort: (p) => p.name,
              render: (p) => (
                <span className="ss-cellstack">
                  <b>{p.name}</b>
                  <small>{categoryLabel(p.category)}</small>
                </span>
              ),
            },
            {
              key: 'estado',
              label: t('Estado'),
              sort: (p) => ['down', 'unconfigured', 'degraded', 'idle', 'up'].indexOf(p.status),
              render: (p) => (
                <Badge tone={PROVIDER_TONE[p.status]} icon={PROVIDER_STATUS[p.status].icon}>
                  {PROVIDER_STATUS[p.status].label}
                </Badge>
              ),
            },
            {
              key: 'ok',
              label: t('Éxito'),
              align: 'right',
              sort: (p) => p.successRate,
              render: (p) => (
                <span className="num">
                  {p.successRate === null ? '—' : pct(p.successRate * 100, 1, false)}
                </span>
              ),
            },
            {
              key: 'p50',
              label: t('p50'),
              align: 'right',
              sort: (p) => p.latency.p50,
              render: (p) => <span className="num">{ms(p.latency.p50)}</span>,
            },
            {
              key: 'p95',
              label: t('p95'),
              align: 'right',
              sort: (p) => p.latency.p95,
              render: (p) => <span className="num">{ms(p.latency.p95)}</span>,
            },
            {
              key: 'llamadas',
              label: t('Llamadas'),
              align: 'right',
              sort: (p) => p.total,
              render: (p) => <span className="num">{num(p.total, { compact: false })}</span>,
            },
            {
              key: 'cuota',
              label: t('Cuota mes'),
              align: 'right',
              sort: (p) => (p.monthlyQuota ? p.monthCalls / p.monthlyQuota : null),
              render: (p) =>
                p.monthlyQuota ? (
                  <span className="num">
                    {pct((p.monthCalls / p.monthlyQuota) * 100, 1, false)}
                  </span>
                ) : (
                  <span className="ss-muted">{t('sin límite')}</span>
                ),
            },
            {
              key: 'ultimo',
              label: t('Último éxito'),
              align: 'right',
              sort: (p) => p.lastSuccessAt,
              render: (p) => <span className="num">{ago(p.lastSuccessAt, now)}</span>,
            },
            {
              key: 'error',
              label: t('Último error'),
              render: (p) =>
                p.lastError ? (
                  <span className="ss-err" title={p.lastError.message}>
                    {p.lastError.message}
                  </span>
                ) : (
                  <span className="ss-muted">—</span>
                ),
            },
          ]}
        />
      </Panel>
      <div className="ss-gap" />
      <Panel title={t('Registro de errores')} flush>
        <EventList nameOf={nameOf} />
      </Panel>
    </>
  );
}

/** Diseño "Sistema" (skill Design System): consola con componentes y tokens documentados. */
export default function SistemaLayout() {
  const { health, now } = useApp();
  const sections = useSections();
  const PAGES = pagesFor(sections);
  const [page, go] = useHashPage(
    PAGES.map((x) => x.id),
    'resumen',
  );
  const [density, setDensity] = useDensity();
  const current = PAGES.find((p) => p.id === page)!;
  const section = sections.find((s) => s.id === page);
  const p = { health, now };

  return (
    <div className="ss" data-density={density}>
      <aside className="ss-nav" aria-label={t('Navegación')}>
        <div className="ss-brand">
          <span className="ss-logo" aria-hidden />
          Chainboard
        </div>
        {(['Panel', 'Sistema'] as const).map((g) => (
          <div key={g} className="ss-navgroup">
            <span className="ss-navlabel">{t(g)}</span>
            {PAGES.filter((x) => x.group === g).map(({ id, title, icon: Icon }) => (
              <button
                key={id}
                onClick={() => go(id)}
                aria-current={page === id ? 'page' : undefined}
              >
                <Icon size={15} />
                {title}
              </button>
            ))}
          </div>
        ))}
        <div className="ss-navfoot">
          <LiveBadge />
        </div>
      </aside>

      <div className="ss-body">
        <header className="ss-head">
          <nav className="ss-crumbs" aria-label={t('Ruta')}>
            <span>Chainboard</span>
            <ChevronRight size={13} />
            <span>{t(current.group)}</span>
            <ChevronRight size={13} />
            <b aria-current="page">{current.title}</b>
          </nav>
          <Tabs
            label={t('Densidad')}
            value={density}
            onChange={setDensity}
            items={[
              ['compacto', t('Compacto')],
              ['comodo', t('Cómodo')],
            ]}
          />
          <Controls />
        </header>
        <main className="ss-main">
          <Banners />
          <div className="ss-titlebar">
            <h1>{current.title}</h1>
            {section && <p>{section.desc}</p>}
            {page === COMPARE.id && <p>{COMPARE.desc}</p>}
          </div>
          {page === 'resumen' && <Overview go={go} />}
          {page === COMPARE.id && <CompareCard {...p} />}
          {page === 'apis' && <ApisPage />}
          {page === 'guia' && <Guide />}
          {section && (
            <div className="ss-grid">
              {section.cards.map((C, i) => (
                <C key={i} {...p} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
