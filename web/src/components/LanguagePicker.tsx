import { Languages } from 'lucide-react';
import { LANGS, t, type Lang } from '../lib/i18n';

/** Cambio de idioma (ES / EN): dos botones dentro de un mismo control. */
export function LanguagePicker({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div
      role="group"
      aria-label={t('Idioma')}
      className="picker-btn lang-switch flex items-center gap-1 rounded-xl py-1 pl-2.5 pr-1 text-[12px] text-ink-2"
    >
      <Languages size={14} className="text-accent" aria-hidden />
      {LANGS.map((l) => (
        <button
          key={l.id}
          lang={l.id}
          aria-pressed={lang === l.id}
          title={l.label}
          onClick={() => onChange(l.id)}
          className="lang-opt num rounded-md px-1.5 py-0.5 font-semibold transition hover:text-ink"
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
