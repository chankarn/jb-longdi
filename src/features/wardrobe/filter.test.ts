import { describe, expect, it } from 'vitest';
import { filterToQuery, isFiltered, matchesFilter, parseItemFilter } from './filter';

const P = (s: string) => new URLSearchParams(s);
const shirt = { cat: 'top', styleId: 8, colorIds: [2, 4], tags: ['Work'], text: ['เชิ้ตขาวตัวโปรด', 'เชิ้ต Oxford/button-down', ''] };

describe('wardrobe filter', () => {
  it('US-08 AC2: filters round-trip through the URL query', () => {
    const f = parseItemFilter(P('cat=top,outer&style=3&color=2,5&tag=work&q=ขาว'));
    expect(f).toEqual({ cat: ['top', 'outer'], style: [3], color: [2, 5], tag: ['work'], q: 'ขาว' });
    expect(parseItemFilter(P(filterToQuery(f)))).toEqual(f);
    expect(parseItemFilter(P('cat=hat&style=x,-1'))).toEqual({ cat: [], style: [], color: [], tag: [], q: '' });
  });
  it('US-08 AC1: AND across fields, OR within a field', () => {
    expect(matchesFilter(shirt, parseItemFilter(P('cat=top,shoes&color=4')))).toBe(true);
    expect(matchesFilter(shirt, parseItemFilter(P('cat=top&color=9')))).toBe(false);
    expect(matchesFilter(shirt, parseItemFilter(P('tag=WORK')))).toBe(true);
  });
  it('US-08 AC3: search matches name, style name and note, case-insensitively', () => {
    expect(matchesFilter(shirt, parseItemFilter(P('q=oxford')))).toBe(true);
    expect(matchesFilter(shirt, parseItemFilter(P('q=ตัวโปรด')))).toBe(true);
    expect(matchesFilter(shirt, parseItemFilter(P('q=ยีนส์')))).toBe(false);
  });
  it('US-08 AC4: color filter matches primary or secondary', () => {
    expect(matchesFilter(shirt, parseItemFilter(P('color=2')))).toBe(true);
    expect(matchesFilter(shirt, parseItemFilter(P('color=4')))).toBe(true);
  });
  it('US-08 AC5: isFiltered drives the "ล้างตัวกรอง" empty state', () => {
    expect(isFiltered(parseItemFilter(P('')))).toBe(false);
    expect(isFiltered(parseItemFilter(P('q=a')))).toBe(true);
  });
});
