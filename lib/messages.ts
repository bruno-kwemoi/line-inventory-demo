import { STORES, InventoryItem } from './schema';

// LINE flex carousels support up to 12 bubbles; capped a little below that
// as a safety margin rather than relying on the exact platform limit.
const MAX_CAROUSEL_ITEMS = 10;
// Quick Reply button labels are capped at 20 characters by LINE.
const MAX_LABEL_LENGTH = 20;

export function mainMenuMessage() {
  return {
    type: 'text',
    text: 'What would you like to do?',
    quickReply: {
      items: [
        {
          type: 'action',
          action: {
            type: 'uri',
            label: '📷 New Item',
            uri: `https://liff.line.me/${process.env.NEXT_PUBLIC_LIFF_ID}`,
          },
        },
        {
          type: 'action',
          action: {
            type: 'postback',
            label: '📦 Inventory',
            data: 'action=pick_store',
            displayText: 'Inventory',
          },
        },
      ],
    },
  };
}

/**
 * A text message with one Quick Reply button per store, optionally
 * excluding one (e.g. an item's current store when picking a transfer
 * destination). `extra` params are carried through to the postback data
 * so the next step (e.g. which itemId this concerns) isn't lost.
 */
export function storeQuickReply(text: string, actionName: string, extra: Record<string, string> = {}, excludeStore?: string) {
  const stores = STORES.filter((s) => s !== excludeStore);
  return {
    type: 'text',
    text,
    quickReply: {
      items: stores.map((store) => ({
        type: 'action',
        action: {
          type: 'postback',
          label: store.slice(0, MAX_LABEL_LENGTH),
          data: new URLSearchParams({ action: actionName, store, ...extra }).toString(),
          displayText: store,
        },
      })),
    },
  };
}

export function itemCarousel(items: InventoryItem[]) {
  const shown = items.slice(0, MAX_CAROUSEL_ITEMS);
  return {
    type: 'flex',
    altText: `${items.length} item${items.length === 1 ? '' : 's'} in stock`,
    contents: {
      type: 'carousel',
      contents: shown.map((item) => ({
        type: 'bubble',
        size: 'kilo',
        body: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#16140F',
          paddingAll: '16px',
          contents: [
            { type: 'text', text: [item.category, item.brand].filter(Boolean).join(' · '), size: 'xs', color: '#B08D57', weight: 'bold' },
            {
              type: 'text',
              text: item.productName,
              size: 'md',
              color: '#EFE8DA',
              weight: 'bold',
              wrap: true,
              margin: 'xs',
            },
            {
              type: 'text',
              text: `¥${item.price.toLocaleString()} · Grade ${item.condition}`,
              size: 'xs',
              color: '#A69C89',
              margin: 'sm',
            },
            ...(item.metalType || item.gemstoneType
              ? [
                  {
                    type: 'text',
                    text: [
                      item.metalType && [item.metalType, item.metalPurity].filter(Boolean).join(' '),
                      item.gemstoneType && [item.gemstoneType, item.caratWeight ? `${item.caratWeight}ct` : null].filter(Boolean).join(' '),
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    size: 'xs',
                    color: '#A69C89',
                    wrap: true,
                  },
                ]
              : []),
            { type: 'text', text: item.store, size: 'xs', color: '#A69C89', wrap: true },
          ],
        },
        footer: {
          type: 'box',
          layout: 'horizontal',
          spacing: 'sm',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: '#6E2A2A',
              height: 'sm',
              action: {
                type: 'postback',
                label: 'Sold',
                data: `action=sold&itemId=${item.id}`,
                displayText: `Sold: ${item.productName}`,
              },
            },
            {
              type: 'button',
              style: 'secondary',
              height: 'sm',
              action: {
                type: 'postback',
                label: 'Transfer',
                data: `action=transfer_pick&itemId=${item.id}`,
                displayText: `Transfer: ${item.productName}`,
              },
            },
          ],
        },
      })),
    },
  };
}
