import { NextRequest, NextResponse } from 'next/server';
import { bad, projectGate, readJson } from '../../../_shared';
import { INVITE_COLUMNS, newLinkToken, toInviteRow } from '@/lib/feedback/server';
import { isAudience, parseTitle } from '@/lib/feedback/rules';

const MAX_INVITES = 500;

/**
 * A personal link for one person. Their feedback carries their name, and the
 * page they open says so. If the project is still "only your team", sending
 * it opens it to people you invite: sending a link that does not play would
 * be a dead end.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');
  const name = parseTitle(body.name, 80);
  if (!name) return bad('Who is it for? Add a name.');
  const audience = isAudience(body.audience) ? body.audience : 'ar';
  const contact = parseTitle(body.contact, 160);

  const count = await gate.admin.from('feedback_invites').select('id', { count: 'exact', head: true }).eq('project_id', projectId);
  if ((count.count ?? 0) >= MAX_INVITES) return bad('This project has as many links as it can hold.');

  const { data, error } = await gate.admin
    .from('feedback_invites')
    .insert({ project_id: projectId, token: newLinkToken(), audience, recipient_name: name, recipient_contact: contact, created_by: gate.user.id })
    .select(INVITE_COLUMNS)
    .single();
  if (error || !data) return NextResponse.json({ error: 'Could not make the link.' }, { status: 500 });
  if (gate.project.access === 'team') {
    await gate.admin.from('feedback_projects').update({ access: 'invite' }).eq('id', projectId);
  }
  const invite = toInviteRow(data);
  return NextResponse.json({ invite: { id: invite.id, token: invite.token, name: invite.recipientName, audience: invite.audience } }, { status: 201 });
}
