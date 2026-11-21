'use client';
// wardrobe screen (UXUI §4.2 · kit recipe "3. หน้ารายการ"): US-07, US-08, US-09, US-11.
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Maximize2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminPageHeader, FilterSelect, Toolbar } from '@/components/admin/kit';
import { RowMenu } from '@/components/admin/RowMenu';
import { SegmentedControl } from '@/components/SegmentedControl';
import { MediaLightbox, type MediaItem } from '@/components/MediaLightbox';
import { EmptyState } from '@/components/EmptyState';
import { confirmDialog, toast } from '@/components/feedback';
import { Swatch, swatchLabel } from '@/features/avatar/Swatch';
import { restoreItemAction, softDeleteItemAction } from '@/server/actions/items';
import type { Catalog } from '@/server/services/catalog';
import type { ItemView } from '@/server/services/items';
import { filterToQuery, isFiltered, parseItemFilter, type ItemFilter, type Slot } from './filter';

const CAT_OPTS: { value: Slot | 'all'; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' }, { value: 'top', label: 'เสื้อ' }, { value: 'outer', label: 'ตัวนอก' }, { value: 'bottom', label: 'กางเกง' }, { value: 'shoes', label: 'รองเท้า' },
];

export function WardrobeScreen({ items, total, catalog, tags }: { items: ItemView[]; total: number; catalog: Catalog; tags: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filter = parseItemFilter(params);
  const [lightbox, setLightbox] = React.useState<number | null>(null);

  const set = React.useCallback((p: Partial<ItemFilter>) => {
    const q = filterToQuery({ ...parseItemFilter(params), ...p });
    router.replace(`${pathname}${q ? `?${q}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const onSearch = React.useCallback((v: string) => { if (v !== filter.q) set({ q: v }); }, [filter.q, set]);

  const photos = items.filter((i) => i.photoPath);
  const media: MediaItem[] = photos.map((i) => ({ src: `/uploads/${i.photoPath}`, type: 'image', title: i.label, alt: i.label }));
  const styleOpts = catalog.styles.filter((s) => !filter.cat.length || filter.cat.includes(s.categoryKey as Slot));

  async function remove(it: ItemView) {
    if (!(await confirmDialog(`ลบ ${it.label}?`, { danger: true, description: 'ลุคที่ใช้ชิ้นนี้จะไม่ครบ', confirmLabel: 'ลบ' }))) return;
    const r = await softDeleteItemAction(it.id);
    if (!r.ok) { toast.error(r.error.message); return; }
    router.refresh();
    toast.success('ลบแล้ว', {
      description: it.label,
      action: { label: 'เลิกทำ', onClick: () => void restoreItemAction(it.id).then((x) => { if (x.ok) { router.refresh(); toast.info('กู้คืนแล้ว'); } }) },
    });
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="ตู้เสื้อผ้า" description={`${total.toLocaleString('th-TH')} ชิ้น`}
        actions={<Link href="/wardrobe/new"><Button size="sm"><Plus size={14} /> เพิ่มชิ้นงาน</Button></Link>}
      />
      <SegmentedControl label="หมวด" value={filter.cat.length === 1 ? filter.cat[0] : 'all'} onChange={(v) => set({ cat: v === 'all' ? [] : [v as Slot], style: [] })} options={CAT_OPTS} />
      <Toolbar q={filter.q} onSearch={onSearch} placeholder="ค้นหาชื่อ ทรง หรือโน้ต…">
        <FilterSelect value={filter.style[0] ? String(filter.style[0]) : 'all'} onChange={(v) => set({ style: v === 'all' ? [] : [Number(v)] })}
          options={[{ value: 'all', label: 'ทุกทรง' }, ...styleOpts.map((s) => ({ value: String(s.id), label: s.nameTh }))]} />
        <FilterSelect value={filter.color[0] ? String(filter.color[0]) : 'all'} onChange={(v) => set({ color: v === 'all' ? [] : [Number(v)] })}
          options={[{ value: 'all', label: 'ทุกสี' }, ...catalog.colors.map((c) => ({ value: String(c.id), label: c.nameTh }))]} />
        <FilterSelect value={filter.tag[0] ?? 'all'} onChange={(v) => set({ tag: v === 'all' ? [] : [v] })}
          options={[{ value: 'all', label: 'ทุกแท็ก' }, ...tags.map((t) => ({ value: t, label: t }))]} />
        {isFiltered(filter) && <Button size="sm" variant="ghost" onClick={() => router.replace(pathname, { scroll: false })}>ล้างตัวกรอง</Button>}
      </Toolbar>

      {items.length === 0 ? (
        total === 0 && !isFiltered(filter) ? (
          <EmptyState card title="ตู้ยังว่าง" description="เพิ่มเสื้อผ้าชิ้นแรกเพื่อเริ่มแต่งตัว" action={<Link href="/wardrobe/new"><Button size="sm"><Plus size={14} /> เพิ่มชิ้นแรก</Button></Link>} />
        ) : (
          <EmptyState card title="ไม่พบชิ้นที่ตรงเงื่อนไข" description="ลองเปลี่ยนคำค้นหรือตัวกรอง" action={<Button size="sm" variant="outline" onClick={() => router.replace(pathname, { scroll: false })}>ล้างตัวกรอง</Button>} />
        )
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6" aria-label="ชิ้นงานในตู้">
          {items.map((it) => {
            const photoIdx = photos.findIndex((p) => p.id === it.id);
            const desc = swatchLabel({ primary: it.color.nameTh, secondary: it.secondary?.nameTh });
            return (
              <li key={it.id} className="group relative overflow-hidden rounded-card bg-surface shadow-card transition hover:shadow-lift">
                <div className="relative aspect-[4/5] bg-ink/[0.04]" data-allow-overlap>
                  {it.photoThumbPath ? (
                    <a href={`/uploads/${it.photoPath}`} onClick={(e) => { e.preventDefault(); setLightbox(photoIdx); }} className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500" aria-label={`ดูรูปใหญ่: ${it.label}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/uploads/${it.photoThumbPath}`} alt={it.label} loading="lazy" className="h-full w-full object-cover"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      <Maximize2 aria-hidden size={16} className="absolute bottom-2 right-2 rounded-lg bg-surface/80 p-1 text-ink opacity-0 transition group-hover:opacity-100 size-7" />
                    </a>
                  ) : (
                    <Link href={`/wardrobe/${it.id}`} className="block h-full p-3" aria-label={`แก้ไข ${it.label}`}>
                      <Swatch primary={it.color.hex} secondary={it.secondary?.hex} pattern={it.pattern} material={it.material} label={desc} />
                    </Link>
                  )}
                  <div className="absolute right-1.5 top-1.5 rounded-full bg-surface/90 shadow-card">
                    <RowMenu items={[
                      { label: 'แก้ไข', icon: <Pencil size={15} />, href: `/wardrobe/${it.id}` },
                      { label: 'ลบ', icon: <Trash2 size={15} />, danger: true, onClick: () => void remove(it) },
                    ]} />
                  </div>
                </div>
                <Link href={`/wardrobe/${it.id}`} className="block min-w-0 px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
                  <span className="block truncate text-sm font-medium text-ink">{it.name || it.styleNameTh}</span>
                  <span className="flex items-center gap-1.5 text-xs text-ink-mute">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full border border-ink/10" style={{ backgroundColor: it.color.hex }} />
                    <span className="truncate">{it.name ? it.styleNameTh : desc}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {lightbox != null && lightbox >= 0 && (
        <MediaLightbox items={media} index={lightbox} onIndexChange={setLightbox} open onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
