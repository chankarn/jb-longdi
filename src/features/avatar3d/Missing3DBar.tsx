'use client';
// "No 3D yet" bar (US-40 AC1/AC2): names the pieces without a 3D model and lets the user view 3D without them.
import { InfoNote } from '@/components/admin/kit';
import { Button } from '@/components/ui';
import { useT } from '@/lib/i18n/client';

export function Missing3DBar({ names, hiding, onToggle, className }: { names: string[]; hiding: boolean; onToggle: () => void; className?: string }) {
  const t = useT();
  return (
    <InfoNote tone="warn" className={className}>
      <span className="line-clamp-2">{t(hiding ? 'avatar3d.hiding' : 'avatar3d.missing', { names: names.join(', ') })}</span>{' '}
      <Button type="button" size="sm" variant="outline" onClick={onToggle} className="mt-1 h-8 px-3 max-sm:h-11">
        {t(hiding ? 'avatar3d.show2d' : 'avatar3d.hideMissing')}
      </Button>
    </InfoNote>
  );
}
