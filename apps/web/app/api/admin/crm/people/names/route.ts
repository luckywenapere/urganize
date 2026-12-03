import { NextRequest, NextResponse } from 'next/server';
import { crmContext, noStore } from '../../_shared';

// GET /api/admin/crm/people/names — every person's id and name, for the
// "Introduced by" picker in Edit (#1485).

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.ctx.client.from('crm_people').select('id, name, company_id').order('name', { ascending: true }).limit(5000);
  if (error) return NextResponse.json({ error: 'Could not load people.' }, { status: 500 });
  return NextResponse.json({ people: (data || []).map((row) => ({ id: row.id, name: row.name })) }, noStore);
}
