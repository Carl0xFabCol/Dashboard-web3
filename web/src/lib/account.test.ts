import { beforeEach, describe, expect, it } from 'vitest';
import { applySettings } from './account';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe('applySettings', () => {
  it('aplica la nube aunque tenga las mismas claves que lo local', () => {
    localStorage.setItem('pulso-theme', 'medianoche');
    expect(applySettings({ 'pulso-theme': 'neon' })).toBe(true);
    expect(localStorage.getItem('pulso-theme')).toBe('neon');
  });
  it('no cambia nada si coinciden', () => {
    localStorage.setItem('pulso-theme', 'neon');
    expect(applySettings({ 'pulso-theme': 'neon' })).toBe(false);
  });
  it('ignora claves desconocidas', () => {
    expect(applySettings({ otra: 'x' })).toBe(false);
    expect(localStorage.getItem('otra')).toBeNull();
  });
});
