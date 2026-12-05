'use client';
// "ดู 3D" dialog on the outfits page (US-50, UXUI §4.2). The kit Dialog is a bottom sheet below 640 px, so one
// component covers phones too. The scene is mounted only while open: closing unmounts the canvas (US-50 AC4).
import * as React from 'react';
import Link from 'next/link';
import { Wand2 } from 'lucide-react';
import { Button, Chip } from '@/components/ui';
import { Dialog } from '@/components/Overlay';
import { InfoNote } from '@/components/admin/kit';
import { AvatarView, type Catalog3D } from '@/features/avatar3d';
import type { Outfit } from '@/features/match/types';
import { useT } from '@/lib/i18n/client';

const ALL = { mode: 'all' as const };

export function Outfit3DDialog({ open, onClose, outfitId, outfit, name, tags, missingLabels, catalog, profile }: {
  open: boolean; onClose: () => void; outfitId: number; outfit: Outfit; name: string; tags: string[]; missingLabels: string[];
  catalog: Catalog3D; profile: { heightCm: number; weightKg: number };
}) {
  const t = useT();
  return (
    <Dialog open={open} onClose={onClose} size="xl" title={name}
      description={tags.length > 0 ? <span className="flex flex-wrap gap-1">{tags.map((tag) => <Chip key={tag} tone="mute">{tag}</Chip>)}</span> : undefined}
      footer={<>
        <Button variant="outline" onClick={onClose}>{t('common.close')}</Button>
        <Link href={`/?outfit=${outfitId}`}><Button><Wand2 size={14} /> แต่งต่อ</Button></Link>
      </>}>
      <div className="flex h-[55dvh] flex-col gap-2 sm:h-[calc(min(80dvh,860px)-11rem)]">
        {missingLabels.length > 0 && (
          <InfoNote tone="warn" title="ไม่ครบ" className="shrink-0">{missingLabels.map((l) => `${l} ถูกลบไปแล้ว`).join(' · ')}</InfoNote>
        )}
        <div className="min-h-0 flex-1 rounded-card bg-brand-50">
          {open && <AvatarView outfit={outfit} catalog={catalog} heightCm={profile.heightCm} weightKg={profile.weightKg} view={ALL} force3D />}
        </div>
      </div>
    </Dialog>
  );
}
