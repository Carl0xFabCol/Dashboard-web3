import { lazy, Suspense, useMemo } from 'react';
import { useNow, useLiveHealth } from './lib/api';
import { AppContext, type AppState } from './lib/appContext';
import { LAYOUTS, useLayout, type LayoutId } from './lib/layout';
import { useTheme } from './lib/theme';
import { useLang } from './lib/i18n';
import { useAccount } from './lib/account';
import { Toasts, useToasts } from './components/Toasts';

// Cada diseño se carga solo cuando se elige.
const VIEWS = {
  corriente: lazy(() => import('./layouts/Corriente')),
  cristal: lazy(() => import('./layouts/Cristal')),
  sistema: lazy(() => import('./layouts/Sistema')),
} satisfies Record<LayoutId, unknown>;

export default function App() {
  const { toasts, push, dismiss } = useToasts();
  const { health, state } = useLiveHealth(push);
  const now = useNow(1000);
  const [theme, setTheme] = useTheme();
  const [layout, setLayoutRaw] = useLayout();
  const [lang, setLang] = useLang();
  const account = useAccount();

  const value = useMemo<AppState>(
    () => ({
      health,
      stream: state,
      now,
      theme,
      setTheme,
      layout,
      lang,
      setLang,
      account,
      // Al cambiar de diseño se aplica también su tema propio (luego puede cambiarse).
      setLayout: (l) => {
        setLayoutRaw(l);
        setTheme(LAYOUTS.find((x) => x.id === l)!.defaultTheme);
      },
    }),
    [health, state, now, theme, setTheme, layout, setLayoutRaw, lang, setLang, account],
  );

  const View = VIEWS[layout];
  return (
    <AppContext.Provider value={value}>
      <Suspense fallback={<div className="skeleton m-6 h-40" />}>
        {/* Al cambiar de idioma se vuelve a montar la vista para traducir todo. */}
        <View key={`${layout}-${lang}`} />
      </Suspense>
      <Toasts toasts={toasts} dismiss={dismiss} />
    </AppContext.Provider>
  );
}
