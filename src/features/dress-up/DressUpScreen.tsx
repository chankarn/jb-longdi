'use client';
// dress-up screen (UXUI §4.1, key page #1): US-12 – US-19, US-21 AC2, US-26, US-34.
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Dices, FlaskConical, Plus, Save, Undo2, User, Users, X } from 'lucide-react';
import { Button, Chip } from '@/components/ui';
import { Tabs } from '@/components/Tabs';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Switch } from '@/components/Choice';
import { EmptyState } from '@/components/EmptyState';
import { InfoNote } from '@/components/admin/kit';
import { useShortcut } from '@/components/Kbd';
import { confirmDialog, toast } from '@/components/feedback';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/client';
import { AvatarView, ModeSwitch, toCatalog3D, toScene3D, useAvatarMode, useManifest } from '@/features/avatar3d';
import { Swatch } from '@/features/avatar/Swatch';
import { MatchPanel } from '@/features/match/MatchPanel';
import { SLOT_ORDER, type Slot } from '@/features/match/types';
import { restoreItemAction } from '@/server/actions/items';
import type { Catalog } from '@/server/services/catalog';
import type { ItemView } from '@/server/services/items';
import type { OutfitView } from '@/server/services/outfits';
import { dressUpStore, samePiece, useDressUp, type SlotPiece } from './store';
import { resolveOutfit, resolvePiece } from './resolve';
import { pickRandomOutfit } from './random';
import { TrialPicker } from './TrialPicker';
import { SaveOutfitDialog } from './SaveOutfitDialog';

const SLOT_LABEL: Record<Slot, string> = { top: 'เสื้อ', outer: 'ตัวนอก', bottom: 'กางเกง', shoes: 'รองเท้า' };

