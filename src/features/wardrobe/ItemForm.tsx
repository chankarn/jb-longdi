'use client';
// item-form screen (UXUI §4.3 · kit recipe "4. ฟอร์มเพิ่ม/แก้ไข"): US-04, US-05, US-06, US-10, US-11, US-34.
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon, Info, Palette, Pipette, Trash2 } from 'lucide-react';
import { Button, Field, Input, Textarea } from '@/components/ui';
import { AdminPageHeader, SectionCard } from '@/components/admin/kit';
import { Breadcrumb } from '@/components/Breadcrumb';
import { Combobox } from '@/components/Combobox';
import { Select } from '@/components/Select';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TagInput } from '@/components/TagInput';
import { FileDrop } from '@/components/FileDrop';
import { LoadingButton, type LoadingStatus } from '@/components/Loading';
import { useShortcut } from '@/components/Kbd';
import { confirmDialog, toast } from '@/components/feedback';
import { Swatch, swatchLabel } from '@/features/avatar/Swatch';
import { checkUploadFile, MAX_UPLOAD_BYTES, UPLOAD_ACCEPT, type ItemInput, type MaterialKey, type PatternKey } from '@/lib/validation';
import { createItemAction, softDeleteItemAction, updateItemAction } from '@/server/actions/items';
import type { Catalog, CatalogColor } from '@/server/services/catalog';
import type { ItemView } from '@/server/services/items';
import { SLOTS, type Slot } from './filter';
import { ColorCreateDialog, SwatchPicker } from './ColorPicker';
import { formDefaults, materialsFor, needsFit, reconcile, type FormState } from './form-state';

const CAT_LABEL: Record<Slot, string> = { top: 'เสื้อ', outer: 'ตัวนอก', bottom: 'กางเกง', shoes: 'รองเท้า' };

