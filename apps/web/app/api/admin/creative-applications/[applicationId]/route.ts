import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/app/api/admin/_shared';
import { createAdminClient, flagOffResponse, isPitchingFeatureEnabled } from '@/app/api/curator/_shared';
import { buildCuratorJoinUrl } from '@/lib/tasks-server';
import { mintCuratorInvite } from '@/lib/curator-applications-server';
import { CREATIVE_APPLICATION_COLUMNS, toCreativeApplication } from '@/lib/creative-applications-admin';
import { CREATIVE_APPLICATIONS_TABLE } from '@/lib/creative-portal-server';

// POST /api/admin/creative-applications/<id>  { action: 'approve' | 'decline' }
//
// Approve mints the same single-use curator invite playlist owners get, so the
// join link, sign up and the portal frame are all reused. The join route sees
// the invite belongs to an approved creative application and writes the
// creative profile. A conditional update (where status = 'new') stops two
// admins approving twice; the loser's invite is turned off at once.
//
// Nothing is emailed: most creatives give a WhatsApp number, so the reply
// carries the link for the admin to send by hand.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ applicationId: string }> }) {
  if (!isPitchingFeatureEnabled()) return flagOffResponse();
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin.response;

  const { applicationId } = await context.params;
  if (!applicationId || !/^[0-9a-f-]{36}$/i.test(applicationId)) {
    return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  }
  const payload = (await request.json().catch(() => ({}))) as { action?: unknown };
  if (payload.action !== 'approve' && payload.action !== 'decline') {
    return NextResponse.json({ error: 'Choose approve or decline.' }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const client = supabaseUrl ? createAdminClient(supabaseUrl) : null;
  if (!client) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });

  const { data: found, error: loadError } = await client
    .from(CREATIVE_APPLICATIONS_TABLE)
    .select(CREATIVE_APPLICATION_COLUMNS)
    .eq('id', applicationId)
    .maybeSingle();
  if (loadError) return NextResponse.json({ error: loadError.message || 'Could not load it.' }, { status: 500 });
  if (!found) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  const status = String((found as Record<string, unknown>).status);
  if (status !== 'new') {
    return NextResponse.json({ error: status === 'approved' ? 'Already approved.' : 'Already declined.' }, { status: 409 });
  }

  const reviewedAt = new Date().toISOString();

  if (payload.action === 'decline') {
    const { data, error } = await client
      .from(CREATIVE_APPLICATIONS_TABLE)
      .update({ status: 'declined', reviewed_by: admin.userId, reviewed_at: reviewedAt })
      .eq('id', applicationId)
      .eq('status', 'new')
      .select(CREATIVE_APPLICATION_COLUMNS)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message || 'Could not decline.' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Someone already answered this one.' }, { status: 409 });
    return NextResponse.json({ application: toCreativeApplication(data as Record<string, unknown>) });
  }

  const invite = await mintCuratorInvite(client, admin.userId);
  if ('error' in invite) return NextResponse.json({ error: invite.error }, { status: 500 });
  const inviteUrl = buildCuratorJoinUrl(invite.code);

  const { data: updated, error: updateError } = await client
    .from(CREATIVE_APPLICATIONS_TABLE)
    .update({ status: 'approved', invite_id: invite.id, reviewed_by: admin.userId, reviewed_at: reviewedAt })
    .eq('id', applicationId)
    .eq('status', 'new')
    .select(CREATIVE_APPLICATION_COLUMNS)
    .maybeSingle();
  if (updateError || !updated) {
    await client.from('curator_invites').update({ revoked_at: reviewedAt }).eq('id', invite.id);
    return NextResponse.json(
      { error: updateError?.message || 'Someone already answered this one.' },
      { status: updateError ? 500 : 409 }
    );
  }

  return NextResponse.json({
    application: toCreativeApplication(updated as Record<string, unknown>, new Map([[invite.id, inviteUrl]])),
    inviteUrl,
  });
}
