import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/tasks-server';
import { parseAdminEmails } from '@/app/api/admin/_shared';
import { loadCrmTeam, loadOpenFollowups } from '@/lib/crm/server';
import { isLagosWeekday, lagosToday, reminderFor } from '@/lib/crm/views';
import { sendPushToUsers } from '@/lib/push-server';

// The CRM's 8am reminder (#1485), run by Supabase pg_cron at 07:00 UTC on
// weekdays (migration 20261203120000_team_crm.sql). One push per person with
// follow-ups due, none for anyone with nothing due, at most once a day
// (crm_reminders_sent is the lock). Free: web push and FCM, no SMS.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  if ((request.headers.get('authorization') || '') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const client = supabaseUrl ? createAdminClient(supabaseUrl) : null;
  if (!client) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });

  const now = new Date();
  if (!isLagosWeekday(now)) return NextResponse.json({ ok: true, skipped: 'weekend' });
  const today = lagosToday(now);

  const [team, followups] = await Promise.all([loadCrmTeam(client, parseAdminEmails()), loadOpenFollowups(client)]);
  const personIds = Array.from(new Set(followups.map((row) => row.personId)));
  const { data } = personIds.length ? await client.from('crm_people').select('id, name').in('id', personIds) : { data: [] };
  const names = new Map(((data || []) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));

  let sent = 0;
  for (const member of team) {
    const reminder = reminderFor(followups, member.userId, today, (id) => names.get(id) || '');
    if (!reminder) continue;
    const lock = await client.from('crm_reminders_sent').insert({ user_id: member.userId, sent_on: today, due_count: reminder.count });
    if (lock.error) continue; // already sent today
    await sendPushToUsers(client, [member.userId], { title: reminder.title, body: reminder.body, url: '/admin/crm', tag: `crm-reminder-${today}` });
    sent += 1;
  }
  return NextResponse.json({ ok: true, sent });
}
