'use client';
// 2D / 3D switch (US-39 AC1/AC2): remembers the choice; 3D disabled with a tooltip when WebGL2 is missing.
import { Box, Square } from 'lucide-react';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Tooltip } from '@/components/Tooltip';
import { useT } from '@/lib/i18n/client';
import { useAvatarMode, type AvatarMode } from './mode';

export function ModeSwitch({ className }: { className?: string }) {
  const t = useT();
  const { mode, canUse3D, hydrated, setMode } = useAvatarMode();
  const control = (
    <SegmentedControl<AvatarMode> label={t('avatar3d.modeLabel')} value={mode} onChange={setMode} disabled={!hydrated} className={className}
      options={[
        { value: '2d', label: t('avatar3d.mode2d'), icon: <Square size={14} />, 'aria-label': t('avatar3d.show2dMode') },
        { value: '3d', label: t('avatar3d.mode3d'), icon: <Box size={14} />, disabled: !canUse3D, 'aria-label': t('avatar3d.show3dMode') },
      ]} />
  );
  return hydrated && !canUse3D ? <Tooltip content={t('avatar3d.noWebgl')}><span>{control}</span></Tooltip> : control;
}
