import { useEffect, useState } from 'react';
import { EN } from './locales/en';

/*
 * Traducción sencilla: el texto en español es la clave y el inglés sale de
 * locales/en.ts. Si falta una traducción se muestra el español (y un test
 * comprueba que no falte ninguna).
 */
export type Lang = 'es' | 'en';
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: 'es', label: 'Español', short: 'ES' },
  { id: 'en', label: 'English', short: 'EN' },
];
const KEY = 'chainboard-lang';

function initial(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved === 'es' || saved === 'en') return saved;
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let current: Lang = typeof localStorage === 'undefined' ? 'es' : initial();

export const getLang = () => current;
export const locale = () => (current === 'en' ? 'en-US' : 'es-ES');

export function t(es: string, vars?: Record<string, string | number>): string {
  let s = current === 'en' ? (EN[es] ?? es) : es;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Marca un texto para traducir más tarde con t() (lo usa el test de cobertura). */
export const k = (es: string) => es;

export function useLang() {
  const [lang, setLang] = useState<Lang>(current);
  useEffect(() => {
    current = lang;
    document.documentElement.lang = lang;
    localStorage.setItem(KEY, lang);
  }, [lang]);
  // El valor global se fija antes de pintar para que el primer render ya salga traducido.
  const set = (l: Lang) => {
    current = l;
    setLang(l);
  };
  return [lang, set] as const;
}
