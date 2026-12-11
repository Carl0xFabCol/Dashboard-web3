import { describe, expect, it } from 'vitest';
import { ago, pct, usd } from './format';

describe('format', () => {
  it('formatea USD compacto y nulos', () => {
    expect(usd(null)).toBe('—');
    expect(usd(1_500_000)).toBe('$1,5 M');
    expect(usd(13_740_000_000)).toBe('$13,7 B');
    expect(usd(-2000)).toBe('-$2 K');
  });
  it('porcentajes con signo', () => {
    expect(pct(1.234)).toBe('+1,23%');
    expect(pct(-0.5, 1)).toBe('-0,5%');
  });
  it('tiempo relativo', () => {
    expect(ago(1000, 31_000)).toBe('hace 30 s');
    expect(ago(null)).toBe('nunca');
  });
});
