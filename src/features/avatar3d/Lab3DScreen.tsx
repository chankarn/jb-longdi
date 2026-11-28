'use client';
// Phase 2 spike screen (/lab/3d): try the 3D avatar with profile height/weight, one T-shirt and one pair of pants.
import * as React from 'react';
import dynamic from 'next/dynamic';
import { Card, Field, Select } from '@/components/ui';
import { Slider } from '@/components/Slider';
import { PillSwitch } from '@/components/PillSwitch';
import type { Catalog } from '@/server/services/catalog';
import type { Garment3D } from './Avatar3D';

const Avatar3D = dynamic(() => import('./Avatar3D'), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-ink-mute">กำลังโหลดหุ่น 3D…</div>,
});

type Slot = { on: boolean; colorId: number; material: string };
/** Spike: two leg fits exported by scripts/blender/spike_build.py. */
const PANTS_FITS = [
  { key: 'skinny', label: 'สกินนี่', model: '/3d/garments/pants-skinny.glb' },
  { key: 'straight', label: 'ขาตรง', model: '/3d/garments/pants-straight.glb' },
] as const;
/** Spike: two MakeHuman shoes exported by scripts/blender/build.py (sole colour from public/3d/manifest.json). */
const SHOES = [
  { key: 'shoe-canvas-low', label: 'ผ้าใบ', soleHex: '#F2F0EA', normal: false },
  { key: 'shoe-derby', label: 'หนังผูกเชือก', soleHex: '#2B2420', normal: true },
] as const;

export function Lab3DScreen({ profile, catalog }: { profile: { heightCm: number; weightKg: number }; catalog: Pick<Catalog, 'colors' | 'materials'> }) {
  const [h, setH] = React.useState(profile.heightCm);
  const [w, setW] = React.useState(profile.weightKg);
  const pick = (name: string) => catalog.colors.find((c) => c.nameEn?.toLowerCase() === name)?.id ?? catalog.colors[0].id;
  const [top, setTop] = React.useState<Slot>({ on: true, colorId: pick('white'), material: 'fabric' });
  const [bottom, setBottom] = React.useState<Slot>({ on: true, colorId: pick('navy'), material: 'denim' });
  const [fit, setFit] = React.useState<(typeof PANTS_FITS)[number]['key']>('straight');
  const [shoes, setShoes] = React.useState<Slot>({ on: true, colorId: pick('white'), material: 'canvas' });
  const [shoeKey, setShoeKey] = React.useState<(typeof SHOES)[number]['key']>('shoe-canvas-low');
  const shoe = SHOES.find((s) => s.key === shoeKey)!;
  const hex = (id: number) => catalog.colors.find((c) => c.id === id)?.hex ?? '#888888';
  const mats = (cat: string) => catalog.materials.filter((m) => m.categoryKeys.includes(cat));

  const garments: Garment3D[] = [
    ...(top.on ? [{ slot: 'top' as const, model: '/3d/garments/tee-crew.glb', hex: hex(top.colorId), material: top.material }] : []),
    ...(bottom.on ? [{ slot: 'bottom' as const, model: PANTS_FITS.find((f) => f.key === fit)!.model, hex: hex(bottom.colorId), material: bottom.material }] : []),
    ...(shoes.on ? [{
      slot: 'shoes' as const, model: `/3d/shoes/${shoe.key}.glb`, hex: hex(shoes.colorId), material: shoes.material,
      tone: `/3d/shoes/${shoe.key}/tone.webp`, normal: shoe.normal ? `/3d/shoes/${shoe.key}/normal.webp` : undefined, soleHex: shoe.soleHex,
    }] : []),
  ];

  const slotControls = (label: string, cat: string, s: Slot, set: (s: Slot) => void, extra?: React.ReactNode) => (
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <PillSwitch options={['ถอด', 'ใส่']} index={s.on ? 1 : 0} onChange={(i) => set({ ...s, on: i === 1 })} label={`ใส่${label}`} />
      </div>
      <Field label="สี">
        <Select value={String(s.colorId)} onChange={(e) => set({ ...s, colorId: Number(e.target.value) })}>
          {catalog.colors.map((c) => <option key={c.id} value={c.id}>{c.nameTh}</option>)}
        </Select>
      </Field>
      <Field label="วัสดุ">
        <Select value={s.material} onChange={(e) => set({ ...s, material: e.target.value })}>
          {mats(cat).map((m) => <option key={m.key} value={m.key}>{m.nameTh}</option>)}
        </Select>
      </Field>
      {extra}
    </Card>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink">ทดลองหุ่น 3D</h1>
        <p className="text-sm text-ink-soft">หน้าทดลองของ Phase 2 · ลากเพื่อหมุน · ถ่างนิ้วหรือเลื่อนลูกกลิ้งเพื่อซูม</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="h-[60vh] min-h-[420px] overflow-hidden p-0 lg:h-[72vh]">
          <Avatar3D heightCm={h} weightKg={w} garments={garments} />
        </Card>
        <div className="space-y-4">
          <Card className="space-y-4 p-4">
            <Field label={`ส่วนสูง ${h} ซม.`} as="div">
              <Slider min={140} max={210} value={h} onChange={setH} label="ส่วนสูง" format={(v) => `${v} ซม.`} />
            </Field>
            <Field label={`น้ำหนัก ${w} กก.`} as="div">
              <Slider min={35} max={150} value={w} onChange={setW} label="น้ำหนัก" format={(v) => `${v} กก.`} />
            </Field>
          </Card>
          {slotControls('เสื้อยืด', 'top', top, setTop)}
          {slotControls('กางเกงขายาว', 'bottom', bottom, setBottom, (
            <Field label="ทรงขา">
              <Select value={fit} onChange={(e) => setFit(e.target.value as typeof fit)}>
                {PANTS_FITS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </Select>
            </Field>
          ))}
          {slotControls('รองเท้า', 'shoes', shoes, setShoes, (
            <Field label="ทรงรองเท้า">
              <Select value={shoeKey} onChange={(e) => setShoeKey(e.target.value as typeof shoeKey)}>
                {SHOES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Select>
            </Field>
          ))}
        </div>
      </div>
    </div>
  );
}
