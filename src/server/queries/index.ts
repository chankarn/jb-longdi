import 'server-only';
// Read side for server components (SA_BLUEPRINT §4 "Queries"): app db + current owner.
import { db } from '@/db';
import { getOwnerId } from '../owner';
import * as catalog from '../services/catalog';
import * as items from '../services/items';
import * as colors from '../services/colors';
import type { ItemFilter } from '@/features/wardrobe/filter';

const owner = () => getOwnerId(db);
export const getCatalog = async () => catalog.getCatalog(db, await owner());
export const listItems = async (f: ItemFilter) => items.listItems(db, await owner(), f);
export const listAllItems = async () => items.listItems(db, await owner(), { cat: [], style: [], color: [], tag: [], q: '' });
export const getItem = async (id: number) => items.getItem(db, await owner(), id);
export const listDeletedItems = async () => { const o = await owner(); const list = await items.listDeletedItems(db, o); const n = await items.outfitCounts(db, list.map((i) => i.id)); return list.map((i) => ({ ...i, outfitCount: n.get(i.id) ?? 0 })); };
export const listTags = async () => (await items.listTags(db, await owner())).map((t) => t.name);
export const getProfile = async () => colors.getProfile(db, await owner());

import * as outfitsSvc from '../services/outfits';
export const listOutfits = async (tag?: string) => outfitsSvc.listOutfits(db, await owner(), { tag });
export const getOutfit = async (id: number) => outfitsSvc.getOutfit(db, await owner(), id);

import * as statsSvc from '../services/stats';
export const getStats = async () => statsSvc.getStats(db, await owner());
