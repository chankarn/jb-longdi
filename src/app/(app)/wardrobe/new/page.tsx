import { getCatalog, listTags } from '@/server/queries';
import { ItemForm } from '@/features/wardrobe/ItemForm';
import type { FormState } from '@/features/wardrobe/form-state';
import { MATERIAL_KEYS, PATTERN_KEYS, type MaterialKey, type PatternKey } from '@/lib/validation';

export const metadata = { title: 'เพิ่มชิ้นงาน · ลองดิ' };
export const dynamic = 'force-dynamic';

const num = (v?: string) => (v && Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

/** `?style=&fit=&color=&secondary=&pattern=&material=` prefill comes from "เพิ่มลงตู้" in trial mode (US-18 AC4). */
export default async function NewItemPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [catalog, tags] = await Promise.all([getCatalog(), listTags()]);
  const style = catalog.styles.find((s) => s.id === num(sp.style));
  const prefill: Partial<FormState> | undefined = style ? {
    category: style.categoryKey as FormState['category'], styleId: style.id, fitId: num(sp.fit), colorId: num(sp.color), secondaryColorId: num(sp.secondary),
    pattern: (PATTERN_KEYS as readonly string[]).includes(sp.pattern ?? '') ? (sp.pattern as PatternKey) : 'plain',
    material: (MATERIAL_KEYS as readonly string[]).includes(sp.material ?? '') ? (sp.material as MaterialKey) : 'fabric',
  } : undefined;
  return <ItemForm catalog={catalog} tagSuggestions={tags} prefill={prefill} />;
}