export function ItemForm({ catalog, item, tagSuggestions, prefill }: { catalog: Catalog; item?: ItemView | null; tagSuggestions: string[]; prefill?: Partial<FormState> }) {
  const router = useRouter();
  const editing = !!item;
  const [colors, setColors] = React.useState<CatalogColor[]>(catalog.colors);
  const [form, setForm] = React.useState<FormState>(() => (prefill && !item ? reconcile(catalog, { ...formDefaults(catalog), ...prefill }) : formDefaults(catalog, item)));
  const [base] = React.useState(form);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [photoView, setPhotoView] = React.useState<string | null>(item?.photoThumbPath ? `/uploads/${item.photoThumbPath}` : null);
  const [removePhoto, setRemovePhoto] = React.useState(false);
  const [status, setStatus] = React.useState<LoadingStatus>('idle');
  const [colorDialog, setColorDialog] = React.useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(base) || !!photo || removePhoto;

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  React.useEffect(() => () => { if (photoView?.startsWith('blob:')) URL.revokeObjectURL(photoView); }, [photoView]);

  const style = catalog.styles.find((s) => s.id === form.styleId) ?? null;
  const styleOptions = catalog.styles.filter((s) => s.categoryKey === form.category).map((s) => ({ value: String(s.id), label: s.nameTh, description: s.groupTh, keywords: [s.nameEn, s.key] }));
  const mats = materialsFor(catalog, form.category);
  const primary = colors.find((c) => c.id === form.colorId);
  const secondary = colors.find((c) => c.id === form.secondaryColorId);
  const patternName = catalog.patterns.find((p) => p.key === form.pattern)?.nameTh;
  const materialName = catalog.materials.find((m) => m.key === form.material)?.nameTh;

  function patch(p: Partial<FormState>) {
    setForm((f) => reconcile(catalog, { ...f, ...p }));
    setErrors((e) => { const n = { ...e }; for (const k of Object.keys(p)) delete n[k]; if ('category' in p) { delete n.styleId; delete n.fitId; } return n; });
  }

  async function save() {
    if (status === 'loading') return;
    const local: Record<string, string> = {};
    if (!form.styleId) local.styleId = 'เลือกทรง';
    if (!form.colorId) local.colorId = 'เลือกสีหลัก';
    if (style && needsFit(style) && !form.fitId) local.fitId = 'เลือกทรงขา';
    if (form.secondaryColorId && form.secondaryColorId === form.colorId) local.secondaryColorId = 'สีรองต้องไม่ซ้ำกับสีหลัก';
    if ((form.name ?? '').length > 60) local.name = 'ชื่อยาวไม่เกิน 60 ตัวอักษร';
    if ((form.note ?? '').length > 500) local.note = 'โน้ตยาวไม่เกิน 500 ตัวอักษร';
    if (Object.keys(local).length) { setErrors(local); focusFirst(local); toast.error('ยังบันทึกไม่ได้', { description: `แก้ไขช่องที่ผิด ${Object.keys(local).length} ช่อง` }); return; }

    setStatus('loading');
    const payload: ItemInput = {
      styleId: form.styleId!, fitId: form.fitId, colorId: form.colorId!, secondaryColorId: form.secondaryColorId,
      pattern: form.pattern, material: form.material, name: form.name, note: form.note, tags: form.tags,
    };
    const fd = new FormData();
    fd.set('payload', JSON.stringify(payload));
    if (photo) fd.set('photo', photo);
    if (removePhoto) fd.set('removePhoto', '1');
    const r = editing ? await updateItemAction(item!.id, fd) : await createItemAction(fd);
    if (!r.ok) {
      setStatus('error');
      setErrors(r.error.fields ?? {});
      if (r.error.fields) focusFirst(r.error.fields);
      toast.error(r.error.message);
      setTimeout(() => setStatus('idle'), 1200);
      return;
    }
    setStatus('success');
    toast.success(editing ? 'บันทึกแล้ว' : 'เพิ่มแล้ว');
    setForm(form); // keep values; navigation follows
    router.push('/wardrobe');
    router.refresh();
  }
  useShortcut('s', () => void save());

  async function remove() {
    if (!item) return;
    if (!(await confirmDialog(`ลบ ${item.label}?`, { danger: true, description: 'ลุคที่ใช้ชิ้นนี้จะไม่ครบ กู้คืนได้ที่ ตั้งค่า → ชิ้นที่ลบ', confirmLabel: 'ลบ' }))) return;
    const r = await softDeleteItemAction(item.id);
    if (!r.ok) { toast.error(r.error.message); return; }
    toast.success('ลบแล้ว', { description: item.label });
    router.push('/wardrobe');
    router.refresh();
  }

  async function cancel() {
    if (dirty && !(await confirmDialog('ทิ้งการแก้ไข?', { description: 'สิ่งที่แก้ไว้ยังไม่ได้บันทึก', confirmLabel: 'ทิ้งการแก้ไข', danger: true }))) return;
    router.push('/wardrobe');
  }

  const title = editing ? `แก้ไข ${item!.label}` : 'เพิ่มชิ้นงาน';
  const preview = primary ? (
    <Swatch primary={primary.hex} secondary={secondary?.hex} pattern={form.pattern} material={form.material}
      label={swatchLabel({ primary: primary.nameTh, secondary: secondary?.nameTh, pattern: form.pattern === 'plain' ? null : patternName, material: form.material === 'fabric' ? null : materialName })} />
  ) : <div className="grid h-full place-items-center rounded-xl bg-ink/[0.05] text-sm text-ink-mute">เลือกสีหลัก</div>;

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-5 pb-28">
      <AdminPageHeader
        breadcrumb={<Breadcrumb items={[{ label: 'ตู้เสื้อผ้า', href: '/wardrobe' }, { label: editing ? item!.label : 'เพิ่มชิ้นงาน' }]} />}
        title={title} description={editing ? undefined : 'ช่องที่มี * ต้องกรอก'}
      />
      {/* mobile preview strip */}
      <div className="h-40 overflow-hidden rounded-card lg:hidden">{photoView ? <img src={photoView} alt="" className="h-full w-full object-cover" /> : preview}</div>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <SectionCard title="ชิ้นงาน" icon={<Info size={18} />}>
            <Field label="หมวด *" as="div">
              <SegmentedControl label="หมวด" fullWidth value={form.category} onChange={(v) => patch({ category: v })} options={SLOTS.map((s) => ({ value: s, label: CAT_LABEL[s] }))} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ทรง *" field="styleId" error={errors.styleId} as="div">
                <Combobox options={styleOptions} value={form.styleId ? String(form.styleId) : null} onChange={(v) => patch({ styleId: v ? Number(v) : null })} placeholder="เลือกทรง" />
              </Field>
              {style && needsFit(style) && (
                <Field label="ทรงขา *" field="fitId" error={errors.fitId} as="div">
                  <Select value={form.fitId ?? ''} onChange={(e) => patch({ fitId: e.target.value ? Number(e.target.value) : null })} placeholder="เลือกทรงขา">
                    {catalog.fits.map((f) => <option key={f.id} value={f.id}>{f.nameTh}</option>)}
                  </Select>
                </Field>
              )}
            </div>
            <Field label="ชื่อเรียก" field="name" error={errors.name} hint={`${(form.name ?? '').length}/60 · ไม่บังคับ`}>
              <Input value={form.name ?? ''} onChange={(e) => patch({ name: e.target.value })} placeholder="เช่น เชิ้ตขาวตัวโปรด" maxLength={70} />
            </Field>
            <Field label="แท็ก" field="tags" error={errors.tags} hint="ไม่เกิน 10 แท็ก แท็กละไม่เกิน 20 ตัวอักษร" as="div">
              <TagInput aria-label="แท็ก" variant="colorful" value={form.tags} onChange={(v) => patch({ tags: v })} max={10} maxLength={20}
                placeholder={tagSuggestions.length ? `เช่น ${tagSuggestions.slice(0, 3).join(', ')}` : 'เช่น ใส่ทำงาน, หน้าร้อน'} />
            </Field>
            <Field label="โน้ต" field="note" error={errors.note} hint={`${(form.note ?? '').length}/500`}>
              <Textarea rows={3} value={form.note ?? ''} onChange={(e) => patch({ note: e.target.value })} placeholder="ไซซ์ ที่ซื้อ วิธีซัก" />
            </Field>
          </SectionCard>

          <SectionCard title="สี ลาย และวัสดุ" icon={<Palette size={18} />}>
            <Field label="สีหลัก *" field="colorId" error={errors.colorId} as="div">
              <div className="space-y-2">
                <SwatchPicker label="สีหลัก" colors={colors} value={form.colorId} onChange={(id) => patch({ colorId: id })} />
                <Button type="button" size="sm" variant="ghost" onClick={() => setColorDialog(true)}><Pipette size={14} /> สีใหม่</Button>
              </div>
            </Field>
            <Field label="สีรอง" field="secondaryColorId" error={errors.secondaryColorId} hint="ไม่บังคับ" as="div">
              <SwatchPicker label="สีรอง" allowNone colors={colors} value={form.secondaryColorId} disabledId={form.colorId} onChange={(id) => patch({ secondaryColorId: id })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ลาย" as="div">
                <Select value={form.pattern} onChange={(e) => patch({ pattern: e.target.value as PatternKey })}>
                  {catalog.patterns.map((p) => <option key={p.key} value={p.key}>{p.nameTh}</option>)}
                </Select>
              </Field>
              <Field label="วัสดุ" field="material" error={errors.material} as="div">
                <Select value={form.material} onChange={(e) => patch({ material: e.target.value as MaterialKey })}>
                  {mats.map((m) => <option key={m.key} value={m.key}>{m.nameTh}</option>)}
                </Select>
              </Field>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-5 lg:sticky lg:top-24">
          <SectionCard title="ตัวอย่าง" icon={<Palette size={18} />}>
            <div className="hidden aspect-[4/5] lg:block">{preview}</div>
            <p className="text-sm text-ink-soft">{style ? style.nameTh : 'ยังไม่ได้เลือกทรง'}{form.fitId ? ` · ${catalog.fits.find((f) => f.id === form.fitId)?.nameTh}` : ''}</p>
          </SectionCard>
          <SectionCard title="รูปจริง" hint="ไม่บังคับ · jpg, png, webp, heic, avif ไม่เกิน 10 MB" icon={<ImageIcon size={18} />}>
            <div data-field="photo">
              <Field label="รูป" as="div" error={errors.photo}>
                {photoView ? (
                  <div className="space-y-2">
                    <div className="relative h-52 overflow-hidden rounded-xl border border-ink/10 bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photoView} alt="รูปชิ้นงาน" className="h-full w-full object-contain"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      {photo && <p className="absolute inset-x-0 bottom-0 truncate bg-surface/85 px-2 py-1 text-xs text-ink-soft">{photo.name}</p>}
                    </div>
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setPhoto(null); setRemovePhoto(!!item?.photoPath); setPhotoView(null); }}>
                      <Trash2 size={14} /> เอารูปออก
                    </Button>
                  </div>
                ) : (
                  // kit FileDrop (ImagePicker hard-codes png/jpeg/webp, which hides .heic/.avif in the OS dialog)
                  <FileDrop
                    accept={UPLOAD_ACCEPT} maxSize={MAX_UPLOAD_BYTES} maxFiles={1} multiple={false} hint="ลากรูปมาวาง หรือกดเพื่อเลือก (มือถือ: ถ่ายใหม่หรือเลือกจากคลังภาพ)"
                    upload={async (file) => {
                      const msg = checkUploadFile(file);
                      if (msg) throw new Error(msg);
                      setPhoto(file); setRemovePhoto(false); setErrors((e) => ({ ...e, photo: '' }));
                      setPhotoView(URL.createObjectURL(file));
                      return file.name;
                    }}
                  />
                )}
              </Field>
            </div>
          </SectionCard>
          {editing && (
            <Button type="button" variant="ghost" className="w-full text-danger-700 hover:bg-danger-50" onClick={() => void remove()}><Trash2 size={15} /> ลบชิ้นนี้</Button>
          )}
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 lg:pl-[var(--shell-w,0px)]">
        <div className="pointer-events-auto mx-auto mb-3 flex max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex w-full items-center gap-3 rounded-2xl bg-surface/90 px-4 py-3 shadow-lift backdrop-blur">
            <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${dirty ? 'bg-warn-500' : 'bg-ok-500'}`} />
              <span className="truncate text-ink-soft">{dirty ? 'มีการแก้ไขที่ยังไม่บันทึก' : editing ? 'บันทึกแล้วทั้งหมด' : 'ยังไม่ได้กรอกข้อมูล'}</span>
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => void cancel()}>ยกเลิก</Button>
            <LoadingButton type="submit" size="sm" status={status} loadingText="กำลังบันทึก" successText="บันทึกแล้ว">{editing ? 'บันทึก' : 'เพิ่มชิ้นงาน'}</LoadingButton>
          </div>
        </div>
      </div>

      <ColorCreateDialog open={colorDialog} onClose={() => setColorDialog(false)}
        onCreated={(c) => { setColors((cs) => [...cs, c]); patch({ colorId: c.id }); }}
        onUseExisting={(id) => patch({ colorId: id })} />
    </form>
  );
}

function focusFirst(errs: Record<string, string>) {
  const first = Object.keys(errs).find((k) => errs[k]);
  if (!first) return;
  const el = document.querySelector<HTMLElement>(`[data-field="${first}"]`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el?.querySelector<HTMLElement>('input, textarea, button, select')?.focus({ preventScroll: true });
}
