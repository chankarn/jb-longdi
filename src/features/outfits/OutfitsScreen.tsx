'use client';
// outfits screen (UXUI §4.4, key page #3): US-20, US-21.
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Box, Trash2, TriangleAlert, Wand2 } from 'lucide-react';
import { Button, Chip } from '@/components/ui';
import { AdminPageHeader, FilterSelect } from '@/components/admin/kit';
import { RowMenu } from '@/components/admin/RowMenu';
import { EmptyState } from '@/components/EmptyState';
import { Carousel } from '@/components/Carousel';
import { confirmDialog, toast } from '@/components/feedback';
import { formatDate } from '@/lib/utils';
import { Avatar } from '@/features/avatar/Avatar';
import { toCatalog3D } from '@/features/avatar3d';
import { resolveOutfit } from '@/features/dress-up/resolve';
import { useT } from '@/lib/i18n/client';
import { Outfit3DDialog } from './Outfit3DDialog';
import { deleteOutfitAction } from '@/server/actions/outfits';
import type { Catalog } from '@/server/services/catalog';
import type { ItemView } from '@/server/services/items';
import type { OutfitView } from '@/server/services/outfits';

export function OutfitsScreen({ outfits, total, tags, tag, catalog, items, profile }: {
  outfits: OutfitView[]; total: number; tags: string[]; tag: string | null; catalog: Catalog; items: ItemView[]; profile: { heightCm: number; weightKg: number };
}) {
  const router = useRouter();
  const path = usePathname();
  const t = useT();
  const itemMap = React.useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const cat3d = React.useMemo(() => toCatalog3D(catalog), [catalog]);
  const [view3d, setView3d] = React.useState<OutfitView | null>(null);
  const view3dOutfit = React.useMemo(() => (view3d ? resolveOutfit(view3d.slots, itemMap, catalog) : null), [view3d, itemMap, catalog]);
  const view3dButton = (o: OutfitView, className?: string) => (
    <Button size="sm" variant="outline" className={className} onClick={() => setView3d(o)} aria-label={`${t('outfits.view3d')} ${o.name}`}><Box size={14} /> {t('outfits.view3d')}</Button>
  );

  async function remove(o: OutfitView) {
    if (!(await confirmDialog(`ลบลุค ${o.name}?`, { danger: true, description: 'ชิ้นงานในตู้ไม่ถูกลบ', confirmLabel: 'ลบลุค' }))) return;
    const r = await deleteOutfitAction(o.id);
    if (!r.ok) return toast.error(r.error.message);
    toast.success('ลบลุคแล้ว', { description: o.name });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="ลุคของฉัน" description={`${total.toLocaleString('th-TH')} ลุค`}
        actions={tags.length > 0 && (
          <FilterSelect value={tag ?? 'all'} onChange={(v) => router.replace(v === 'all' ? path : `${path}?tag=${encodeURIComponent(v)}`, { scroll: false })}
            options={[{ value: 'all', label: 'ทุกแท็ก' }, ...tags.map((t) => ({ value: t, label: t }))]} />
        )} />
      {outfits.length === 0 ? (
        total === 0
          ? <EmptyState card title="ยังไม่มีลุค" description="แต่งตัวแล้วกดบันทึกลุค" action={<Link href="/"><Button size="sm">ไปแต่งตัว</Button></Link>} />
          : <EmptyState card title="ไม่พบลุคที่มีแท็กนี้" action={<Button size="sm" variant="outline" onClick={() => router.replace(path)}>ล้างตัวกรอง</Button>} />
      ) : (
        <>
        {!tag && outfits.length >= 4 && (
          <section aria-label="แก้ไขล่าสุด" className="space-y-2">
            <h2 className="font-display text-base text-ink">แก้ไขล่าสุด</h2>
            <Carousel label="ลุคที่แก้ไขล่าสุด" perView={{ 0: 2, 768: 3, 1280: 5 }} arrows dots={false}>
              {outfits.slice(0, 6).map((o) => (
                <div key={o.id} className="rounded-card bg-brand-50 p-2">
                  <Link href={`/?outfit=${o.id}`} className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" aria-label={`แต่งต่อ ${o.name}`}>
                    <span className="block h-40"><Avatar outfit={resolveOutfit(o.slots, itemMap, catalog)} heightCm={profile.heightCm} weightKg={profile.weightKg} size="thumb" className="mx-auto" label={`ลุค ${o.name}`} /></span>
                    <span className="block truncate pt-1 text-center text-sm text-ink">{o.name}</span>
                  </Link>
                  {view3dButton(o, 'mt-1 w-full')}
                </div>
              ))}
            </Carousel>
          </section>
        )}
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label="ลุค">
          {outfits.map((o) => {
            const outfit = resolveOutfit(o.slots, itemMap, catalog);
            return (
              <li key={o.id} className="relative flex flex-col overflow-hidden rounded-card bg-surface shadow-card" data-allow-overlap>
                {o.missing.length > 0 && (
                  <Chip className="absolute left-2 top-2 z-10 gap-1 bg-warn-50 text-warn-700"><TriangleAlert aria-hidden size={12} /> ไม่ครบ</Chip>
                )}
                <div className="absolute right-1.5 top-1.5 z-10 rounded-full bg-surface/90 shadow-card">
                  <RowMenu items={[{ label: 'ลบลุค', icon: <Trash2 size={15} />, danger: true, onClick: () => void remove(o) }]} />
                </div>
                <div className="h-56 bg-brand-50 pt-2">
                  <Avatar outfit={outfit} heightCm={profile.heightCm} weightKg={profile.weightKg} size="thumb" className="mx-auto" label={`ลุค ${o.name}`} />
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <h2 className="truncate font-medium text-ink">{o.name}</h2>
                  {o.missing.map((m) => <p key={m.slot} className="text-xs text-warn-700">{m.label} ถูกลบไปแล้ว</p>)}
                  {o.tags.length > 0 && <div className="flex flex-wrap gap-1">{o.tags.map((t) => <Chip key={t} tone="mute">{t}</Chip>)}</div>}
                  <p className="text-xs text-ink-mute">แก้ไข {formatDate(o.updatedAt)}</p>
                  <div className="mt-auto grid gap-1.5 sm:grid-cols-2 sm:gap-2">
                    {view3dButton(o, 'w-full')}
                    <Link href={`/?outfit=${o.id}`}><Button size="sm" className="w-full"><Wand2 size={14} /> แต่งต่อ</Button></Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        </>
      )}
      {view3d && view3dOutfit && (
        <Outfit3DDialog open onClose={() => setView3d(null)} outfitId={view3d.id} outfit={view3dOutfit} name={view3d.name}
          tags={view3d.tags} missingLabels={view3d.missing.map((m) => m.label)} catalog={cat3d} profile={profile} />
      )}
    </div>
  );
}
