import { t } from '../lib/i18n';
import { tj } from '../lib/tj';
import { fgLabel } from '../components/charts';
import { useApp } from '../lib/appContext';
import { ago, num, pct, usd } from '../lib/format';
import { COMPARE } from '../lib/sections';
import { useSections } from '../lib/sectionPrefs';
import { useSummary } from '../lib/summary';
import { useActiveSection } from '../lib/useActive';
import { useDataset } from '../lib/api';
import { Banners, Controls, Disclaimer, LiveBadge } from '../components/Shell';
import { CompareCard } from '../components/Compare';
import { River } from './River';
import './corriente.css';

/** Frases con las cifras del día, en lugar de una fila de tarjetas KPI. */
function Facts() {
  const s = useSummary();
  const net = s.btcNet?.netflowUsd ?? null;
  const fg = s.fearGreed;
  return (
    <div className="facts">
      <p>
        {s.marketCapChange === null
          ? tj('El mercado cripto vale {v}.', { v: <b className="num">{usd(s.marketCap)}</b> })
          : tj('El mercado cripto vale {v}, {c} en 24 h.', {
              v: <b className="num">{usd(s.marketCap)}</b>,
              c: (
                <span className={s.marketCapChange >= 0 ? 'up' : 'down'}>
                  {pct(s.marketCapChange, 1)}
                </span>
              ),
            })}
      </p>
      <p>
        {net === null
          ? t('Sin dato de flujo neto de BTC a exchanges.')
          : tj(
              net > 0
                ? 'Entraron {v} netos de BTC a los exchanges el último día.'
                : 'Salieron {v} netos de BTC de los exchanges el último día.',
              { v: <b className="num">{usd(Math.abs(net))}</b> },
            )}
      </p>
      <p>
        {tj('Se desplegaron {v} contratos en {n} cadenas EVM.', {
          v: <b className="num">{num(s.contracts24h, { compact: false })}</b>,
          n: s.contractChains,
        })}
      </p>
      <p>
        {fg
          ? tj('Miedo y codicia marca {v}: {l}.', {
              v: <b className="num">{fg.value}</b>,
              l: fgLabel(fg.label).toLowerCase(),
            })
          : t('Índice de miedo y codicia sin datos.')}
      </p>
    </div>
  );
}

/** Diseño "Corriente" (skill Frontend Design): el río de capital como protagonista. */
export default function CorrienteLayout() {
  const { health, now } = useApp();
  const sections = useSections();
  const active = useActiveSection(['rio', COMPARE.id, ...sections.map((s) => s.id)]);
  const venues = useDataset('venues').data;
  const p = { health, now };

  return (
    <div className="cr">
      <header className="cr-top">
        <a href="#rio" className="cr-mark">
          Chainboard
        </a>
        <LiveBadge />
        <Controls />
      </header>

      <div className="cr-wrap">
        <nav className="cr-rail" aria-label={t('Secciones')}>
          <a href="#rio" aria-current={active === 'rio' ? 'true' : undefined}>
            {t('Hoy')}
          </a>
          <a href="#comparar" aria-current={active === COMPARE.id ? 'true' : undefined}>
            {COMPARE.title}
          </a>
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? 'true' : undefined}>
              {s.title}
            </a>
          ))}
        </nav>

        <main className="cr-main">
          <Banners />
          <section id="rio" className="cr-hero">
            <h1>{t('Por dónde se mueve el dinero hoy')}</h1>
            <p className="cr-lede">
              {t(
                'Volumen negociado en las últimas 24 horas. La longitud de cada carril es su volumen; cada tramo, un exchange o una blockchain.',
              )}
              {venues?.updatedAt && (
                <> {t('Actualizado {x}.', { x: ago(venues.updatedAt, now) })}</>
              )}
            </p>
            <River />
            <Facts />
          </section>

          <section id={COMPARE.id} className="cr-sec">
            <header>
              <h2>{COMPARE.title}</h2>
              <p>{COMPARE.desc}</p>
            </header>
            <CompareCard {...p} />
          </section>

          {sections.map(({ id, title, desc, cards }) => (
            <section key={id} id={id} className="cr-sec">
              <header>
                <h2>{title}</h2>
                <p>{desc}</p>
              </header>
              <div className="cr-pair">
                {cards.map((C, i) => (
                  <C key={i} {...p} />
                ))}
              </div>
            </section>
          ))}
          <Disclaimer className="cr-foot" />
        </main>
      </div>
    </div>
  );
}