export function DressUpScreen({ catalog, items, profile, loadOutfit }: {
  catalog: Catalog; items: ItemView[]; profile: { heightCm: number; weightKg: number }; loadOutfit: OutfitView | null;
}) {
  const router = useRouter();
  const t = useT();
  const [ready, setReady] = React.useState(false);
  const [tab, setTab] = React.useState<Slot>('top');
  const [trialStyle, setTrialStyle] = React.useState<number | null>(null);
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [missing, setMissing] = React.useState<OutfitView['missing']>([]);
  const slots = useDressUp((s) => s.slots);
  const view = useDressUp((s) => s.view);
  const trial = useDressUp((s) => s.trial);
  const outfitId = useDressUp((s) => s.outfitId);
  const outfitName = useDressUp((s) => s.outfitName);
  const dirty = useDressUp((s) => s.dirty);
  const st = dressUpStore().getState;

  // hydrate from localStorage after mount (kit hydration rule), drop pieces that left the wardrobe (US-13 AC4)
  React.useEffect(() => {
    let live = true;
    void (async () => {
      await dressUpStore().persist.rehydrate();
      const removed = st().pruneMissing(new Map(items.map((i) => [i.id, i.categoryKey as Slot])));
      if (loadOutfit) {
        const cur = st();
        const hasWork = cur.dirty && Object.values(cur.slots).some(Boolean) && cur.outfitId !== loadOutfit.id;
        if (!hasWork || await confirmDialog('ชุดที่แต่งอยู่ยังไม่ได้บันทึก แทนที่เลยไหม', { confirmLabel: 'แทนที่' })) {
          st().load({ id: loadOutfit.id, name: loadOutfit.name, slots: loadOutfit.slots });
          setMissing(loadOutfit.missing);
        }
        router.replace('/', { scroll: false });
      } else if (removed) toast.info(`ถอด ${removed} ชิ้นที่ถูกลบออกจากชุดแล้ว`);
      if (live) setReady(true);
    })();
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const outfit = React.useMemo(() => resolveOutfit(slots, items, catalog), [slots, items, catalog]);
  // 3D: catalog view, manifest, and which cards only exist in 2D (US-40 AC4)
  const cat3d = React.useMemo(() => toCatalog3D(catalog), [catalog]);
  const mode3d = useAvatarMode((m) => m.hydrated && m.canUse3D && m.mode === '3d');
  const { manifest } = useManifest(mode3d);
  const itemMap = React.useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const only2D = (slot: Slot, sp: SlotPiece) => {
    if (!mode3d || !manifest) return false;
    const p = resolvePiece(slot, sp, itemMap, catalog);
    return !!p && toScene3D({ [slot]: p }, cat3d, manifest, { mode: 'all' }, { ignoreMissing: false, heightCm: 175, weightKg: 70 }).missing.length > 0;
  };
  const styleOnly2D = (styleKey: string) => {
    if (!mode3d || !manifest) return false;
    const k = cat3d.styles.find((x) => x.key === styleKey)?.asset3d;
    return !k || !manifest.shapes[k];
  };
  const bySlot = React.useMemo(() => {
    const m: Record<Slot, ItemView[]> = { top: [], outer: [], bottom: [], shoes: [] };
    for (const i of items) m[i.categoryKey as Slot]?.push(i);
    return m;
  }, [items]);

  function random() {
    const { picked, missing: none } = pickRandomOutfit(items.map((i) => ({ id: i.id, slot: i.categoryKey as Slot })), Math.random);
    const next: Partial<Record<Slot, SlotPiece>> = {};
    for (const s of SLOT_ORDER) if (picked[s]) next[s] = { kind: 'item', itemId: picked[s]! };
    st().replaceAll(next);
    if (none.length) toast.info(`ยังไม่มี${none.join(' / ')}ในตู้`);
  }
  useShortcut('s', () => { if (Object.values(st().slots).some(Boolean)) setSaveOpen(true); });

  async function restore(m: OutfitView['missing'][number]) {
    if (!m.itemId) return;
    const r = await restoreItemAction(m.itemId);
    if (!r.ok) return toast.error(r.error.message);
    toast.success('กู้คืนแล้ว', { description: m.label });
    st().set(m.slot, { kind: 'item', itemId: m.itemId });
    setMissing((ms) => ms.filter((x) => x !== m));
    router.refresh();
  }

  const filled = Object.values(slots).some(Boolean);
  const trialPieces = SLOT_ORDER.filter((s) => outfit[s]?.trial);
  const groups = React.useMemo(() => {
    const g = new Map<string, Catalog['styles']>();
    for (const s of catalog.styles.filter((x) => x.categoryKey === tab)) g.set(s.groupTh, [...(g.get(s.groupTh) ?? []), s]);
    return [...g.entries()];
  }, [catalog.styles, tab]);

  if (items.length === 0 && !trial && ready && !filled) {
    return (
      <EmptyState card title="ตู้ยังว่าง" description="เพิ่มเสื้อผ้าชิ้นแรก หรือเปิดโหมดทดลองเพื่อลองทรงจากแคตตาล็อก"
        action={<div className="flex flex-wrap justify-center gap-2"><Link href="/wardrobe/new"><Button size="sm"><Plus size={14} /> เพิ่มชิ้นแรก</Button></Link><Button size="sm" variant="outline" onClick={() => st().setTrial(true)}><FlaskConical size={14} /> โหมดทดลอง</Button></div>} />
    );
  }

  const current = slots[tab];
  const stage = (
    <div className="relative flex flex-col items-center">
      {view === 'solo' && <p className="mb-1 text-sm text-ink-mute">กำลังดู: {SLOT_LABEL[tab]}</p>}
      <div className="relative h-[min(55vh,480px)] w-full rounded-[50%/40%] bg-brand-50 lg:h-[min(70vh,640px)]">
        <AvatarView outfit={outfit} catalog={cat3d} heightCm={profile.heightCm} weightKg={profile.weightKg} view={{ mode: view, soloSlot: tab }} />
        {!ready && <span className="absolute inset-0 grid place-items-center text-sm text-ink-mute">กำลังโหลด…</span>}
        {trialPieces.length > 0 && (
          <div className="pointer-events-none absolute bottom-2 left-2 flex flex-col gap-1">
            {trialPieces.map((s) => <Chip key={s} className="bg-accent text-white">ทดลอง · {SLOT_LABEL[s]}</Chip>)}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" onClick={random} disabled={!items.length}>
          <span aria-hidden className="grid size-6 place-items-center rounded-full bg-accent-2/40"><Dices size={14} /></span> สุ่มชุด
        </Button>
        <Button onClick={() => setSaveOpen(true)} disabled={!filled} title={filled ? undefined : 'ใส่อย่างน้อย 1 ชิ้นก่อน'}><Save size={16} /> บันทึกลุค</Button>
      </div>
      {outfitName && <p className="mt-2 text-xs text-ink-mute">ลุค: {outfitName}{dirty ? ' · ยังไม่ได้บันทึกการแก้ไข' : ''}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-ink">แต่งตัว</h1>
        <div className="flex flex-wrap items-center gap-3">
          <ModeSwitch className="max-sm:h-[52px]" />
          <SegmentedControl label="มุมมอง" value={view} onChange={(v) => st().setView(v)} className="max-sm:h-[52px]"
            options={[{ value: 'all', label: 'ทั้งชุด', icon: <Users size={14} /> }, { value: 'solo', label: 'ทีละชิ้น', icon: <User size={14} /> }]} />
          <Switch size="sm" label="โหมดทดลอง" checked={trial} onChange={(e) => st().setTrial(e.target.checked)} />
        </div>
      </div>

      {missing.length > 0 && (
        <InfoNote tone="warn" title="ลุคนี้ไม่ครบ">
          <ul className="space-y-1">
            {missing.map((m) => (
              <li key={m.slot} className="flex flex-wrap items-center gap-2">
                <span>{m.label} ถูกลบไปแล้ว</span>
                {m.canRestore && <Button size="sm" variant="ghost" onClick={() => void restore(m)}><Undo2 size={14} /> กู้คืนชิ้นนี้</Button>}
              </li>
            ))}
          </ul>
        </InfoNote>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[16rem_minmax(0,1fr)_380px]">
        <div className="order-2 lg:col-start-1 lg:row-start-2 xl:col-start-1 xl:row-start-1"><MatchPanel outfit={outfit} /></div>
        <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1 xl:col-start-2">{stage}</div>

        <section aria-label="เลือกชิ้นงาน" className="order-3 min-w-0 rounded-card bg-surface p-3 shadow-card lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-10rem)] lg:self-start lg:overflow-y-auto xl:col-start-3 xl:row-span-1">
          <div className="sticky top-0 z-10 -mx-3 -mt-3 bg-surface px-3 pt-3">
            <Tabs aria-label="หมวด" value={tab} onChange={(v) => { setTab(v); if (view === 'solo') st().setSoloSlot(v); }}
              items={SLOT_ORDER.map((s) => ({ key: s, label: SLOT_LABEL[s], count: trial ? undefined : bySlot[s].length }))} />
          </div>
          {!trial ? (
            bySlot[tab].length === 0 ? (
              <EmptyState size="sm" title={`ยังไม่มี${SLOT_LABEL[tab]}ในตู้`} action={<Link href="/wardrobe/new"><Button size="sm" variant="outline"><Plus size={14} /> เพิ่ม</Button></Link>} />
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Button variant="ghost" aria-pressed={!current} onClick={() => st().clear(tab)}
                  className={cn('h-auto flex-col gap-1 rounded-xl border border-dashed border-ink/20 p-2 text-xs', !current && 'border-brand-600 bg-brand-50')}>
                  <X size={18} /> ไม่ใส่
                </Button>
                {bySlot[tab].map((it) => {
                  const piece: SlotPiece = { kind: 'item', itemId: it.id };
                  const on = samePiece(current, piece);
                  return (
                    <Button key={it.id} variant="ghost" aria-pressed={on} aria-label={`${it.label}${on ? ' (สวมอยู่)' : ''}`} onClick={() => st().toggle(tab, piece)}
                      className={cn('relative h-auto flex-col items-stretch gap-1 rounded-xl p-1.5 text-left', on ? 'bg-brand-50 ring-2 ring-brand-600' : 'hover:bg-brand-100')}>
                      <span className="block aspect-[4/5] overflow-hidden rounded-lg">
                        {it.photoThumbPath
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={`/uploads/${it.photoThumbPath}`} alt="" loading="lazy" className="h-full w-full object-cover" />
                          : <Swatch primary={it.color.hex} secondary={it.secondary?.hex} pattern={it.pattern} material={it.material} label={it.color.nameTh} />}
                      </span>
                      <span className="block truncate text-xs font-medium text-ink">{it.name || it.styleNameTh}</span>
                      {only2D(tab, piece) && <span className="absolute left-1 top-1 rounded-md bg-surface/90 px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft">{t('avatar3d.badge2d')}</span>}
                      {on && <Check aria-hidden size={14} strokeWidth={3} className="absolute right-1 top-1 rounded-full bg-brand-600 p-0.5 text-white" />}
                    </Button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="mt-3 space-y-4">
              <p className="text-xs text-ink-mute">โหมดทดลอง: ลองทรงหรือสีที่ยังไม่มีในตู้ (ไม่บันทึกลงตู้)</p>
              {current?.kind === 'preview' && <Button size="sm" variant="ghost" onClick={() => st().clear(tab)}><X size={14} /> ถอด{SLOT_LABEL[tab]}ทดลอง</Button>}
              {groups.map(([g, list]) => (
                <div key={g}>
                  <h3 className="mb-1.5 text-xs font-semibold text-ink-soft">{g}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((s) => {
                      const on = current?.kind === 'preview' && current.styleId === s.id;
                      return <Button key={s.id} size="sm" variant={on ? 'primary' : 'outline'} onClick={() => setTrialStyle(s.id)}>{s.nameTh}{styleOnly2D(s.key) && <span className="rounded bg-ink/10 px-1 text-[11px]">{t('avatar3d.badge2d')}</span>}</Button>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <TrialPicker catalog={catalog} styleId={trialStyle} open={trialStyle != null} onClose={() => setTrialStyle(null)}
        initial={current?.kind === 'preview' ? current : null} onWear={(p) => st().set(tab, p)} />
      <SaveOutfitDialog open={saveOpen} onClose={() => setSaveOpen(false)} slots={slots} outfitId={outfitId} outfitName={outfitName}
        onSaved={(id, name) => { st().markSaved(id, name); router.refresh(); }} />
    </div>
  );
}
