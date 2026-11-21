'use client';
// Trial piece editor (US-18): any catalog style + fit + colors + pattern + material, not saved to the wardrobe.
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Shirt } from 'lucide-react';
import { Button, Field } from '@/components/ui';
import { Dialog } from '@/components/Overlay';
import { Select } from '@/components/Select';
import { SwatchPicker } from '@/features/wardrobe/ColorPicker';
import { needsFit, materialsFor } from '@/features/wardrobe/form-state';
import type { MaterialKey, PatternKey } from '@/lib/validation';
import type { Catalog } from '@/server/services/catalog';
import type { SlotPiece } from './store';

type Preview = Extract<SlotPiece, { kind: 'preview' }>;

export function TrialPicker({ catalog, styleId, initial, open, onClose, onWear }: {
  catalog: Catalog; styleId: number | null; initial?: Preview | null; open: boolean; onClose: () => void; onWear: (p: Preview) => void;
}) {
  const router = useRouter();
  const style = catalog.styles.find((s) => s.id === styleId);
  const firstColor = catalog.colors[0]?.id ?? 1;
  const [p, setP] = React.useState<Preview | null>(null);
  React.useEffect(() => {
    if (!open || !style) return;
    setP(initial && initial.styleId === style.id ? initial : {
      kind: 'preview', styleId: style.id, fitId: needsFit(style) ? catalog.fits.find((f) => f.key === 'straight')?.id ?? catalog.fits[0].id : null,
      colorId: firstColor, secondaryColorId: null, pattern: 'plain', material: 'fabric',
    });
  }, [open, style, initial, catalog.fits, firstColor]);
  if (!style || !p) return null;
  const mats = materialsFor(catalog, style.categoryKey);

  function addToWardrobe() {
    const q = new URLSearchParams({ style: String(p!.styleId), color: String(p!.colorId), pattern: p!.pattern, material: p!.material });
    if (p!.fitId) q.set('fit', String(p!.fitId));
    if (p!.secondaryColorId) q.set('secondary', String(p!.secondaryColorId));
    router.push(`/wardrobe/new?${q}`);
  }

  return (
    <Dialog open={open} onClose={onClose} title={`ลอง ${style.nameTh}`} description="ชิ้นทดลองไม่ถูกบันทึกลงตู้" icon={<Shirt size={18} />}
      footer={<>
        <Button variant="ghost" onClick={addToWardrobe}><Plus size={14} /> เพิ่มลงตู้</Button>
        <Button onClick={() => { onWear(p); onClose(); }}>ใส่</Button>
      </>}>
      <div className="space-y-4">
        {needsFit(style) && (
          <Field label="ทรงขา" as="div">
            <Select value={p.fitId ?? ''} onChange={(e) => setP({ ...p, fitId: Number(e.target.value) })}>
              {catalog.fits.map((f) => <option key={f.id} value={f.id}>{f.nameTh}</option>)}
            </Select>
          </Field>
        )}
        <Field label="สีหลัก" as="div">
          <SwatchPicker label="สีหลัก" colors={catalog.colors} value={p.colorId} onChange={(id) => id && setP({ ...p, colorId: id, secondaryColorId: p.secondaryColorId === id ? null : p.secondaryColorId })} />
        </Field>
        <Field label="สีรอง" as="div">
          <SwatchPicker label="สีรอง" allowNone colors={catalog.colors} value={p.secondaryColorId ?? null} disabledId={p.colorId} onChange={(id) => setP({ ...p, secondaryColorId: id })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ลาย" as="div">
            <Select value={p.pattern} onChange={(e) => setP({ ...p, pattern: e.target.value as PatternKey })}>
              {catalog.patterns.map((x) => <option key={x.key} value={x.key}>{x.nameTh}</option>)}
            </Select>
          </Field>
          <Field label="วัสดุ" as="div">
            <Select value={p.material} onChange={(e) => setP({ ...p, material: e.target.value as MaterialKey })}>
              {mats.map((m) => <option key={m.key} value={m.key}>{m.nameTh}</option>)}
            </Select>
          </Field>
        </div>
      </div>
    </Dialog>
  );
}
