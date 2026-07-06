import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { lineClient, replyText, downloadContent } from '@/lib/line';
import { updateItemStatus, listItems } from '@/lib/db';
import type { WebhookEvent } from '@line/bot-sdk';

export const runtime = 'nodejs';

/**
 * Verifies the x-line-signature header against the raw request body.
 * LINE signs every webhook request with your channel secret — this is
 * how you confirm a request actually came from LINE and not a spoofed caller.
 */
function verifySignature(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const hash = crypto
    .createHmac('sha256', process.env.LINE_CHANNEL_SECRET ?? '')
    .update(rawBody)
    .digest('base64');
  return hash === signature;
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-line-signature');

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const body = JSON.parse(rawBody) as { events: WebhookEvent[] };

  // LINE expects a fast 200 — handle events without blocking the response on slow work.
  await Promise.all(body.events.map(handleEvent));

  return NextResponse.json({ ok: true });
}

async function handleEvent(event: WebhookEvent) {
  try {
    if (event.type === 'message' && event.message.type === 'image') {
      // Staff sent a photo directly in chat. Pull the binary now — LINE's
      // hosted copy isn't permanent — then prompt them to finish details via LIFF.
      const buffer = await downloadContent(event.message.id);
      // TODO: upload `buffer` to your own storage (S3/GCS/R2) and keep the URL,
      // then pass it as a query param into the LIFF registration form.
      console.log(`Received photo, ${buffer.length} bytes`);

      const liffUrl = `https://liff.line.me/${process.env.NEXT_PUBLIC_LIFF_ID}?photoMsgId=${event.message.id}`;
      await replyText(
        event.replyToken,
        `Photo received. Tap below to add the brand, price and condition:\n${liffUrl}`
      );
      return;
    }

    if (event.type === 'postback') {
      // Rich menu buttons / quick replies send postback data like "action=sold&itemId=abc123"
      const params = new URLSearchParams(event.postback.data);
      const action = params.get('action');
      const itemId = params.get('itemId');

      if (action === 'sold' && itemId) {
        const updated = await updateItemStatus(itemId, 'sold');
        await replyText(
          event.replyToken,
          updated ? `Marked "${updated.productName}" as sold.` : 'Could not find that item.'
        );
        return;
      }

      if (action === 'transfer' && itemId) {
        const updated = await updateItemStatus(itemId, 'transferred');
        await replyText(
          event.replyToken,
          updated ? `Marked "${updated.productName}" as transferred.` : 'Could not find that item.'
        );
        return;
      }

      if (action === 'check_stock') {
        const items = await listItems({ status: 'in_stock' });
        await replyText(event.replyToken, `${items.length} items currently in stock across all stores.`);
        return;
      }
    }

    if (event.type === 'message' && event.message.type === 'text') {
      const liffUrl = `https://liff.line.me/${process.env.NEXT_PUBLIC_LIFF_ID}`;
      await replyText(
        event.replyToken,
        `To register a new item, tap "New Item" on the menu below, or open the form directly:\n${liffUrl}`
      );
    }
  } catch (err) {
    console.error('Webhook handler error:', err);
  }
}
