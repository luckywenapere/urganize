import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid } from '../../../_shared';
import { undoSave } from '@/lib/crm/server';

// POST /api/admin/crm/saves/[saveId]/undo — puts a save back (#1485). Anyone
// on the team may undo anyone's save; the save remembers who undid it.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ saveId: string }> }) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { saveId } = await params;
  if (!isUuid(saveId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const result = await undoSave(auth.ctx.client, saveId, auth.ctx.me.userId);
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 409 });
}
