import { normalizeRows } from '../row-normalizer';

describe('normalizeRows', () => {
  it('returns a bare array as-is', () => {
    expect(normalizeRows([{ id: 1 }, { id: 2 }])).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('unwraps the first array-valued property of a wrapped object', () => {
    expect(normalizeRows({ total: 2, products: [{ id: 1 }, { id: 2 }] }))
      .toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('wraps a plain object with no array property as a single row', () => {
    expect(normalizeRows({ id: 1, name: 'Alice' })).toEqual([{ id: 1, name: 'Alice' }]);
  });

  it('returns an empty array for null, undefined, or primitives', () => {
    expect(normalizeRows(null)).toEqual([]);
    expect(normalizeRows(undefined)).toEqual([]);
    expect(normalizeRows('hello')).toEqual([]);
    expect(normalizeRows(42)).toEqual([]);
  });
});
