import { NextRequest, NextResponse } from 'next/server';
import { requireUrgansAccess } from '@/app/api/_shared/urgans-access';
import { isPlaybooksEnabled } from '@/lib/playbooks';
import { loadLivePlaybookCard } from '@/lib/playbooks-server';

/**
 * GET /api/urgans/playbooks/cards/[cardId] (#1448): one live playbook card, for the
 * sheet that opens when someone taps a card under an answer. Anyone who may
 * use UrgAns may read a live card; drafts and archived cards are never shown.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ cardId: string }> }) {
  if (!isPlaybooksEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireUrgansAccess(request);
  if ('error' in auth) return auth.error;

  const { cardId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(cardId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  try {
    const card = await loadLivePlaybookCard(auth.adminClient, cardId);
    if (!card) return NextResponse.json({ error: 'This card is no longer in the playbook.' }, { status: 404 });
    return NextResponse.json({ card }, { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch {
    return NextResponse.json({ error: 'Could not open this card.' }, { status: 500 });
  }
}
