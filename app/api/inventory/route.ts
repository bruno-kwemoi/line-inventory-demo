import { NextRequest, NextResponse } from 'next/server';
import { inventoryItemSchema } from '@/lib/schema';
import { createItem, listItems } from '@/lib/db';
import { pushFlex } from '@/lib/line';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const store = req.nextUrl.searchParams.get('store') ?? undefined;
  const items = await listItems({ store });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = inventoryItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const item = await createItem(parsed.data);

  // Push an appraisal-ticket style confirmation card back into the chat the
  // item was registered from. This uses push quota, so keep it to one push
  // per registration rather than one per intermediate step.
  try {
    await pushFlex(item.lineUserId, `Registered: ${item.productName}`, buildTicketFlex(item));
  } catch (err) {
    // Don't fail the registration if the push fails (e.g. quota exhausted) —
    // the item is already saved; just log it.
    console.error('Push confirmation failed:', err);
  }

  return NextResponse.json({ item }, { status: 201 });
}

function buildTicketFlex(item: {
  productName: string;
  category: string;
  brand?: string;
  price: number;
  condition: string;
  store: string;
  metalType?: string;
  metalPurity?: string;
  metalWeight?: number;
  gemstoneType?: string;
  caratWeight?: number;
  gemstoneClarity?: string;
  gemstoneColor?: string;
  certification?: string;
  id: string;
}) {
  const detailRows: Array<{ label: string; value: string }> = [
    { label: 'Price', value: `¥${item.price.toLocaleString()}` },
    { label: 'Grade', value: item.condition },
    { label: 'Store', value: item.store },
  ];

  if (item.metalType || item.metalPurity) {
    detailRows.push({ label: 'Metal', value: [item.metalType, item.metalPurity].filter(Boolean).join(' ') });
  }
  if (item.metalWeight) {
    detailRows.push({ label: 'Weight', value: `${item.metalWeight} g` });
  }
  if (item.gemstoneType) {
    detailRows.push({
      label: 'Gemstone',
      value: [item.gemstoneType, item.caratWeight ? `${item.caratWeight}ct` : null].filter(Boolean).join(' '),
    });
  }
  if (item.gemstoneClarity || item.gemstoneColor) {
    detailRows.push({ label: 'Clarity / Color', value: [item.gemstoneClarity, item.gemstoneColor].filter(Boolean).join(' / ') });
  }
  if (item.certification) {
    detailRows.push({ label: 'Certification', value: item.certification });
  }

  return {
    type: 'bubble',
    size: 'kilo',
    body: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: '#16140F',
      paddingAll: '20px',
      contents: [
        { type: 'text', text: 'REGISTERED', size: 'xs', color: '#B08D57', weight: 'bold' },
        { type: 'text', text: item.productName, size: 'lg', color: '#EFE8DA', weight: 'bold', margin: 'sm', wrap: true },
        {
          type: 'text',
          text: [item.category, item.brand].filter(Boolean).join(' · '),
          size: 'sm',
          color: '#A69C89',
          margin: 'xs',
        },
        { type: 'separator', margin: 'md', color: '#2E2A22' },
        ...detailRows.map((row, i) => ({
          type: 'box',
          layout: 'horizontal',
          margin: i === 0 ? 'md' : 'sm',
          contents: [
            { type: 'text', text: row.label, size: 'sm', color: '#A69C89', flex: 1 },
            { type: 'text', text: row.value, size: 'sm', color: '#EFE8DA', align: 'end', wrap: true },
          ],
        })),
      ],
    },
  };
}
