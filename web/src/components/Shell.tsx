import { t } from '../lib/i18n';
import { useApp } from '../lib/appContext';
import { clock } from '../lib/format';
import { ApiStatusMenu } from './ApiStatusPanel';
import { DesignPicker } from './DesignPicker';
import { ThemePicker } from './ThemePicker';
import { LanguagePicker } from './LanguagePicker';
import { AccountMenu } from './AccountMenu';
import { tj } from '../lib/tj';

/** Conexión en tiempo real con el servidor. */
export function LiveBadge({ showClock = true }: { showClock?: boolean }) {
  const { stream, now } = useApp();
  const live = stream === 'open';
  return (
    <span
      className="live-badge inline-flex items-center gap-2 text-[12px]"
      title={live ? t('Conectado en tiempo real') : t('Reconectando con el servidor')}
    >
      <span
        className={`h-2 w-2 rounded-full ${live ? 'pulse-dot bg-good text-good' : 'bg-warn'}`}
      />
      <span className="text-ink-2">{live ? t('En vivo') : t('Reconectando')}</span>
      {showClock && <span className="num text-ink-3">{clock(now)}</span>}
    </span>
  );
}

/** Estado de APIs, idioma, tema, diseño y cuenta: presentes en todos los diseños. */
export function Controls() {
  const { health, now, theme, setTheme, layout, setLayout, lang, setLang, account } = useApp();
  return (
    <div className="controls flex shrink-0 items-center gap-2">
      <ApiStatusMenu health={health} now={now} />
      <LanguagePicker lang={lang} onChange={setLang} />
      <ThemePicker theme={theme} onChange={setTheme} />
      <DesignPicker layout={layout} onChange={setLayout} />
      <AccountMenu account={account} now={now} />
    </div>
  );
}

/** Avisos globales: modo demo y conexión perdida con el servidor. */
export function Banners() {
  const { health, stream } = useApp();
  return (
    <>
      {health?.mock && (
        <div
          role="status"
          className="banner mb-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-2 text-[13px]"
        >
          {tj(
            '{b} los datos son simulados (MOCK_APIS). Arranca con {c} para usar las APIs reales.',
            {
              b: <b>{t('Modo demo:')}</b>,
              c: <code className="num">npm run dev</code>,
            },
          )}
        </div>
      )}
      {stream === 'closed' && (
        <div
          role="alert"
          className="banner mb-4 rounded-xl border border-critical/40 bg-critical/10 px-4 py-2 text-[13px]"
        >
          {t('Sin conexión con el servidor. Reintentando…')}
        </div>
      )}
    </>
  );
}

export function Disclaimer({ className = '' }: { className?: string }) {
  return (
    <footer className={`text-[11px] text-ink-3 ${className}`}>
      {t(
        'Datos de APIs públicas gratuitas; pueden tener retrasos. No es asesoramiento financiero.',
      )}
    </footer>
  );
}
