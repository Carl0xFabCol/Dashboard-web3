import { t } from './i18n';
import type { DatasetStatus, ProviderStatus } from './types';

export const PROVIDER_STATUS: Record<
  ProviderStatus,
  { label: string; color: string; icon: string }
> = {
  up: {
    get label() {
      return t('Operativa');
    },
    color: 'var(--color-good)',
    icon: '●',
  },
  degraded: {
    get label() {
      return t('Degradada');
    },
    color: 'var(--color-warn)',
    icon: '▲',
  },
  down: {
    get label() {
      return t('Caída');
    },
    color: 'var(--color-critical)',
    icon: '✕',
  },
  idle: {
    get label() {
      return t('Sin datos aún');
    },
    color: 'var(--color-ink-3)',
    icon: '○',
  },
  unconfigured: {
    get label() {
      return t('Falta clave');
    },
    color: 'var(--color-serious)',
    icon: '⚿',
  },
};

export const DATASET_STATUS: Record<DatasetStatus, { label: string; color: string }> = {
  loading: {
    get label() {
      return t('Cargando');
    },
    color: 'var(--color-ink-3)',
  },
  ok: {
    get label() {
      return t('Al día');
    },
    color: 'var(--color-good)',
  },
  partial: {
    get label() {
      return t('Parcial');
    },
    color: 'var(--color-warn)',
  },
  error: {
    get label() {
      return t('Error');
    },
    color: 'var(--color-critical)',
  },
};

export const SERIES = [
  '#338ced',
  '#e76624',
  '#00a888',
  '#d28e05',
  '#e24d8b',
  '#0aac23',
  '#9887ef',
  '#eb6263',
];

/** Color fijo por entidad (nunca por posición), para que un filtro no repinte las series. */
const ENTITY_COLOR: Record<string, string> = {
  Binance: SERIES[3],
  Bybit: SERIES[1],
  OKX: SERIES[0],
  Hyperliquid: SERIES[2],
  dYdX: SERIES[6],
  Aster: SERIES[4],
  Lighter: SERIES[5],
  Variational: SERIES[7],
  HyperEVM: SERIES[2],
  Elysium: SERIES[6],
  btc: SERIES[1],
  eth: SERIES[0],
};
export const colorFor = (key: string, fallbackIndex = 0) =>
  ENTITY_COLOR[key] ?? SERIES[fallbackIndex % SERIES.length];

/** Color fijo por tipo de exchange: centralizado (CEX) o descentralizado (DEX). */
export const KIND_COLOR = { cex: SERIES[0], dex: SERIES[2] } as const;
