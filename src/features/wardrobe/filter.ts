// Wardrobe filters live in the URL (US-08 AC2). Pure helpers so they can be unit-tested.
export type Slot = 'top' | 'outer' | 'bottom' | 'shoes';
export const SLOTS: Slot[] = ['top', 'outer', 'bottom', 'shoes'];

export interface ItemFilter { cat: Slot[]; style: number[]; color: number[]; tag: string[]; q: string }
export const EMPTY_FILTER: ItemFilter = { cat: [], style: [], color: [], tag: [], q: '' };

type Params = { get(k: string): string | null };

const ints = (v: string | null) => (v ?? '').split(',').map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0);
const strs = (v: string | null) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);

/** Parse `?cat=top,outer&style=3&color=2,5&tag=work&q=ขาว`. Unknown values are dropped. */
export function parseItemFilter(p: Params): ItemFilter {
  return {
    cat: strs(p.get('cat')).filter((c): c is Slot => (SLOTS as string[]).includes(c)),
    style: ints(p.get('style')),
    color: ints(p.get('color')),
    tag: strs(p.get('tag')),
    q: (p.get('q') ?? '').trim().slice(0, 60),
  };
}

/** Inverse of parseItemFilter; empty fields are omitted so URLs stay short. */
export function filterToQuery(f: ItemFilter): string {
  const q = new URLSearchParams();
  if (f.cat.length) q.set('cat', f.cat.join(','));
  if (f.style.length) q.set('style', f.style.join(','));
  if (f.color.length) q.set('color', f.color.join(','));
  if (f.tag.length) q.set('tag', f.tag.join(','));
  if (f.q) q.set('q', f.q);
  return q.toString();
}

export const isFiltered = (f: ItemFilter) => !!(f.cat.length || f.style.length || f.color.length || f.tag.length || f.q);

/** Server-side "record" view used by the DB matcher and by tests (AND across fields, OR within one field). */
export interface Matchable { cat: string; styleId: number; colorIds: number[]; tags: string[]; text: string[] }
export function matchesFilter(m: Matchable, f: ItemFilter): boolean {
  if (f.cat.length && !f.cat.includes(m.cat as Slot)) return false;
  if (f.style.length && !f.style.includes(m.styleId)) return false;
  if (f.color.length && !m.colorIds.some((c) => f.color.includes(c))) return false;
  if (f.tag.length) {
    const lower = m.tags.map((t) => t.toLowerCase());
    if (!f.tag.some((t) => lower.includes(t.toLowerCase()))) return false;
  }
  if (f.q) {
    const q = f.q.toLowerCase();
    if (!m.text.some((t) => t.toLowerCase().includes(q))) return false;
  }
  return true;
}
