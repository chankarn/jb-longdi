import Link from 'next/link';
import { Button } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { AdminPageHeader } from '@/components/admin/kit';

export const metadata = { title: 'แต่งตัว · ลองดิ' };

// dress-up screen arrives in chunk 2 (US-12 – US-27, US-34). Placeholder keeps `/` working.
export default function DressUpPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="แต่งตัว" description="หน้าแต่งตัวบนหุ่นจะมาในก้อนถัดไป" />
      <EmptyState card title="ยังไม่มีหุ่นให้แต่ง" description="ตอนนี้ลงของในตู้ไว้ก่อนได้เลย" action={<Link href="/wardrobe"><Button size="sm">ไปที่ตู้เสื้อผ้า</Button></Link>} />
    </div>
  );
}
