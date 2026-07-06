import { z } from 'zod';

export const CONDITIONS = ['S', 'A', 'B', 'C'] as const;
export const STORES = ['Store A — Ginza', 'Store B — Omotesando', 'Store C — Shinjuku'] as const;

export const inventoryItemSchema = z.object({
  brand: z.string().min(1, 'Select a brand'),
  productName: z.string().min(1, 'Enter the item name'),
  price: z
    .number({ invalid_type_error: 'Enter a price' })
    .int()
    .positive('Price must be greater than 0'),
  condition: z.enum(CONDITIONS, { errorMap: () => ({ message: 'Select a condition grade' }) }),
  store: z.enum(STORES, { errorMap: () => ({ message: 'Select a store' }) }),
  notes: z.string().max(280).optional(),
  lineUserId: z.string().min(1),
  photoDataUrl: z.string().optional(), // base64 preview captured client-side for the demo
});

export type InventoryItemInput = z.infer<typeof inventoryItemSchema>;

export const STATUS = ['in_stock', 'transferred', 'sold'] as const;
export type Status = (typeof STATUS)[number];

export interface InventoryItem extends InventoryItemInput {
  id: string;
  status: Status;
  registeredAt: string;
  registeredByName?: string;
}
