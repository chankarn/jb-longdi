import { getProfile } from '@/server/queries';
import { ProfileForm } from '@/features/settings/ProfileForm';

export const metadata = { title: 'ตั้งค่า · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  return <ProfileForm initial={await getProfile()} />;
}
