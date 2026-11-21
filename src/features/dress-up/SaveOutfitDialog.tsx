'use client';
// Save the current outfit (US-19): name (required ≤ 60), tags, note; overwrite or save as new when editing.
import * as React from 'react';
import { Save } from 'lucide-react';
import { Button, Field, Input, Textarea } from '@/components/ui';
import { Dialog } from '@/components/Overlay';
import { TagInput } from '@/components/TagInput';
import { LoadingButton, type LoadingStatus } from '@/components/Loading';
import { toast } from '@/components/feedback';
import { OUTFIT_MSG } from '@/lib/validation';
import { saveOutfitAction } from '@/server/actions/outfits';
import type { Slot } from '@/features/match/types';
import type { SlotPiece } from './store';

export function SaveOutfitDialog({ open, onClose, slots, outfitId, outfitName, onSaved }: {
  open: boolean; onClose: () => void; slots: Partial<Record<Slot, SlotPiece>>; outfitId: number | null; outfitName: string | null;
  onSaved: (id: number, name: string) => void;
}) {
  const [name, setName] = React.useState('');
  const [tags, setTags] = React.useState<string[]>([]);
  const [note, setNote] = React.useState('');
  const [error, setError] = React.useState<string>();
  const [status, setStatus] = React.useState<LoadingStatus>('idle');
  React.useEffect(() => { if (open) { setName(outfitName ?? ''); setError(undefined); setStatus('idle'); } }, [open, outfitName]);

  async function save(asNew: boolean) {
    const n = name.trim();
    if (!n) { setError(OUTFIT_MSG.name); return; }
    if (n.length > 60) { setError(OUTFIT_MSG.nameLen); return; }
    setStatus('loading');
    const r = await saveOutfitAction({ id: outfitId, asNew, name: n, note, tags, slots });
    if (!r.ok) { setStatus('error'); setError(r.error.message); setTimeout(() => setStatus('idle'), 1200); return; }
    setStatus('success');
    toast.success('บันทึกลุคแล้ว', { description: n });
    onSaved(r.data.id, n);
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title={outfitId ? 'บันทึกลุค' : 'บันทึกเป็นลุคใหม่'} icon={<Save size={18} />}
      footer={<>
        <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
        {outfitId && <Button variant="outline" onClick={() => void save(true)}>บันทึกเป็นลุคใหม่</Button>}
        <LoadingButton status={status} loadingText="กำลังบันทึก" onClick={() => void save(false)}>บันทึก</LoadingButton>
      </>}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void save(false); }} className="space-y-4">
        <Field label="ชื่อลุค *" error={error} hint={`${name.length}/60`}>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError(undefined); }} placeholder="เช่น ไปทำงานวันจันทร์" maxLength={70} autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void save(false); } }} />
        </Field>
        <Field label="แท็ก" as="div">
          <TagInput aria-label="แท็กของลุค" variant="colorful" value={tags} onChange={setTags} max={10} maxLength={20} placeholder="เช่น ใส่ทำงาน" />
        </Field>
        <Field label="โน้ต" hint="ไม่บังคับ">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Field>
      </form>
    </Dialog>
  );
}
