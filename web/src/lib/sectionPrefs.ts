import { SECTIONS } from './sections';
import { createStored } from './store';

/** Orden y secciones ocultas que elige cada usuario (se sincroniza con su cuenta). */
export interface SectionPrefs {
  order: string[];
  hidden: string[];
}
const isPrefs = (v: unknown): v is SectionPrefs =>
  !!v && Array.isArray((v as SectionPrefs).order) && Array.isArray((v as SectionPrefs).hidden);

export const sectionPrefs = createStored<SectionPrefs>(
  'chainboard-secciones',
  { order: [], hidden: [] },
  isPrefs,
);

/** Todas las secciones en el orden elegido (las nuevas van al final). */
export function orderedSections(p: SectionPrefs) {
  const rank = (id: string) => {
    const i = p.order.indexOf(id);
    return i === -1 ? 1000 + SECTIONS.findIndex((s) => s.id === id) : i;
  };
  return [...SECTIONS].sort((a, b) => rank(a.id) - rank(b.id));
}

/** Secciones visibles y ordenadas para pintar en cualquier diseño. */
export function useSections() {
  const p = sectionPrefs.use();
  return orderedSections(p).filter((s) => !p.hidden.includes(s.id));
}
