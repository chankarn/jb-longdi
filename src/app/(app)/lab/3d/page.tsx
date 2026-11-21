import { getCatalog, getProfile } from '@/server/queries';
import { Lab3DScreen } from '@/features/avatar3d/Lab3DScreen';

export const metadata = { title: 'ทดลองหุ่น 3D · ลองดิ' };
export const dynamic = 'force-dynamic';

// Phase 2 spike — not in the nav; open /lab/3d directly.
export default async function Lab3DPage() {
  const [profile, catalog] = await Promise.all([getProfile(), getCatalog()]);
  return <Lab3DScreen profile={profile} catalog={{ colors: catalog.colors, materials: catalog.materials }} />;
}
