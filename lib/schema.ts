import { z } from 'zod';

export const CONDITIONS = ['S', 'A', 'B', 'C'] as const;
export const STORES = ['Store A — Ginza', 'Store B — Omotesando', 'Store C — Shinjuku'] as const;

export const CATEGORIES = ['Ring', 'Necklace', 'Bracelet', 'Earrings', 'Watch', 'Loose Stone', 'Other'] as const;
export const METAL_TYPES = ['Gold', 'Platinum', 'Silver', 'Mixed / Other'] as const;
export const GEMSTONE_TYPES = ['Diamond', 'Ruby', 'Sapphire', 'Emerald', 'Pearl', 'Other'] as const;

// Max photos kept per item — a demo-scale cap, not a platform limit.
export const MAX_PHOTOS = 5;

export const inventoryItemSchema = z.object({
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Select a category' }) }),
  brand: z.string().optional(), // many pieces (loose stones, bespoke settings) have no brand
  productName: z.string().min(1, 'Enter the item name'),
  price: z
    .number({ invalid_type_error: 'Enter a price' })
    .int()
    .positive('Price must be greater than 0'),
  condition: z.enum(CONDITIONS, { errorMap: () => ({ message: 'Select a condition grade' }) }),
  store: z.enum(STORES, { errorMap: () => ({ message: 'Select a store' }) }),

  // Metal — relevant to nearly every category, including watch cases/bands.
  metalType: z.enum(METAL_TYPES).optional(),
  metalPurity: z.string().max(20).optional(), // free text: "18K", "PT950", "925", etc. — varies by metal
  metalWeight: z.number().positive().optional(), // grams

  // Gemstone — optional since not every piece is set with a stone.
  gemstoneType: z.enum(GEMSTONE_TYPES).optional(),
  caratWeight: z.number().positive().optional(),
  gemstoneClarity: z.string().max(20).optional(), // e.g. VS1, SI2 — free text, grading scale varies by stone
  gemstoneColor: z.string().max(20).optional(), // e.g. D, G, "pigeon blood red"

  certification: z.string().max(120).optional(), // GIA/AGS report number, hallmark stamp, etc.

  notes: z.string().max(280).optional(),
  lineUserId: z.string().min(1),
  photoDataUrls: z.array(z.string()).max(MAX_PHOTOS).optional(), // base64 previews captured client-side for the demo
});

export type InventoryItemInput = z.infer<typeof inventoryItemSchema>;

// A transfer changes an item's `store`, not its `status` — the item is still
// in stock, just at a different location. `status` only tracks whether it's
// sellable at all.
export const STATUS = ['in_stock', 'sold'] as const;
export type Status = (typeof STATUS)[number];

export interface InventoryItem extends InventoryItemInput {
  id: string;
  status: Status;
  registeredAt: string;
  registeredByName?: string;
}
