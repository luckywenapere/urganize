// The Monday show push (#1661). Rides the daily cron; does nothing on other
// days. For every show still coming, each person with prep steps due this
// week gets one push naming the show and those steps. Never throws.

import type { Db } from '@/lib/supabase/database';
import { projectHref } from '@/lib/artist-page';
import { sendPushToUsers } from '@/lib/push-server';
import { dueDay } from './plan';
import { isShowPlanTask, isWeeklyReminderDay, lagosDay, stepsThisWeek, weekOf, weeklyMessage, weeklyTag, type WeeklyStep } from './weekly';

export type ShowWeeklyResult = { skipped: 'not_monday' } | { shows: number; pushes: number } | { error: string };

type Row = Record<string, unknown>;

export async function runShowWeeklyPush(admin: Db, now: Date = new Date()): Promise<ShowWeeklyResult> {
  try {
    if (!isWeeklyReminderDay(now)) return { skipped: 'not_monday' };
    const today = lagosDay(now);
    const { end } = weekOf(today);

    const { data: showRows, error } = await admin
      .from('projects')
      .select('id,artist_id,workspace_id,title,details')
      .eq('type', 'show')
      .in('status', ['idea', 'making'])
      .gte('details->>show_date', today);
    if (error) return { error: error.message };
    const shows = (showRows ?? []) as Row[];
    if (shows.length === 0) return { shows: 0, pushes: 0 };

    const { data: taskRows, error: taskError } = await admin
      .from('tasks')
      .select('record_id,title,due_date,assigned_to_user_id,metadata')
      .in('record_id', shows.map((s) => String(s.id)))
      .not('status', 'in', '(done,cancelled)')
      .not('due_date', 'is', null)
      .lte('due_date', `${end}T23:59:59+01:00`);
    if (taskError) return { error: taskError.message };

    const stepsByShow = new Map<string, WeeklyStep[]>();
    for (const row of (taskRows ?? []) as Row[]) {
      if (!isShowPlanTask(row.metadata)) continue;
      const day = dueDay((row.due_date as string | null) ?? null);
      if (!day) continue;
      const key = String(row.record_id);
      stepsByShow.set(key, [
        ...(stepsByShow.get(key) ?? []),
        { title: String(row.title ?? ''), dueDay: day, assigneeId: (row.assigned_to_user_id as string | null) ?? null },
      ]);
    }

    let pushes = 0;
    for (const show of shows) {
      const details = (show.details ?? {}) as Row;
      const showDate = typeof details.show_date === 'string' ? details.show_date : null;
      if (!showDate) continue;
      const venue = typeof details.venue === 'string' && details.venue.trim() ? details.venue.trim() : String(show.title ?? 'your show');
      const weekly = { id: String(show.id), artistId: String(show.artist_id), venue, showDate };
      const byPerson = stepsThisWeek(weekly, stepsByShow.get(weekly.id) ?? [], today);
      for (const [userId, steps] of byPerson) {
        const message = weeklyMessage(weekly, steps, today);
        const sent = await sendPushToUsers(admin, [userId], {
          ...message,
          url: projectHref(weekly.artistId, weekly.id),
          tag: weeklyTag(weekly.id, today),
        });
        pushes += sent.sent;
      }
    }
    return { shows: shows.length, pushes };
  } catch (error) {
    console.error('[shows] weekly push failed:', error);
    return { error: error instanceof Error ? error.message : 'failed' };
  }
}
