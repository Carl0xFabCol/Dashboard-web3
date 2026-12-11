import { createContext, useContext } from 'react';
import type { StreamState } from './api';
import type { LayoutId } from './layout';
import type { ThemeId } from './theme';
import type { Health } from './types';
import type { Lang } from './i18n';
import type { AccountState } from './account';

export interface AppState {
  health: Health | null;
  stream: StreamState;
  now: number;
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
  layout: LayoutId;
  setLayout: (l: LayoutId) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  account: AccountState;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(AppContext);
  if (!v) throw new Error('useApp fuera de AppContext');
  return v;
}
