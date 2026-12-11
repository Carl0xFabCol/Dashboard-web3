import { t } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { THEMES, type ThemeId } from '../lib/theme';

export function ThemePicker({
  theme,
  onChange,
}: {
  theme: ThemeId;
  onChange: (t: ThemeId) => void;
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
  const current = THEMES.find((t) => t.id === theme)!;
  return (
    <div className="picker relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="picker-btn flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] text-ink-2 transition hover:text-ink"
        style={{ background: 'color-mix(in srgb, var(--color-ink) 5%, transparent)' }}
      >
        <Palette size={14} className="text-accent" />
        <span className="hidden sm:inline">{current.name}</span>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={t('Tema de color')}
          className="picker-pop glass dropdown-in absolute right-0 top-11 z-50 w-52 p-1.5 shadow-2xl"
        >
          {THEMES.map((th) => (
            <li key={th.id}>
              <button
                role="option"
                aria-selected={th.id === theme}
                onClick={() => {
                  onChange(th.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-ink/5"
              >
                <span className="flex overflow-hidden rounded-md ring-1 ring-ink/10">
                  {th.swatch.map((c) => (
                    <span key={c} className="h-5 w-3" style={{ background: c }} />
                  ))}
                </span>
                <span className="flex-1">{th.name}</span>
                {th.id === theme && <Check size={14} className="text-accent" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
