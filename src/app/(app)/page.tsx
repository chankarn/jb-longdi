import { getCatalog, getOutfit, getProfile, listAllItems } from '@/server/queries';
import { DressUpScreen } from '@/features/dress-up/DressUpScreen';

export const metadata = { title: 'แต่งตัว · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function DressUpPage({ searchParams }: { searchParams: Promise<{ outfit?: string }> }) {
  const sp = await searchParams;
  const oid = Number(sp.outfit);
  const [catalog, items, profile, loadOutfit] = await Promise.all([
    getCatalog(), listAllItems(), getProfile(), Number.isInteger(oid) && oid > 0 ? getOutfit(oid) : Promise.resolve(null),
  ]);
  return <DressUpScreen catalog={catalog} items={items} profile={profile} loadOutfit={loadOutfit} />;
}
