// Text description of the 3D avatar for the canvas aria-label (NFR accessibility, US-45). Pure.
import { SLOT_ORDER, type Outfit } from '@/features/match/types';

export function sceneLabel(outfit: Outfit, locale: 'th' | 'en'): string {
  const labels = SLOT_ORDER.flatMap((s) => (outfit[s] ? [outfit[s]!.label] : []));
  if (!labels.length) return locale === 'th' ? 'หุ่น 3D ไม่ได้ใส่เสื้อผ้า' : '3D avatar, no clothes';
  return (locale === 'th' ? 'หุ่น 3D ใส่ ' : '3D avatar wearing ') + labels.join(', ');
}
