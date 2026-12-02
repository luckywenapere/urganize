import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '../_shared';
import {
  FEEDBACK_FEELS,
  FEEDBACK_HELPS,
  summarizeFeedback,
  type FeedbackFeel,
  type FeedbackHelp,
  type FeedbackRow,
} from '@/lib/feedback-form';

// The answers from the feedback form at /feedback (2026-12-02, #1481), for
// /admin/feedback. Every answer counts, ours included: the form is shared by
// hand, so there is no test traffic worth filtering out.

export const dynamic = 'force-dynamic';

type DbRow = {
  id: string;
  user_id: string | null;
  feel: string;
  main_use: string;
  best_for: string;
  better: string;
  help: string[] | null;
  contact: string;
  name: string;
  created_at: string;
};

export async function GET(req: NextRequest) {
  const adminResult = await verifyAdmin(req);
  if (!adminResult.ok) return adminResult.response;
  const db = adminResult.supabaseAdmin;

  const { data, error } = await db
    .from('product_feedback_answers')
    .select('id,user_id,feel,main_use,best_for,better,help,contact,name,created_at')
    .order('created_at', { ascending: false })
    .limit(2000);
  if (error) {
    return NextResponse.json({ error: error.message || 'Could not load feedback' }, { status: 500 });
  }

  const raw = (data ?? []) as DbRow[];
  const userIds = [...new Set(raw.map((row) => row.user_id).filter((id): id is string => Boolean(id)))];
  const emails = new Map<string, string>();
  for (let i = 0; i < userIds.length; i += 200) {
    const { data: chunk } = await db.from('profiles').select('id,email').in('id', userIds.slice(i, i + 200));
    for (const profile of (chunk ?? []) as Array<{ id: string; email: string | null }>) {
      if (profile.email) emails.set(profile.id, profile.email);
    }
  }

  const rows: FeedbackRow[] = raw
    .filter((row) => (FEEDBACK_FEELS as readonly string[]).includes(row.feel))
    .map((row) => ({
      id: row.id,
      userId: row.user_id,
      accountEmail: row.user_id ? emails.get(row.user_id) ?? null : null,
      feel: row.feel as FeedbackFeel,
      mainUse: row.main_use,
      bestFor: row.best_for,
      better: row.better,
      help: (row.help ?? []).filter((kind): kind is FeedbackHelp =>
        (FEEDBACK_HELPS as readonly string[]).includes(kind)
      ),
      contact: row.contact,
      name: row.name,
      createdAt: row.created_at,
    }));

  return NextResponse.json({ summary: summarizeFeedback(rows), rows });
}
