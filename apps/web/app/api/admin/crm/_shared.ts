import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseAdminEmails, verifyAdmin } from '../_shared';
import { loadCrmTeam, type CrmTeamMember } from '@/lib/crm/server';

// Shared by every /api/admin/crm/* route (#1485). verifyAdmin (ADMIN_EMAILS)
// first, then the team: everyone with Admin access who has an account. The
// CRM is internal, so there is no flag.

export type CrmContext = { client: SupabaseClient; me: CrmTeamMember; team: CrmTeamMember[] };

export async function crmContext(request: NextRequest): Promise<{ ok: true; ctx: CrmContext } | { ok: false; response: NextResponse }> {
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin;
  const client = admin.supabaseAdmin;
  const team = await loadCrmTeam(client, parseAdminEmails());
  const me =
    team.find((member) => member.userId === admin.userId) ||
    ({ userId: admin.userId, name: admin.email.split('@')[0], email: admin.email } satisfies CrmTeamMember);
  return { ok: true, ctx: { client, me, team: team.some((member) => member.userId === me.userId) ? team : [...team, me] } };
}

/** The body as JSON, or a response to send back when it is too big or not JSON. */
export async function readBody(request: NextRequest, maxBytes: number): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  const text = await request.text().catch(() => '');
  if (text.length > maxBytes) return { ok: false, response: NextResponse.json({ error: 'Too much was sent.' }, { status: 413 }) };
  try {
    const body = JSON.parse(text || '{}');
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Error('shape');
    return { ok: true, body: body as Record<string, unknown> };
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'That was not readable.' }, { status: 400 }) };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);

export const noStore = { headers: { 'Cache-Control': 'no-store' } };
