import { AdminPageHeader } from '@/components/admin/kit';
import { SettingsNav } from '@/features/settings/SettingsNav';

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="ตั้งค่า" />
      <SettingsNav />
      {children}
    </div>
  );
}
