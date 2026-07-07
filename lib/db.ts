import { getPocketBase } from './pocketbase';
import { InventoryItem, InventoryItemInput, Status } from './schema';
import type { RecordModel } from 'pocketbase';

/**
 * Data lives in PocketBase now. Create a collection named "items" in your
 * PocketBase dashboard with these fields before running this:
 *
 *   category        text   (or select, matching CATEGORIES in lib/schema.ts)
 *   brand           text   (optional)
 *   productName     text
 *   price           number
 *   condition       text   (or select: S / A / B / C)
 *   store           text   (or select, matching STORES in lib/schema.ts)
 *   status          text   (or select: in_stock / sold)
 *   metalType       text   (optional, or select, matching METAL_TYPES)
 *   metalPurity     text   (optional)
 *   metalWeight     number (optional)
 *   gemstoneType    text   (optional, or select, matching GEMSTONE_TYPES)
 *   caratWeight     number (optional)
 *   gemstoneClarity text   (optional)
 *   gemstoneColor   text   (optional)
 *   certification   text   (optional)
 *   notes           text   (optional)
 *   lineUserId      text
 *   photoDataUrls   json   (optional — array of base64 previews; swap for a file field + real storage later)
 *
 * PocketBase already gives every record an `id` and a `created` timestamp,
 * so those aren't separate fields — see toInventoryItem() below.
 *
 * Recommended: leave the collection's List/View/Create/Update API rules
 * blank (superusers only) — this app authenticates as a superuser via
 * lib/pocketbase.ts, so nothing else needs public access to the collection.
 */
const COLLECTION = 'items';

function toInventoryItem(record: RecordModel): InventoryItem {
  return {
    id: record.id,
    category: record.category,
    brand: record.brand || undefined,
    productName: record.productName,
    price: record.price,
    condition: record.condition,
    store: record.store,
    status: record.status,
    metalType: record.metalType || undefined,
    metalPurity: record.metalPurity || undefined,
    metalWeight: record.metalWeight || undefined,
    gemstoneType: record.gemstoneType || undefined,
    caratWeight: record.caratWeight || undefined,
    gemstoneClarity: record.gemstoneClarity || undefined,
    gemstoneColor: record.gemstoneColor || undefined,
    certification: record.certification || undefined,
    notes: record.notes || undefined,
    lineUserId: record.lineUserId,
    photoDataUrls: record.photoDataUrls?.length ? record.photoDataUrls : undefined,
    registeredAt: record.created,
  };
}

export async function listItems(filter?: { store?: string; status?: Status }) {
  const pb = await getPocketBase();
  const parts: string[] = [];
  const params: Record<string, unknown> = {};

  if (filter?.store) {
    parts.push('store = {:store}');
    params.store = filter.store;
  }
  if (filter?.status) {
    parts.push('status = {:status}');
    params.status = filter.status;
  }

  const records = await pb.collection(COLLECTION).getFullList({
    filter: parts.length ? pb.filter(parts.join(' && '), params) : undefined,
    sort: '-created',
  });

  return records.map(toInventoryItem);
}

export async function getItem(id: string) {
  const pb = await getPocketBase();
  try {
    const record = await pb.collection(COLLECTION).getOne(id);
    return toInventoryItem(record);
  } catch {
    return null;
  }
}

export async function createItem(input: InventoryItemInput): Promise<InventoryItem> {
  const pb = await getPocketBase();
  const record = await pb.collection(COLLECTION).create({ ...input, status: 'in_stock' });
  return toInventoryItem(record);
}

export async function sellItem(id: string) {
  const pb = await getPocketBase();
  try {
    const record = await pb.collection(COLLECTION).update(id, { status: 'sold' });
    return toInventoryItem(record);
  } catch {
    return null;
  }
}

export async function transferItem(id: string, toStore: string) {
  const pb = await getPocketBase();
  try {
    const record = await pb.collection(COLLECTION).update(id, { store: toStore });
    return toInventoryItem(record);
  } catch {
    return null;
  }
}

export async function weeklySummary() {
  const items = await listItems();
  const sold = items.filter((i) => i.status === 'sold');
  const revenue = sold.reduce((sum, i) => sum + i.price, 0);
  return { totalItems: items.length, soldCount: sold.length, revenue };
}
