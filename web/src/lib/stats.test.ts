import { describe, expect, it } from 'vitest';
import { changes, pearson } from './stats';

describe('stats', () => {
  it('calcula cambios relativos y absolutos', () => {
    expect(changes([100, 110, null, 121], true)).toEqual([null, expect.closeTo(0.1), null, null]);
    expect(changes([1, -1, 2], false)).toEqual([null, -2, 3]);
  });
  it('correlación perfecta, inversa y sin datos suficientes', () => {
    const a = Array.from({ length: 12 }, (_, i) => i);
    expect(
      pearson(
        a,
        a.map((x) => 2 * x + 1),
      ),
    ).toBeCloseTo(1);
    expect(
      pearson(
        a,
        a.map((x) => -x),
      ),
    ).toBeCloseTo(-1);
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });
});
