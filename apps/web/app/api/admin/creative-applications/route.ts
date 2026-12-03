import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '@/app/api/admin/_shared';
import { createAdminClient, flagOffResponse, isPitchingFeatureEnabled } from '@/app/api/curator/_shared';
import { buildCuratorJoinUrl } from '@/lib/tasks-server';
import { CREATIVE_APPLICATION_COLUMNS, toCreativeApplication } from '@/lib/creative-applications-admin';
import { CREATIVE_APPLICATIONS_TABLE } from '@/lib/creative-portal-server';

// GET /api/admin/creative-applications — every creative application, newest
// first, with the join link for approved ones so it can be copied again for
// WhatsApp. verifyAdmin plus the pitching flag, like curator applications.

export const dynamic = 'force-dynamic';

const LIST_LIMIT = 300;

export async function GET(request: NextRequest) {
  if (!isPitchingFeatureEnabled()) return flagOffResponse();
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin.response;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const client = supabaseUrl ? createAdminClient(supabaseUrl) : null;
  if (!client) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });

  const { data, error } = await client
    .from(CREATIVE_APPLICATIONS_TABLE)
    .select(CREATIVE_APPLICATION_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT);
  if (error) return NextResponse.json({ error: error.message || 'Could not load the applications.' }, { status: 500 });

  const rows = (data || []) as Array<Record<string, unknown>>;
  const inviteIds = Array.from(new Set(rows.map((row) => String(row.invite_id || '')).filter(Boolean)));
  const urls = new Map<string, string>();
  if (inviteIds.length) {
    const { data: invites } = await client.from('curator_invites').select('id,code').in('id', inviteIds);
    for (const invite of (invites || []) as Array<Record<string, unknown>>) {
      urls.set(String(invite.id), buildCuratorJoinUrl(String(invite.code || '')));
    }
  }
  return NextResponse.json(
    { applications: rows.map((row) => toCreativeApplication(row, urls)) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
