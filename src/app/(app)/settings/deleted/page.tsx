import { listDeletedItems } from '@/server/queries';
import { DeletedList } from '@/features/settings/DeletedList';

export const metadata = { title: 'ชิ้นที่ลบ · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function DeletedPage() {
  return <DeletedList rows={await listDeletedItems()} />;
}
