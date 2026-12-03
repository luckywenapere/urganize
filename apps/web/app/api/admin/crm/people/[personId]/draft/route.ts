import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, noStore, readBody } from '../../../_shared';
import { draftFollowup } from '@/lib/crm/server';
import { isDraftChannel } from '@/lib/crm/draft';

// POST /api/admin/crm/people/[personId]/draft { channel: 'whatsapp' | 'email' }
// Writes a follow-up from their notes (#1485, mock crm-founder-view screen 4).
// Nothing is sent from here: the page shows it to copy.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type Params = { params: Promise<{ personId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 1_000);
  if (!parsed.ok) return parsed.response;
  const channel = isDraftChannel(parsed.body.channel) ? parsed.body.channel : 'whatsapp';
  const result = await draftFollowup(auth.ctx.client, { personId, channel, author: auth.ctx.me });
  return result.ok ? NextResponse.json({ message: result.message, noteCount: result.noteCount }, noStore) : NextResponse.json({ error: result.error }, { status: 422 });
}
