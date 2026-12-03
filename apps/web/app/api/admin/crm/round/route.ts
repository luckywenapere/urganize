import { NextRequest, NextResponse } from 'next/server';
import { crmContext, readBody } from '../_shared';
import { saveRound } from '@/lib/crm/server';
import { readRound } from '@/lib/crm/views';

// PUT /api/admin/crm/round { label, targetUsd } — the round the Investors
// board counts against (#1485). The naira rate is Runway's, not this.

export const dynamic = 'force-dynamic';

export async function PUT(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const parsed = await readBody(request, 1_000);
  if (!parsed.ok) return parsed.response;
  const round = readRound({ label: parsed.body.label, targetUsd: Number(parsed.body.targetUsd) });
  const ok = await saveRound(auth.ctx.client, round);
  return ok ? NextResponse.json({ round }) : NextResponse.json({ error: 'Could not save the round.' }, { status: 500 });
}
