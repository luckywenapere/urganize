import { NextRequest, NextResponse } from 'next/server';
import { internalAccountEmails } from '../../_shared';
import { crmContext, noStore } from '../_shared';
import { bringInAppUsers } from '@/lib/crm/server';

// /api/admin/crm/app-users (#1485, approved 3 Dec 2026). GET counts who the
// button would add, by stage. POST adds them as one undoable save and links
// the people already in the CRM. Nothing is sent to anyone.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  try {
    const { preview } = await bringInAppUsers(auth.ctx.client, internalAccountEmails(), null);
    return NextResponse.json({ preview }, noStore);
  } catch (error) {
    console.error('[crm] app users preview failed', error);
    return NextResponse.json({ error: 'Could not count app users.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  try {
    const result = await bringInAppUsers(auth.ctx.client, internalAccountEmails(), auth.ctx.me);
    return NextResponse.json(result, noStore);
  } catch (error) {
    console.error('[crm] app users import failed', error);
    return NextResponse.json({ error: 'Could not add app users. Nothing or part was saved; check the list and try again.' }, { status: 500 });
  }
}
