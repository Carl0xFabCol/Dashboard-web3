import { t } from './i18n';
import { useEffect, useState } from 'react';

export const THEMES = [
  {
    id: 'neon',
    get name() {
      return t('Neón');
    },
    swatch: ['#06080f', '#00e5ff', '#b26bff'],
  },
  {
    id: 'medianoche',
    get name() {
      return t('Medianoche');
    },
    swatch: ['#0a0c11', '#8fb0ff', '#c3cbe0'],
  },
  {
    id: 'aurora',
    get name() {
      return t('Aurora');
    },
    swatch: ['#040d0c', '#2ee6a6', '#4cc9f0'],
  },
  {
    id: 'synthwave',
    get name() {
      return t('Synthwave');
    },
    swatch: ['#0c0614', '#ff4fd8', '#ffb347'],
  },
  {
    id: 'claro',
    get name() {
      return t('Claro');
    },
    swatch: ['#f3f5f9', '#2563eb', '#7c3aed'],
  },
  {
    id: 'abisal',
    get name() {
      return t('Abisal');
    },
    swatch: ['#0f1b2d', '#f2c14e', '#7fd1c7'],
  },
  {
    id: 'grafito',
    get name() {
      return t('Grafito');
    },
    swatch: ['#1c1c1e', '#0a84ff', '#bf5af2'],
  },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
const KEY = 'pulso-theme';

export function initialTheme(): ThemeId {
  const saved = localStorage.getItem(KEY) as ThemeId | null;
  return THEMES.some((x) => x.id === saved) ? saved! : 'abisal';
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(initialTheme);
  // Cambio de tema suave (evita saltos bruscos de brillo).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('theme-transition');
    const timer = setTimeout(() => root.classList.remove('theme-transition'), 400);
    return () => clearTimeout(timer);
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);
  return [theme, setTheme] as const;
}
