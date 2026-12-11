import { kindLabel } from '../lib/kinds';
import { t } from '../lib/i18n';
import { useCallback, useState } from 'react';
import { CircleAlert, X } from 'lucide-react';
import type { ErrorEvent } from '../lib/types';

export function useToasts() {
  const [toasts, setToasts] = useState<ErrorEvent[]>([]);
  const push = useCallback((e: ErrorEvent) => {
    setToasts((t) => {
      // Agrupa: un aviso por proveedor a la vez.
      if (t.some((x) => x.provider === e.provider)) return t;
      return [...t, e].slice(-4);
    });
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), 8000);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  return { toasts, push, dismiss };
}

export function Toasts({
  toasts,
  dismiss,
}: {
  toasts: ErrorEvent[];
  dismiss: (id: number) => void;
}) {
  return (
    <div
      className="toasts pointer-events-none fixed bottom-4 right-4 z-50 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="glass pointer-events-auto flex gap-2.5 border-critical/40 p-3 text-[12px] shadow-lg"
        >
          <CircleAlert size={16} className="mt-0.5 shrink-0 text-critical" />
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {toast.provider}: {kindLabel(toast.kind)}
            </div>
            <div className="mt-0.5 line-clamp-2 break-words text-ink-2">{toast.message}</div>
          </div>
          <button
            onClick={() => dismiss(toast.id)}
            aria-label={t('Cerrar aviso')}
            className="text-ink-3 hover:text-ink"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
