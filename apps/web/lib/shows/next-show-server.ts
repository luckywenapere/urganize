// The soonest show on the team, for the card on Home (#1623). Across every
// artist the person can see: a manager sees the roster's next show, a
// teammate scoped to one artist sees that artist's.

import type { Db } from '@/lib/supabase/database';
import { lagosToday } from '@/lib/next-records';
import { DEBRIEF_ASK_DAYS, daysBefore, needsDebrief } from './debrief';
import { tipForWeek } from './playbook';
import { factsFromDetails, dueDay } from './plan';
import { prepWeekIndex } from './questions';

export type NextShow = {
  id: string;
  artistId: string;
  artistName: string | null;
  title: string;
  showDate: string;
  venue: string | null;
  /** The first prep step still open, soonest first. */
  nextStep: { taskId: string; title: string; dueDate: string | null } | null;
  tip: string | null;
  /** The show has just happened and nobody has said how it went (#1678). */
  askDebrief: boolean;
};

type Row = Record<string, unknown>;

export async function findNextShow(
  admin: Db,
  input: { workspaceId: string; artistScope: string | null }
): Promise<NextShow | null> {
  const today = lagosToday();
  const justPlayed = await findShowToDebrief(admin, input, today);
  if (justPlayed) return justPlayed;
  let query = admin
    .from('projects')
    .select('id,artist_id,title,details')
    .eq('workspace_id', input.workspaceId)
    .eq('type', 'show')
    .in('status', ['idea', 'making'])
    .gte('details->>show_date', today)
    .order('details->>show_date', { ascending: true })
    .limit(1);
  if (input.artistScope) query = query.eq('artist_id', input.artistScope);
  const { data, error } = await query;
  if (error) {
    console.error('[shows] next show:', error.message);
    return null;
  }
  const row = ((data ?? []) as Row[])[0];
  if (!row) return null;
  const details = (row.details ?? {}) as Record<string, unknown>;
  const showDate = typeof details.show_date === 'string' ? details.show_date : null;
  if (!showDate) return null;

  const [artist, tasks] = await Promise.all([
    admin.from('artists').select('name').eq('id', String(row.artist_id)).maybeSingle(),
    admin
      .from('tasks')
      .select('id,title,due_date')
      .eq('workspace_id', input.workspaceId)
      .eq('record_id', String(row.id))
      .not('status', 'in', '(done,cancelled)')
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(1),
  ]);
  const step = ((tasks.data ?? []) as Row[])[0];
  const tip = tipForWeek(factsFromDetails(details), prepWeekIndex(showDate, today));
  return {
    id: String(row.id),
    artistId: String(row.artist_id),
    artistName: typeof artist.data?.name === 'string' ? artist.data.name : null,
    title: String(row.title ?? ''),
    showDate,
    venue: typeof details.venue === 'string' ? details.venue : null,
    nextStep: step
      ? { taskId: String(step.id), title: String(step.title), dueDate: dueDay((step.due_date as string | null) ?? null) }
      : null,
    tip: tip?.text ?? null,
    askDebrief: false,
  };
}

/** The most recent show of the last week with no debrief yet. It comes before
 *  the next show, because the answer is only fresh for a few days. */
async function findShowToDebrief(
  admin: Db,
  input: { workspaceId: string; artistScope: string | null },
  today: string
): Promise<NextShow | null> {
  let query = admin
    .from('projects')
    .select('id,artist_id,title,details')
    .eq('workspace_id', input.workspaceId)
    .eq('type', 'show')
    .in('status', ['idea', 'making'])
    .lt('details->>show_date', today)
    .gte('details->>show_date', daysBefore(today, DEBRIEF_ASK_DAYS))
    .order('details->>show_date', { ascending: false })
    .limit(10);
  if (input.artistScope) query = query.eq('artist_id', input.artistScope);
  const { data, error } = await query;
  if (error) {
    console.error('[shows] show to debrief:', error.message);
    return null;
  }
  const row = ((data ?? []) as Row[]).find((r) => needsDebrief((r.details ?? {}) as Row, today));
  if (!row) return null;
  const details = (row.details ?? {}) as Row;
  const artist = await admin.from('artists').select('name').eq('id', String(row.artist_id)).maybeSingle();
  return {
    id: String(row.id),
    artistId: String(row.artist_id),
    artistName: typeof artist.data?.name === 'string' ? artist.data.name : null,
    title: String(row.title ?? ''),
    showDate: String(details.show_date),
    venue: typeof details.venue === 'string' && details.venue.trim() ? details.venue.trim() : null,
    nextStep: null,
    tip: null,
    askDebrief: true,
  };
}
