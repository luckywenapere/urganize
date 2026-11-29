import { NextRequest, NextResponse } from 'next/server';
import { requireUrgansAccess } from '@/app/api/_shared/urgans-access';
import { isPlaybooksEnabled, validateFeedbackInput } from '@/lib/playbooks';
import { recordPlaybookFeedback } from '@/lib/playbooks-server';

/**
 * POST /api/urgans/playbooks/feedback (#1448): a thumbs up or down on an answer that
 * used playbook cards. A thumbs up stores only the card ids. A thumbs down also
 * stores the question, the answer and the note, which the sheet told the person
 * the Urganize team will see, and waits in /admin/playbooks for review.
 */
export async function POST(request: NextRequest) {
  if (!isPlaybooksEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireUrgansAccess(request);
  if ('error' in auth) return auth.error;

  const parsed = validateFeedbackInput(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    await recordPlaybookFeedback(auth.adminClient, auth.user.id, parsed.value);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Could not send that. Try again.' }, { status: 500 });
  }
}
