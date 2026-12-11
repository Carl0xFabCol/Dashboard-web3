import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { t } from './i18n';
import type { DatasetState, ErrorEvent, Health } from './types';

export class BackendError extends Error {}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new BackendError(
      t('No se puede contactar con el servidor. ¿Está arrancado (npm run dev)?'),
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new BackendError(body.error ?? t('El servidor respondió {n}', { n: res.status }));
  }
  return res.json() as Promise<T>;
}

export const refreshDataset = (id: string) =>
  getJson<DatasetState>(`/api/datasets/${id}/refresh`, { method: 'POST' });

export function useDataset<T>(id: string) {
  return useQuery({
    queryKey: ['dataset', id],
    queryFn: () => getJson<DatasetState<T>>(`/api/datasets/${id}`),
    refetchInterval: (q) => (q.state.data?.status === 'loading' ? 3000 : 60_000),
    retry: 1,
  });
}

export type StreamState = 'connecting' | 'open' | 'closed';

/**
 * Conexión SSE con el servidor: estado de APIs en tiempo real, aviso de datos
 * nuevos (invalida la caché de react-query) y errores para los avisos emergentes.
 */
export function useLiveHealth(onApiError?: (e: ErrorEvent) => void) {
  const qc = useQueryClient();
  const [health, setHealth] = useState<Health | null>(null);
  const [state, setState] = useState<StreamState>('connecting');
  const [lastMessageAt, setLastMessageAt] = useState<number | null>(null);
  const cb = useRef(onApiError);
  cb.current = onApiError;

  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    let closed = false;

    const connect = () => {
      setState('connecting');
      es = new EventSource('/api/stream');
      es.onopen = () => {
        attempts = 0;
        setState('open');
      };
      es.addEventListener('health', (ev) => {
        setHealth(JSON.parse((ev as MessageEvent).data));
        setLastMessageAt(Date.now());
      });
      es.addEventListener('dataset', (ev) => {
        const { id } = JSON.parse((ev as MessageEvent).data);
        void qc.invalidateQueries({ queryKey: ['dataset', id] });
      });
      es.addEventListener('api-error', (ev) => cb.current?.(JSON.parse((ev as MessageEvent).data)));
      es.onerror = () => {
        es?.close();
        if (closed) return;
        setState('closed');
        attempts++;
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempts));
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      es?.close();
    };
  }, [qc]);

  return { health, state, lastMessageAt };
}

/** Re-renderiza cada `ms` para que los "hace X s" se mantengan al día. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
