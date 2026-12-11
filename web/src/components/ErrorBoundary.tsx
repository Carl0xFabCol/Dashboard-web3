import { t } from '../lib/i18n';
import { Component, type ReactNode } from 'react';
import { Bug } from 'lucide-react';

/** Evita que un fallo al pintar un widget tumbe el dashboard entero. */
export class ErrorBoundary extends Component<
  { children: ReactNode; label?: string },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(`[widget ${this.props.label ?? ''}]`, error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-ink-2">
        <Bug size={20} className="text-critical" />
        <div>{t('Este widget falló al dibujarse.')}</div>
        <code className="num max-w-full break-words text-[11px] text-ink-3">
          {this.state.error.message}
        </code>
        <button
          onClick={() => this.setState({ error: null })}
          className="mt-1 rounded-md border border-line px-3 py-1 text-xs hover:bg-ink/5"
        >
          {t('Reintentar')}
        </button>
      </div>
    );
  }
}
