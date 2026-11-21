'use client';
// settings screen (UXUI §4.6): US-03 — body proportions used by the avatar (US-15, chunk 2).
import * as React from 'react';
import { Ruler } from 'lucide-react';
import { Field } from '@/components/ui';
import { SectionCard } from '@/components/admin/kit';
import { NumberInput } from '@/components/NumberInput';
import { LoadingButton, type LoadingStatus } from '@/components/Loading';
import { toast } from '@/components/feedback';
import { MSG, profileSchema } from '@/lib/validation';
import { updateProfileAction } from '@/server/actions/settings';

export function ProfileForm({ initial }: { initial: { heightCm: number; weightKg: number } }) {
  const [h, setH] = React.useState<number | null>(initial.heightCm);
  const [w, setW] = React.useState<number | null>(initial.weightKg);
  const [status, setStatus] = React.useState<LoadingStatus>('idle');
  const check = profileSchema.safeParse({ heightCm: h, weightKg: w });
  const err = check.success ? {} : Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), i.message]));

  async function save() {
    if (!check.success) return;
    setStatus('loading');
    const r = await updateProfileAction(check.data);
    if (r.ok) { setStatus('success'); toast.success('บันทึกแล้ว'); setTimeout(() => setStatus('idle'), 1200); }
    else { setStatus('error'); toast.error(r.error.message); setTimeout(() => setStatus('idle'), 1200); }
  }

  return (
    <SectionCard title="สัดส่วนหุ่น" hint="หุ่นในหน้าแต่งตัวจะยืดตามส่วนสูงและน้ำหนักนี้" icon={<Ruler size={18} />}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ส่วนสูง" error={h == null ? MSG.height : err.heightCm} hint="140–210 ซม." as="div">
            <NumberInput aria-label="ส่วนสูง" value={h} onChange={setH} min={140} max={210} precision={0} suffix="ซม." />
          </Field>
          <Field label="น้ำหนัก" error={w == null ? MSG.weight : err.weightKg} hint="35–150 กก." as="div">
            <NumberInput aria-label="น้ำหนัก" value={w} onChange={setW} min={35} max={150} precision={0} suffix="กก." />
          </Field>
        </div>
        <LoadingButton type="submit" size="sm" status={status} disabled={!check.success} loadingText="กำลังบันทึก" successText="บันทึกแล้ว">บันทึก</LoadingButton>
      </form>
    </SectionCard>
  );
}
