import { useSyncExternalStore } from 'react';

/**
 * Valor guardado en localStorage que avisa a todos los componentes al cambiar
 * (también desde otra pestaña o al sincronizar la cuenta).
 */
export function createStored<T>(key: string, fallback: T, valid: (v: unknown) => v is T) {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } | null = null;

  const read = (): T => {
    const raw = localStorage.getItem(key);
    if (cache && cache.raw === raw) return cache.value;
    let value = fallback;
    try {
      const parsed = raw === null ? fallback : JSON.parse(raw);
      if (valid(parsed)) value = parsed;
    } catch {
      /* valor por defecto */
    }
    cache = { raw, value };
    return value;
  };
  const notify = () => listeners.forEach((l) => l());
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => e.key === key && notify());

  return {
    key,
    get: read,
    set(next: T | ((prev: T) => T)) {
      const v = typeof next === 'function' ? (next as (p: T) => T)(read()) : next;
      localStorage.setItem(key, JSON.stringify(v));
      notify();
    },
    use(): T {
      return useSyncExternalStore(
        (l) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
        read,
        () => fallback,
      );
    },
  };
}
