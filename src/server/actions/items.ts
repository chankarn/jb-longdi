'use server';
// Thin Server Action wrappers: parse FormData → service → revalidate. Contract: docs/contracts/modules.d.ts
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { getOwnerId } from '../owner';
import { AppFailure, guard, type ActionResult } from '../result';
import { processUpload, sweepTmp, type PendingImage } from '../images';
import * as items from '../services/items';
import type { ItemInput } from '@/lib/validation';

function payload(form: FormData): ItemInput {
  const raw = form.get('payload');
  if (typeof raw !== 'string') throw new AppFailure('VALIDATION', 'ข้อมูลไม่ครบ');
  try { return JSON.parse(raw) as ItemInput; } catch { throw new AppFailure('VALIDATION', 'ข้อมูลไม่ถูกต้อง'); }
}

async function photoOf(form: FormData): Promise<PendingImage | null> {
  const f = form.get('photo');
  if (!(f instanceof File) || f.size === 0) return null;
  await sweepTmp();
  return processUpload(f);
}

const refresh = () => { revalidatePath('/wardrobe'); revalidatePath('/'); revalidatePath('/outfits'); revalidatePath('/settings/deleted'); };

/** @stories US-04, US-05, US-06 */
export async function createItemAction(form: FormData): Promise<ActionResult<{ id: number }>> {
  return guard('createItem', async () => {
    const owner = await getOwnerId(db);
    const input = payload(form);
    const r = await items.createItem(db, owner, input, await photoOf(form));
    refresh();
    return r;
  });
}

/** @stories US-10, US-05 */
export async function updateItemAction(id: number, form: FormData): Promise<ActionResult<{ id: number }>> {
  return guard('updateItem', async () => {
    const owner = await getOwnerId(db);
    const input = payload(form);
    const r = await items.updateItem(db, owner, id, input, { photo: await photoOf(form), removePhoto: form.get('removePhoto') === '1' });
    refresh();
    return r;
  });
}

/** @stories US-11 */
export async function softDeleteItemAction(id: number) {
  return guard('softDeleteItem', async () => { const r = await items.softDeleteItem(db, await getOwnerId(db), id); refresh(); return r; });
}
/** @stories US-11, US-21 */
export async function restoreItemAction(id: number) {
  return guard('restoreItem', async () => { const r = await items.restoreItem(db, await getOwnerId(db), id); refresh(); return r; });
}
/** @stories US-11 */
export async function purgeItemAction(id: number) {
  return guard('purgeItem', async () => { const r = await items.purgeItem(db, await getOwnerId(db), id); refresh(); return r; });
}
/** @stories US-04 */
export async function deleteTagAction(id: number) {
  return guard('deleteTag', async () => { const r = await items.deleteTag(db, await getOwnerId(db), id); refresh(); return r; });
}
