import Link from 'next/link';
import { Button } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { getCatalog, getItem, listTags } from '@/server/queries';
import { ItemForm } from '@/features/wardrobe/ItemForm';

export const metadata = { title: 'แก้ไขชิ้นงาน · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const item = Number.isInteger(id) && id > 0 ? await getItem(id) : null;
  if (!item || item.deletedAt) {
    return <EmptyState card title="ไม่พบชิ้นงานนี้" description="อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง" action={<Link href="/wardrobe"><Button size="sm">กลับตู้เสื้อผ้า</Button></Link>} />;
  }
  const [catalog, tags] = await Promise.all([getCatalog(), listTags()]);
  return <ItemForm catalog={catalog} item={item} tagSuggestions={tags} />;
}
