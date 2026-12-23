// The morning-after push (#1678). Rides the daily cron (about 09:00 Lagos):
// every show whose day was yesterday and has no debrief yet gets one push to
// the person who made it and everyone with a prep step on it. Never throws.

import type { Db } from '@/lib/supabase/database';
import { projectHref } from '@/lib/artist-page';
import { sendPushToUsers } from '@/lib/push-server';
import { daysBefore, debriefPush, debriefTag, isDebriefMood } from './debrief';
import { lagosDay } from './weekly';

export type ShowDebriefResult = { shows: number; pushes: number } | { error: string };

type Row = Record<string, unknown>;

export async function runShowDebriefPush(admin: Db, now: Date = new Date()): Promise<ShowDebriefResult> {
  try {
    const yesterday = daysBefore(lagosDay(now), 1);
    const { data, error } = await admin
      .from('projects')
      .select('id,artist_id,title,details,created_by')
      .eq('type', 'show')
      .neq('status', 'dropped')
      .eq('details->>show_date', yesterday);
    if (error) return { error: error.message };
    const shows = ((data ?? []) as Row[]).filter((show) => !isDebriefMood(((show.details ?? {}) as Row).debrief_mood));
    if (shows.length === 0) return { shows: 0, pushes: 0 };

    const { data: taskRows, error: taskError } = await admin
      .from('tasks')
      .select('record_id,assigned_to_user_id')
      .in('record_id', shows.map((s) => String(s.id)))
      .not('assigned_to_user_id', 'is', null);
    if (taskError) return { error: taskError.message };

    let pushes = 0;
    for (const show of shows) {
      const details = (show.details ?? {}) as Row;
      const venue = typeof details.venue === 'string' && details.venue.trim() ? details.venue.trim() : null;
      const people = new Set<string>();
      if (typeof show.created_by === 'string') people.add(show.created_by);
      for (const row of (taskRows ?? []) as Row[]) {
        if (row.record_id === show.id && typeof row.assigned_to_user_id === 'string') people.add(row.assigned_to_user_id);
      }
      if (people.size === 0) continue;
      const sent = await sendPushToUsers(admin, [...people], {
        ...debriefPush(venue),
        url: projectHref(String(show.artist_id), String(show.id)),
        tag: debriefTag(String(show.id)),
      });
      pushes += sent.sent;
    }
    return { shows: shows.length, pushes };
  } catch (error) {
    console.error('[shows] debrief push failed:', error);
    return { error: error instanceof Error ? error.message : 'failed' };
  }
}
