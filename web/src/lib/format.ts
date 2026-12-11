import { locale, t } from './i18n';

/** Sufijos financieros internacionales (K, M, B = mil millones, T = billón) con coma decimal. */
function compactFmt(v: number): string {
  const a = Math.abs(v);
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [d, u] of units) {
    if (a >= d) {
      const x = v / d;
      const digits = Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2;
      return `${x.toLocaleString(locale(), { maximumFractionDigits: digits })} ${u}`;
    }
  }
  return v.toLocaleString(locale(), { maximumFractionDigits: a < 10 ? 2 : 0 });
}
const compact = { format: compactFmt };
const integer = { format: (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 0 }) };

export function usd(
  v: number | null | undefined,
  opts: { compact?: boolean } = { compact: true },
): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (opts.compact === false) {
    const digits = Math.abs(v) < 1 ? 4 : Math.abs(v) < 100 ? 2 : 0;
    return `$${v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  }
  const sign = v < 0 ? '-' : '';
  return `${sign}$${compact.format(Math.abs(v))}`;
}

export function num(
  v: number | null | undefined,
  opts: { compact?: boolean } = { compact: true },
): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return opts.compact === false ? integer.format(v) : compact.format(v);
}

export function pct(v: number | null | undefined, digits = 2, signed = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const s = dec(v, digits);
  return `${signed && v > 0 ? '+' : ''}${s}%`;
}

export function ms(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return v >= 1000 ? `${dec(v / 1000, 1)} s` : `${Math.round(v)} ms`;
}

export function ago(when: number | null | undefined, now = Date.now()): string {
  if (!when) return t('nunca');
  const s = Math.max(0, Math.round((now - when) / 1000));
  if (s < 5) return t('ahora');
  if (s < 60) return t('hace {n} s', { n: s });
  const m = Math.round(s / 60);
  if (m < 60) return t('hace {n} min', { n: m });
  const h = Math.round(m / 60);
  if (h < 48) return t('hace {n} h', { n: h });
  return t('hace {n} d', { n: Math.round(h / 24) });
}

export function shortDate(when: number): string {
  return new Date(when).toLocaleDateString(locale(), { day: '2-digit', month: 'short' });
}

export function clock(when: number): string {
  return new Date(when).toLocaleTimeString(locale(), {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function until(when: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((when - now) / 1000));
  if (s < 60) return t('en {n} s', { n: s });
  return t('en {n} min', { n: Math.round(s / 60) });
}

/** Número con los decimales indicados y el separador decimal del idioma. */
export function dec(v: number, digits: number): string {
  return v.toLocaleString(locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
}

export function longDate(when: number): string {
  return new Date(when).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
