import { NextRequest, NextResponse } from 'next/server';
import { crmContext, readBody } from '../_shared';
import { runBox } from '@/lib/crm/server';
import { CRM_INPUT_MAX } from '@/lib/crm/read';

// POST /api/admin/crm/box { text } — the one box (#1485). A note is filed
// (or asks "which one?"), a pasted chat or email comes back as a tick list, a
// question is answered from the notes, and anything it will not save on its
// own goes to To check. See lib/crm/plan.ts for the rules.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const parsed = await readBody(request, CRM_INPUT_MAX * 2 + 1000);
  if (!parsed.ok) return parsed.response;
  const text = typeof parsed.body.text === 'string' ? parsed.body.text.trim() : '';
  if (!text) return NextResponse.json({ error: 'Write something first.' }, { status: 400 });

  try {
    const result = await runBox(auth.ctx.client, { text, author: auth.ctx.me, team: auth.ctx.team });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[crm] box failed', error);
    return NextResponse.json({ error: 'Could not save that. Nothing was changed.' }, { status: 500 });
  }
}
