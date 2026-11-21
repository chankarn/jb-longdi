'use server';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { getOwnerId } from '../owner';
import { guard } from '../result';
import * as colors from '../services/colors';
import type { ColorInput } from '@/lib/validation';

/** @stories US-06 */
export async function createColorAction(input: ColorInput) {
  return guard('createColor', async () => { const r = await colors.createColor(db, await getOwnerId(db), input); revalidatePath('/wardrobe'); return r; });
}
/** @stories US-06 */
export async function deleteColorAction(id: number) {
  return guard('deleteColor', async () => { const r = await colors.deleteColor(db, await getOwnerId(db), id); revalidatePath('/wardrobe'); return r; });
}
/** @stories US-03, US-15 */
export async function updateProfileAction(input: { heightCm: number; weightKg: number }) {
  return guard('updateProfile', async () => { const r = await colors.updateProfile(db, await getOwnerId(db), input); revalidatePath('/'); revalidatePath('/settings'); return r; });
}
