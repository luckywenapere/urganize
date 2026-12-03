import { NextRequest, NextResponse } from 'next/server';
import { getNeonClient, internalAccountEmails, parseAdminEmails } from '../_shared';
import { crmContext, noStore } from './_shared';
import { loadDismissedPairs, loadOpenFollowups, loadPeople, readRoundAndRate, syncFeedback, syncLinkedTeams, syncNewSignups, syncWaitlist, type NeonSql } from '@/lib/crm/server';
import { findDuplicates, lagosToday } from '@/lib/crm/views';

// GET /api/admin/crm — everything the CRM home, board, people list and Today
// need in one read (#1485). Opening it also links leads to their teams and
// moves them to Trial or Paying (a few at a time, see syncLinkedTeams), and
// adds new sign-ups as New leads (syncNewSignups), and new waitlist people and
// feedback answers (syncWaitlist, syncFeedback).

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { client, me, team } = auth.ctx;

  try {
    const internal = internalAccountEmails();
    // The founder is the first Admin email with an account; a feedback answer
    // asking for a call becomes their follow-up.
    const founder = parseAdminEmails().map((email) => team.find((member) => member.email === email)).find(Boolean) || me;
    await syncNewSignups(client, internal);
    await syncWaitlist(client, getNeonClient() as unknown as NeonSql | null, internal);
    await syncFeedback(client, founder.userId, internal);
    let people = await loadPeople(client);
    const moved = await syncLinkedTeams(client, people, internal);
    if (moved) people = await loadPeople(client);

    const [followups, saves, inbox, dismissed, money] = await Promise.all([
      loadOpenFollowups(client),
      client.from('crm_saves').select('id, author_user_id, source, headline, changes, created_at').is('undone_at', null).order('created_at', { ascending: false }).limit(12),
      client.from('crm_inbox').select('id', { count: 'exact', head: true }).is('resolved_at', null),
      loadDismissedPairs(client),
      readRoundAndRate(client),
    ]);

    const byId = new Map(people.map((person) => [person.id, person.name]));
    const recent = ((saves.data || []) as Array<{ id: string; author_user_id: string; source: string; headline: string; changes: { notes?: string[]; createdPeople?: string[]; before?: Array<{ personId: string }> }; created_at: string }>).map((row) => {
      const ids = [...(row.changes.createdPeople || []), ...(row.changes.before || []).map((entry) => entry.personId)];
      return {
        id: row.id,
        authorUserId: row.author_user_id,
        source: row.source,
        headline: row.headline,
        createdAt: row.created_at,
        people: ids.map((id) => ({ id, name: byId.get(id) || null })).filter((entry) => entry.name),
      };
    });

    const duplicates = findDuplicates(people, dismissed).length;
    return NextResponse.json(
      {
        me: me.userId,
        team: team.map(({ userId, name }) => ({ userId, name })),
        today: lagosToday(),
        people,
        followups,
        recent,
        toCheck: (inbox.count || 0) + duplicates,
        ...money,
      },
      noStore
    );
  } catch (error) {
    console.error('[crm] overview failed', error);
    return NextResponse.json({ error: 'Could not load the CRM. Has the CRM migration been applied?' }, { status: 500 });
  }
}
