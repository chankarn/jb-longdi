'use client';
// "No 3D yet" bar (US-40 AC1/AC2): names the pieces without a 3D model and lets the user view 3D without them.
import { InfoNote } from '@/components/admin/kit';
import { useT } from '@/lib/i18n/client';

export function Missing3DBar({ names, hiding, onToggle, className }: { names: string[]; hiding: boolean; onToggle: () => void; className?: string }) {
  const t = useT();
  return (
    <InfoNote tone="warn" className={className}>
      <span className="line-clamp-2">{t(hiding ? 'avatar3d.hiding' : 'avatar3d.missing', { names: names.join(', ') })}</span>{' '}
      <button type="button" onClick={onToggle} className="font-semibold text-brand-link underline-offset-2 hover:underline">
        {t(hiding ? 'avatar3d.show2d' : 'avatar3d.hideMissing')}
      </button>
    </InfoNote>
  );
}
