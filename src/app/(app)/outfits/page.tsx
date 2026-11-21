import { getCatalog, getProfile, listAllItems, listOutfits } from '@/server/queries';
import { OutfitsScreen } from '@/features/outfits/OutfitsScreen';

export const metadata = { title: 'ลุค · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function OutfitsPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const tag = (await searchParams).tag?.trim() || null;
  const [all, catalog, items, profile] = await Promise.all([listOutfits(), getCatalog(), listAllItems(), getProfile()]);
  const outfits = tag ? all.filter((o) => o.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) : all;
  const tags = [...new Set(all.flatMap((o) => o.tags))].sort();
  return <OutfitsScreen outfits={outfits} total={all.length} tags={tags} tag={tag} catalog={catalog} items={items} profile={profile} />;
}
