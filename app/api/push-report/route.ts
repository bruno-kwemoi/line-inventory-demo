import { NextResponse } from 'next/server';
import { weeklySummary } from '@/lib/db';
import { pushText } from '@/lib/line';

export const runtime = 'nodejs';

/**
 * Call this on a schedule (Vercel Cron, GitHub Actions cron, etc.) to push
 * a weekly summary to each owner's LINE account. Wire OWNER_LINE_USER_IDS
 * in env as a comma-separated list of userIds once you have them
 * (visible in the webhook payload's event.source.userId, or via LIFF profile).
 */
export async function POST() {
  const summary = await weeklySummary();
  const ownerIds = (process.env.OWNER_LINE_USER_IDS ?? '').split(',').filter(Boolean);

  if (ownerIds.length === 0) {
    return NextResponse.json({ error: 'No OWNER_LINE_USER_IDS configured' }, { status: 400 });
  }

  const text = `Weekly summary\n\nItems in system: ${summary.totalItems}\nSold this period: ${summary.soldCount}\nRevenue: ¥${summary.revenue.toLocaleString()}`;

  await Promise.all(ownerIds.map((id) => pushText(id, text)));

  return NextResponse.json({ ok: true, summary });
}
