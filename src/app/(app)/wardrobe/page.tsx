import { Suspense } from 'react';
import { getCatalog, listAllItems, listItems, listTags } from '@/server/queries';
import { parseItemFilter } from '@/features/wardrobe/filter';
import { WardrobeScreen } from '@/features/wardrobe/WardrobeScreen';

export const metadata = { title: 'ตู้เสื้อผ้า · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function WardrobePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filter = parseItemFilter({ get: (k) => sp[k] ?? null });
  const [items, all, catalog, tags] = await Promise.all([listItems(filter), listAllItems(), getCatalog(), listTags()]);
  return (
    <Suspense>
      <WardrobeScreen items={items} total={all.length} catalog={catalog} tags={tags} />
    </Suspense>
  );
}
