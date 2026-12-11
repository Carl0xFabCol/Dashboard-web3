import { t } from '../lib/i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, LayoutGrid, type LucideIcon } from 'lucide-react';
import { useApp } from '../lib/appContext';
import { num, pct, usd } from '../lib/format';
import { useHashPage } from '../lib/layout';
import { COMPARE } from '../lib/sections';
import { useSections } from '../lib/sectionPrefs';
import { CompareCard } from '../components/Compare';
import { colorFor } from '../lib/status';
import { useSummary } from '../lib/summary';
import { Banners, Controls, Disclaimer, LiveBadge } from '../components/Shell';
import { Gauge } from '../components/charts';
import { StatusDot } from '../components/StatusDot';
import './cristal.css';

// Con getters: los textos se traducen al leerlos, no al cargar el módulo.
type CPage = { id: string; title: string; desc: string; icon: LucideIcon };
const pagesFor = (sections: CPage[]): CPage[] => [
  {
    id: 'resumen',
    get title() {
      return t('Resumen');
    },
    get desc() {
      return t('Lo más importante de un vistazo.');
    },
    icon: LayoutGrid,
  },
  COMPARE,
  ...sections,
];

/** Widget al estilo de macOS: tamaño pequeño, mediano o grande; al pulsarlo abre su sección. */
function Widget({
  size,
  title,
  to,
  go,
  children,
}: {
  size: 's' | 'm' | 'l';
  title: string;
  to: string;
  go: (p: string) => void;
  children: ReactNode;
}) {
  return (
    <button
      className={`cs-widget cs-${size}`}
      onClick={() => go(to)}
      aria-label={t('{x}: abrir sección', { x: title })}
    >
      <span className="cs-wtitle">{title}</span>
      <div className="cs-wbody">{children}</div>
    </button>
  );
}

function Big({ children, tone }: { children: ReactNode; tone?: 'up' | 'down' }) {
  return <div className={`cs-big num ${tone ? `cs-${tone}` : ''}`}>{children}</div>;
}
const Sub = ({ children }: { children: ReactNode }) => <div className="cs-sub">{children}</div>;
const tone = (v: number | null | undefined) =>
  v === null || v === undefined ? undefined : v >= 0 ? 'up' : 'down';

function Overview({ go }: { go: (p: string) => void }) {
  const s = useSummary();
  const { health } = useApp();
  const chains = [...(s.chains?.chains ?? [])]
    .filter((c) => (c.dexVolume24hUsd ?? 0) > 0)
    .sort((a, b) => (b.dexVolume24hUsd ?? 0) - (a.dexVolume24hUsd ?? 0))
    .slice(0, 5);
  const maxDex = chains[0]?.dexVolume24hUsd ?? 1;
  const net = s.btcNet?.netflowUsd ?? null;
  const providers = health?.providers ?? [];
  const up = providers.filter((p) => p.status === 'up' || p.status === 'degraded').length;

  return (
    <div className="cs-grid">
      <Widget size="s" title={t('Capitalización')} to="flujos" go={go}>
        <Big>{usd(s.marketCap)}</Big>
        <Sub>
          <span className={`cs-${tone(s.marketCapChange)}`}>{pct(s.marketCapChange, 1)}</span>{' '}
          {t('en 24 h')}
        </Sub>
      </Widget>
      <Widget size="s" title={t('Spot 24 h')} to="exchanges" go={go}>
        <Big>{usd(s.spotTotal)}</Big>
        <Sub>{t('{n} exchanges CEX y DEX', { n: s.venues?.venues.length ?? 0 })}</Sub>
      </Widget>
      <Widget size="s" title={t('Futuros 24 h')} to="exchanges" go={go}>
        <Big>{usd(s.futuresTotal)}</Big>
        <Sub>{t('Interés abierto {x}', { x: usd(s.oiTotal) })}</Sub>
      </Widget>
      <Widget size="s" title={t('BTC neto a exchanges')} to="flujos" go={go}>
        <Big tone={net === null ? undefined : net > 0 ? 'down' : 'up'}>{usd(net)}</Big>
        <Sub>
          {net === null
            ? t('Sin datos')
            : net > 0
              ? t('Entra a exchanges')
              : t('Sale de exchanges')}
        </Sub>
      </Widget>

      <Widget size="l" title={t('Precios')} to="exchanges" go={go}>
        <ul className="cs-prices">
          {s.prices.slice(0, 8).map((p) => (
            <li key={p.id}>
              <span className="cs-sym">{p.symbol}</span>
              <span className="num">{usd(p.usd, { compact: false })}</span>
              <span className={`num cs-chg cs-${tone(p.change24h)}`}>{pct(p.change24h, 1)}</span>
            </li>
          ))}
          {!s.prices.length && <li className="skeleton h-40" />}
        </ul>
      </Widget>

      <Widget size="m" title={t('Volumen DEX por blockchain')} to="onchain" go={go}>
        <ul className="cs-bars">
          {chains.map((c) => (
            <li key={c.chain}>
              <span className="cs-bl">{c.chain}</span>
              <span className="cs-bt">
                <i style={{ width: `${((c.dexVolume24hUsd ?? 0) / maxDex) * 100}%` }} />
              </span>
              <span className="num cs-bv">{usd(c.dexVolume24hUsd)}</span>
            </li>
          ))}
        </ul>
      </Widget>

      <Widget size="m" title={t('Hyperliquid')} to="exchanges" go={go}>
        <div className="cs-split">
          <div>
            <Big>{usd(s.hl?.hype.price ?? null, { compact: false })}</Big>
            <Sub>
              HYPE{' '}
              <span className={`cs-${tone(s.hl?.hype.changePct)}`}>
                {pct(s.hl?.hype.changePct ?? null, 1)}
              </span>
            </Sub>
          </div>
          <div>
            <Big>{usd(s.hl?.perps.volumeUsd ?? null)}</Big>
            <Sub>{t('Perpetuos 24 h')}</Sub>
          </div>
          <div>
            <Big>{usd(s.hl?.perps.openInterestUsd ?? null)}</Big>
            <Sub>{t('Interés abierto')}</Sub>
          </div>
        </div>
      </Widget>

      <Widget size="s" title={t('Miedo y codicia')} to="flujos" go={go}>
        {s.fearGreed ? (
          <div className="cs-gauge">
            <Gauge value={s.fearGreed.value} label={s.fearGreed.label} />
          </div>
        ) : (
          <Sub>{t('Sin datos')}</Sub>
        )}
      </Widget>

      <Widget size="s" title={t('Contratos 24 h')} to="contratos" go={go}>
        <Big>{num(s.contracts24h, { compact: false })}</Big>
        <Sub>{t('{n} cadenas EVM', { n: s.contractChains })}</Sub>
      </Widget>

      <Widget size="m" title={t('Exchanges')} to="exchanges" go={go}>
        <ul className="cs-venues">
          <li className="cs-venues-h">
            <span />
            <span>{t('Spot')}</span>
            <span>{t('Futuros')}</span>
          </li>
          {(s.venues?.venues ?? []).map((v) => (
            <li key={v.venue}>
              <span>
                <i style={{ background: colorFor(v.venue) }} />
                {v.venue}
              </span>
              <span className="num">{usd(v.spotVolumeUsd)}</span>
              <span className="num">{usd(v.futuresVolumeUsd)}</span>
            </li>
          ))}
        </ul>
      </Widget>

      <Widget size="s" title={t('Stablecoins')} to="flujos" go={go}>
        <Big>{usd(s.stablecoins)}</Big>
        <Sub>{t('En circulación')}</Sub>
      </Widget>

      <Widget size="s" title={t('Dominancia BTC')} to="flujos" go={go}>
        <Big>{s.btcDominance === null ? '—' : pct(s.btcDominance, 1, false)}</Big>
        <Sub>{t('Del valor total del mercado')}</Sub>
      </Widget>

      <Widget size="m" title={t('Estado de las APIs')} to="resumen" go={go}>
        <Big>
          {up}
          <span className="cs-dim">/{providers.length}</span>
        </Big>
        <Sub>{t('respondiendo ahora')}</Sub>
        <div className="cs-dots" aria-hidden>
          {providers.map((p) => (
            <span key={p.id} title={p.name}>
              <StatusDot status={p.status} size={8} pulse={false} />
            </span>
          ))}
        </div>
      </Widget>
    </div>
  );
}

