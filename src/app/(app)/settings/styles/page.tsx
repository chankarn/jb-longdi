import { getCatalog } from '@/server/queries';
import { StyleFormality } from '@/features/settings/StyleFormality';

export const metadata = { title: 'ทรง · ตั้งค่า · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function StylesSettingsPage() {
  return <StyleFormality styles={(await getCatalog()).styles} />;
}
