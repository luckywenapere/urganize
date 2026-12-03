import { NextRequest, NextResponse } from 'next/server';
import {
  CREATIVE_KIND_LABELS,
  CREATIVE_REQUEST_CREATIVE_COLUMNS,
  isCreativeKind,
  parseDelivery,
  toCreativeRequestView,
} from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE, noticeToTeam } from '@/lib/creative-portal-server';
import { creativeFlagOff, isCreativeJobsEnabled, requireCreativeUser } from '../../../_shared';

// POST /api/curator/creative/requests/<id>/deliver  { note, links[] }
//
// Only the creative who holds a PAID job can deliver it, in a conditional
// update on status and creative. A job the team sent back for changes is paid
// again, so delivering a second time is the same call.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return creativeFlagOff();
  const auth = await requireCreativeUser(request);
  if ('error' in auth) return auth.error;
  const { adminClient, user } = auth;

  const { requestId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(requestId || '')) {
    return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const delivery = parseDelivery(body);
  if (!delivery.ok) return NextResponse.json({ error: delivery.error }, { status: 400 });

  const { data: updated, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({
      status: 'delivered',
      delivered_at: new Date().toISOString(),
      delivery_note: delivery.note,
      delivery_links: delivery.links,
      changes_note: null,
    })
    .eq('id', requestId)
    .eq('creative_user_id', user.id)
    .eq('status', 'paid')
    .select(`${CREATIVE_REQUEST_CREATIVE_COLUMNS},release_id,owner_user_id,created_by,creative_name`)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not send it. Try again.' }, { status: 500 });
  if (!updated) {
    return NextResponse.json({ error: 'This job is not waiting for your work.' }, { status: 409 });
  }

  const row = updated as Record<string, unknown>;
  const kind = isCreativeKind(row.kind) ? CREATIVE_KIND_LABELS[row.kind] : 'The work';
  await noticeToTeam(adminClient, row, {
    title: `${String(row.creative_name || 'Your creative')} delivered`,
    body: `${kind} for ${String(row.release_title || 'your rollout')} is ready. Look at it, then approve it or ask for changes.`,
    trigger: 'creative_job_delivered',
    dedupe: `${requestId}:${String(row.delivered_at)}`,
  });

  return NextResponse.json({ request: toCreativeRequestView(row, user.id) });
}
