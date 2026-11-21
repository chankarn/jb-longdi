import { getCatalog, listTags } from '@/server/queries';
import { ItemForm } from '@/features/wardrobe/ItemForm';

export const metadata = { title: 'เพิ่มชิ้นงาน · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function NewItemPage() {
  const [catalog, tags] = await Promise.all([getCatalog(), listTags()]);
  return <ItemForm catalog={catalog} tagSuggestions={tags} />;
}
