'use client';
import { usePathname, useRouter } from 'next/navigation';
import { Tabs } from '@/components/Tabs';

const ITEMS = [
  { key: '/settings', label: 'โปรไฟล์' },
  { key: '/settings/styles', label: 'ทรง' },
  { key: '/settings/deleted', label: 'ชิ้นที่ลบ' },
] as const;

export function SettingsNav() {
  const path = usePathname() ?? '/settings';
  const router = useRouter();
  const value = (ITEMS.find((i) => i.key === path)?.key ?? '/settings') as (typeof ITEMS)[number]['key'];
  return <Tabs aria-label="หมวดตั้งค่า" value={value} onChange={(k) => router.push(k)} items={ITEMS.map((i) => ({ key: i.key, label: i.label }))} />;
}
