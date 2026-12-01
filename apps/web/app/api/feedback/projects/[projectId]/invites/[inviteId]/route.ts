import { NextRequest, NextResponse } from 'next/server';
import { projectGate } from '../../../../_shared';

/** Turn one person's link off. What they already said stays. */
export async function DELETE(request: NextRequest, context: { params: Promise<{ projectId: string; inviteId: string }> }) {
  const { projectId, inviteId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const { error } = await gate.admin
    .from('feedback_invites')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', inviteId)
    .eq('project_id', projectId)
    .is('revoked_at', null);
  if (error) return NextResponse.json({ error: 'Could not turn that link off.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
