import { t } from './i18n';
import { useEffect, useRef, useState } from 'react';
import type { ThemeId } from './theme';

/**
 * Tipos de diseño. Cada uno tiene su propia estructura (navegación, jerarquía,
 * contenedores) y comparte los mismos datos y componentes de contenido.
 */
export const LAYOUTS = [
  {
    id: 'corriente',
    get name() {
      return t('Corriente');
    },
    skill: 'Frontend Design',
    get description() {
      return t('El río de capital como protagonista y lectura editorial.');
    },
    defaultTheme: 'abisal',
  },
  {
    id: 'cristal',
    get name() {
      return t('Cristal');
    },
    skill: 'Apple Design',
    get description() {
      return t('Barra lateral translúcida, widgets y una sección cada vez.');
    },
    defaultTheme: 'grafito',
  },
  {
    id: 'sistema',
    get name() {
      return t('Sistema');
    },
    skill: 'Design System',
    get description() {
      return t('Consola densa con tokens, tablas ordenables y guía de estilo.');
    },
    defaultTheme: 'medianoche',
  },
] as const satisfies readonly {
  id: string;
  name: string;
  skill: string;
  description: string;
  defaultTheme: ThemeId;
}[];

export type LayoutId = (typeof LAYOUTS)[number]['id'];
const KEY = 'pulso-layout';

function initialLayout(): LayoutId {
  const saved = localStorage.getItem(KEY) as LayoutId | null;
  return LAYOUTS.some((l) => l.id === saved) ? saved! : 'corriente';
}

export function useLayout() {
  const [layout, setLayout] = useState<LayoutId>(initialLayout);
  useEffect(() => {
    document.documentElement.dataset.layout = layout;
    localStorage.setItem(KEY, layout);
  }, [layout]);
  return [layout, setLayout] as const;
}

/** Ruta interna basada en el hash (#/exchanges), para los diseños con páginas. */
export function useHashPage(pages: readonly string[], fallback: string) {
  // Las páginas pueden cambiar (secciones ocultas por el usuario): se leen siempre las actuales.
  const valid = useRef(pages);
  valid.current = pages;
  const read = () => {
    const h = window.location.hash.replace(/^#\/?/, '');
    return valid.current.includes(h) ? h : fallback;
  };
  const [raw, setPage] = useState(read);
  const page = pages.includes(raw) ? raw : fallback;
  useEffect(() => {
    const on = () => setPage(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (p: string) => {
    window.location.hash = `/${p}`;
    window.scrollTo({ top: 0 });
  };
  return [page, go] as const;
}
