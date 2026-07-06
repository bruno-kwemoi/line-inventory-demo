import { promises as fs } from 'fs';
import path from 'path';
import { InventoryItem, Status } from './schema';

/**
 * Two backends, same function signatures either way:
 *  - On Netlify (process.env.NETLIFY is set), uses Netlify Blobs — Netlify's
 *    functions have no writable filesystem, so a JSON file wouldn't persist there.
 *  - Locally (`npm run dev`), falls back to a JSON file on disk, same as before.
 *
 * This is still a single-blob/single-file store, fine for a demo. Move to a
 * real database (Postgres/Supabase/etc.) before this goes past that.
 */
const DB_PATH = path.join(process.cwd(), 'data', 'inventory.json');
const BLOB_KEY = 'inventory';

const useBlobs = Boolean(process.env.NETLIFY);

async function getBlobStore() {
  const { getStore } = await import('@netlify/blobs');
  return getStore('inventory-store');
}

async function readAll(): Promise<InventoryItem[]> {
  if (useBlobs) {
    const store = await getBlobStore();
    const data = await store.get(BLOB_KEY, { type: 'json' });
    return (data as InventoryItem[]) ?? [];
  }
  try {
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeAll(items: InventoryItem[]) {
  if (useBlobs) {
    const store = await getBlobStore();
    await store.setJSON(BLOB_KEY, items);
    return;
  }
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(items, null, 2), 'utf-8');
}

export async function listItems(filter?: { store?: string; status?: Status }) {
  const items = await readAll();
  return items.filter(
    (i) => (!filter?.store || i.store === filter.store) && (!filter?.status || i.status === filter.status)
  );
}

export async function createItem(item: InventoryItem) {
  const items = await readAll();
  items.unshift(item);
  await writeAll(items);
  return item;
}

export async function updateItemStatus(id: string, status: Status) {
  const items = await readAll();
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  items[idx].status = status;
  await writeAll(items);
  return items[idx];
}

export async function weeklySummary() {
  const items = await readAll();
  const sold = items.filter((i) => i.status === 'sold');
  const revenue = sold.reduce((sum, i) => sum + i.price, 0);
  return { totalItems: items.length, soldCount: sold.length, revenue };
}
