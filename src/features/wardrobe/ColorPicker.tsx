'use client';
// SwatchPicker + ColorCreateDialog (new, UXUI §3; logged as [design][DEVIATION]). US-06.
import * as React from 'react';
import { Check, Pipette, X } from 'lucide-react';
import { Button, Field, Input } from '@/components/ui';
import { Dialog } from '@/components/Overlay';
import { Switch } from '@/components/Choice';
import { LoadingButton, type LoadingStatus } from '@/components/Loading';
import { toast } from '@/components/feedback';
import { cn } from '@/lib/utils';
import { createColorAction } from '@/server/actions/settings';
import type { CatalogColor } from '@/server/services/catalog';

export function SwatchPicker({
  colors, value, onChange, disabledId, allowNone, label,
}: {
  colors: CatalogColor[]; value: number | null; onChange: (id: number | null) => void;
  /** a color that may not be chosen (the primary, when picking the secondary — US-04 AC6) */
  disabledId?: number | null; allowNone?: boolean; label: string;
}) {
  const opts = [...(allowNone ? [null] : []), ...colors.map((c) => c.id)];
  const move = (dir: number) => {
    const i = Math.max(0, opts.indexOf(value));
    let j = i;
    do { j = (j + dir + opts.length) % opts.length; } while (opts[j] != null && opts[j] === disabledId && j !== i);
    onChange(opts[j]);
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      }}>
      {opts.map((id) => {
        const c = id == null ? null : colors.find((x) => x.id === id)!;
        const selected = value === id;
        const disabled = id != null && id === disabledId;
        return (
          <button
            key={id ?? 'none'} type="button" role="radio" aria-checked={selected} aria-label={c ? `${c.nameTh}${c.isNeutral ? ' (สีกลาง)' : ''}` : 'ไม่มี'}
            title={c ? c.nameTh : 'ไม่มี'} disabled={disabled} tabIndex={selected || (value == null && id === opts[0]) ? 0 : -1}
            onClick={() => onChange(id)}
            className={cn(
              'relative grid size-11 place-items-center rounded-full p-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              selected ? 'ring-2 ring-brand-600' : 'hover:bg-ink/[0.06]', disabled && 'cursor-not-allowed opacity-30',
            )}
          >
            {c ? (
              <span className="block size-8 rounded-full border border-ink/10" style={{ backgroundColor: c.hex }} />
            ) : (
              <span className="grid size-8 place-items-center rounded-full border border-dashed border-ink/30 text-ink-mute"><X size={14} /></span>
            )}
            {selected && <Check aria-hidden size={14} strokeWidth={3} className="absolute right-0 top-0 rounded-full bg-brand-600 p-0.5 text-white" />}
          </button>
        );
      })}
    </div>
  );
}

/** "สีใหม่" dialog: native color input + Thai/English name + neutral switch. Duplicate hex → offer the existing color (US-06 AC2). */
export function ColorCreateDialog({ open, onClose, onCreated, onUseExisting }: {
  open: boolean; onClose: () => void; onCreated: (c: CatalogColor) => void; onUseExisting: (id: number) => void;
}) {
  const [hex, setHex] = React.useState('#A8D5BA');
  const [nameTh, setNameTh] = React.useState('');
  const [nameEn, setNameEn] = React.useState('');
  const [neutral, setNeutral] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dupId, setDupId] = React.useState<number | null>(null);
  const [status, setStatus] = React.useState<LoadingStatus>('idle');

  React.useEffect(() => { if (open) { setNameTh(''); setNameEn(''); setNeutral(false); setErrors({}); setDupId(null); setStatus('idle'); } }, [open]);

  async function save() {
    if (!nameTh.trim()) { setErrors({ nameTh: 'ใส่ชื่อสี' }); return; }
    setStatus('loading');
    const r = await createColorAction({ nameTh, nameEn, hex, isNeutral: neutral });
    if (r.ok) {
      setStatus('success');
      toast.success('เพิ่มสีแล้ว', { description: nameTh });
      onCreated({ id: r.data.id, nameTh: nameTh.trim(), nameEn: nameEn.trim() || null, hex: hex.toUpperCase(), isNeutral: neutral, isCustom: true });
      onClose();
      return;
    }
    setStatus('idle');
    setErrors(r.error.fields ?? { hex: r.error.message });
    setDupId(r.error.code === 'CONFLICT' && r.error.fields?.existingId ? Number(r.error.fields.existingId) : null);
  }

  return (
    <Dialog open={open} onClose={onClose} title="สีใหม่" description="สีที่เพิ่มจะอยู่ในจานสีของคุณ"
      footer={<>
        <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
        <LoadingButton status={status} onClick={() => void save()} loadingText="กำลังบันทึก">บันทึกสี</LoadingButton>
      </>}>
      <div className="space-y-4">
        <Field label="สี" as="div" error={errors.hex}>
          <div className="flex items-center gap-3">
            <label className="relative block size-12 shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-ink/10" style={{ backgroundColor: hex }}>
              <span className="sr-only">เลือกสี</span>
              <input type="color" value={hex} onChange={(e) => { setHex(e.target.value.toUpperCase()); setDupId(null); setErrors({}); }} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
            <Input value={hex} onChange={(e) => setHex(e.target.value.toUpperCase())} aria-label="รหัสสี" className="font-mono uppercase" maxLength={7} />
            <Pipette aria-hidden size={18} className="shrink-0 text-ink-mute" />
          </div>
        </Field>
        {dupId != null && (
          <Button size="sm" variant="outline" onClick={() => { onUseExisting(dupId); onClose(); }}>ใช้สีนี้</Button>
        )}
        <Field label="ชื่อสี (ไทย) *" error={errors.nameTh}>
          <Input value={nameTh} onChange={(e) => { setNameTh(e.target.value); setErrors({}); }} placeholder="เช่น เขียวมิ้นต์" maxLength={40} />
        </Field>
        <Field label="ชื่อสี (อังกฤษ)" hint="ไม่บังคับ">
          <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Mint" maxLength={40} />
        </Field>
        <Switch label="สีกลาง" description="ดำ ขาว เทา กรม เบจ ครีม กากี และโทนใกล้เคียง (ใช้นับในเช็กความเข้ากัน)" checked={neutral} onChange={(e) => setNeutral(e.target.checked)} />
      </div>
    </Dialog>
  );
}
