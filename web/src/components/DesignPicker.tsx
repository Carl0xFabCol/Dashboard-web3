import { t } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Check, LayoutTemplate } from 'lucide-react';
import { LAYOUTS, type LayoutId } from '../lib/layout';

/** Selector de tipo de diseño: se despliega igual que el selector de tema. */
export function DesignPicker({
  layout,
  onChange,
}: {
  layout: LayoutId;
  onChange: (l: LayoutId) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  const current = LAYOUTS.find((l) => l.id === layout)!;
  return (
    <div className="picker relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('Tipo de diseño: {x}', { x: current.name })}
        className="picker-btn flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] text-ink-2 transition hover:text-ink"
      >
        <LayoutTemplate size={14} className="text-accent" />
        <span className="hidden sm:inline">{current.name}</span>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={t('Tipo de diseño')}
          className="picker-pop glass dropdown-in absolute right-0 top-11 z-50 w-72 p-1.5 shadow-2xl"
        >
          {LAYOUTS.map((l) => (
            <li key={l.id}>
              <button
                role="option"
                aria-selected={l.id === layout}
                onClick={() => {
                  onChange(l.id);
                  setOpen(false);
                }}
                className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-ink/5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold text-ink">{l.name}</span>
                    <span className="text-[11px] text-ink-3">{l.skill}</span>
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-ink-2">
                    {l.description}
                  </span>
                </span>
                {l.id === layout && <Check size={14} className="mt-1 shrink-0 text-accent" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
