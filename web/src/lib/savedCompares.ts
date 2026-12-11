import { createStored } from './store';

/** Comparaciones con nombre que guarda el usuario en "Comparar". */
export interface SavedCompare {
  name: string;
  ids: string[];
  range: number;
  mode: 'paneles' | 'base100';
}
export const MAX_SAVED = 12;

export const savedCompares = createStored<SavedCompare[]>(
  'chainboard-comparaciones',
  [],
  (v): v is SavedCompare[] =>
    Array.isArray(v) && v.every((x) => typeof x?.name === 'string' && Array.isArray(x?.ids)),
);
