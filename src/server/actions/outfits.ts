'use server';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { getOwnerId } from '../owner';
import { guard } from '../result';
import * as outfits from '../services/outfits';
import type { OutfitInput } from '@/lib/validation';

const refresh = () => { revalidatePath('/outfits'); revalidatePath('/'); };

/** @stories US-19, US-18 */
export async function saveOutfitAction(input: OutfitInput) {
  return guard('saveOutfit', async () => { const r = await outfits.saveOutfit(db, await getOwnerId(db), input); refresh(); return r; });
}
/** @stories US-20 */
export async function deleteOutfitAction(id: number) {
  return guard('deleteOutfit', async () => { const r = await outfits.deleteOutfit(db, await getOwnerId(db), id); refresh(); return r; });
}
/** @stories US-27 */
export async function setStyleFormalityAction(styleId: number, formality: number | null) {
  return guard('setStyleFormality', async () => { const r = await outfits.setStyleFormality(db, await getOwnerId(db), styleId, formality); revalidatePath('/settings/styles'); revalidatePath('/'); return r; });
}