/** Diseño "Cristal" (skill Apple Design): barra lateral translúcida y una sección cada vez. */
export default function CristalLayout() {
  const { health, now } = useApp();
  const sections = useSections();
  const PAGES = pagesFor(sections);
  const [page, go] = useHashPage(
    PAGES.map((x) => x.id),
    'resumen',
  );
  const [scrolled, setScrolled] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const current = PAGES.find((p) => p.id === page)!;
  const section = sections.find((s) => s.id === page);

  // Borde de la barra de herramientas y título compacto al pasar el título grande.
  useEffect(() => {
    const on = () => {
      const r = titleRef.current?.getBoundingClientRect();
      setScrolled(!!r && r.bottom < 60);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [page]);

  const p = { health, now };
  return (
    <div className="cs">
      <aside className="cs-side" aria-label={t('Navegación')}>
        <div className="cs-app">
          <span className="cs-appicon">
            <Activity size={15} />
          </span>
          Chainboard
        </div>
        <nav>
          {PAGES.map(({ id, title, icon: Icon }) => (
            <button key={id} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}>
              <Icon size={16} />
              {title}
            </button>
          ))}
        </nav>
        <div className="cs-side-foot">
          <LiveBadge />
        </div>
      </aside>

      <div className="cs-content">
        <div className="cs-toolbar" data-scrolled={scrolled || undefined}>
          <span className="cs-toolbar-title" aria-hidden={!scrolled}>
            {current.title}
          </span>
          <Controls />
        </div>
        <main key={page} className="cs-page">
          <Banners />
          <h1 ref={titleRef} className="cs-title">
            {current.title}
          </h1>
          <p className="cs-desc">{current.desc}</p>
          {page === COMPARE.id ? (
            <div className="cs-cards">
              <CompareCard {...p} />
            </div>
          ) : section ? (
            <div className="cs-cards">
              {section.cards.map((C, i) => (
                <C key={i} {...p} />
              ))}
            </div>
          ) : (
            <Overview go={go} />
          )}
          <Disclaimer className="cs-foot" />
        </main>
      </div>

      <nav className="cs-tabs" aria-label={t('Secciones')}>
        {PAGES.map(({ id, title, icon: Icon }) => (
          <button key={id} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}>
            <Icon size={20} />
            <span>{title}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
