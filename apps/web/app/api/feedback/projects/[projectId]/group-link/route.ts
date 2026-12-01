import { NextRequest, NextResponse } from 'next/server';
import { projectGate } from '../../../_shared';
import { newLinkToken } from '@/lib/feedback/server';

/** A fresh group link. The old one stops playing at once; what came in through it stays. */
export async function POST(request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const token = newLinkToken();
  const { error } = await gate.admin.from('feedback_projects').update({ group_token: token }).eq('id', projectId);
  if (error) return NextResponse.json({ error: 'Could not make a new link.' }, { status: 500 });
  return NextResponse.json({ groupToken: token });
}
