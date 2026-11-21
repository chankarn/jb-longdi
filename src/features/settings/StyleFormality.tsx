'use client';
// settings-styles screen (UXUI §4.7): US-27 — owner override of each style's formality (1 casual … 5 formal).
import * as React from 'react';
import { Undo2 } from 'lucide-react';
import { Button, Chip } from '@/components/ui';
import { Accordion } from '@/components/Accordion';
import { SegmentedControl } from '@/components/SegmentedControl';
import { HelpTip } from '@/components/HelpTip';
import { toast } from '@/components/feedback';
import { setStyleFormalityAction } from '@/server/actions/outfits';
import type { Catalog } from '@/server/services/catalog';

const CAT = [['top', 'เสื้อ'], ['outer', 'ตัวนอก'], ['bottom', 'กางเกง'], ['shoes', 'รองเท้า']] as const;
const LEVELS = ['1', '2', '3', '4', '5'] as const;

export function StyleFormality({ styles }: { styles: Catalog['styles'] }) {
  const [vals, setVals] = React.useState(() => new Map(styles.map((s) => [s.id, s.formality])));
  async function change(id: number, v: number | null, def: number) {
    const prev = vals.get(id)!;
    setVals((m) => new Map(m).set(id, v ?? def));
    const r = await setStyleFormalityAction(id, v);
    if (!r.ok) { setVals((m) => new Map(m).set(id, prev)); toast.error(r.error.message); return; }
    toast.success(v == null ? 'คืนค่าเดิมแล้ว' : 'บันทึกแล้ว');
  }
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-sm text-ink-soft">ระดับความทางการของแต่ละทรง ใช้ในเช็กความเข้ากัน <HelpTip text="1 = ลำลองมาก · 5 = ทางการมาก" /></p>
      <Accordion type="multiple" defaultValue={["top"]}
        items={CAT.map(([key, label]) => ({
          id: key, title: label,
          content: (
            <ul className="divide-y divide-ink/[0.06]">
              {styles.filter((s) => s.categoryKey === key).map((s) => {
                const v = vals.get(s.id)!;
                const changed = v !== s.defaultFormality;
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0"><span className="block text-sm text-ink">{s.nameTh}</span><span className="block text-xs text-ink-mute">{s.groupTh}</span></span>
                    <span className="flex items-center gap-2">
                      {changed && <Chip tone="mute">แก้แล้ว</Chip>}
                      {changed && <Button size="sm" variant="ghost" className="size-9 p-0" aria-label={`คืนค่าเดิมของ ${s.nameTh}`} onClick={() => void change(s.id, null, s.defaultFormality)}><Undo2 size={14} /></Button>}
                      <SegmentedControl size="sm" label={`ความทางการของ ${s.nameTh}`} value={String(v) as (typeof LEVELS)[number]} onChange={(x) => void change(s.id, Number(x), s.defaultFormality)} options={LEVELS.map((l) => ({ value: l, label: l }))} />
                    </span>
                  </li>
                );
              })}
            </ul>
          ),
        }))}
      />
    </div>
  );
}
