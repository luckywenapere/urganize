import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, readBody } from '../../../_shared';
import { addNote, loadPerson } from '@/lib/crm/server';

// POST /api/admin/crm/people/[personId]/notes { body } — a note straight onto
// one person's history, from their page (#1485). No AI: they are already known.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ personId: string }> }) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 50_000);
  if (!parsed.ok) return parsed.response;
  const body = typeof parsed.body.body === 'string' ? parsed.body.body.trim() : '';
  if (!body) return NextResponse.json({ error: 'Write something first.' }, { status: 400 });
  if (!(await loadPerson(auth.ctx.client, personId))) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  await addNote(auth.ctx.client, { personId, authorUserId: auth.ctx.me.userId, body, source: 'typed' });
  return NextResponse.json({ ok: true });
}
