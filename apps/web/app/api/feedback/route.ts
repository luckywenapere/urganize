import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, getAuthenticatedUser } from '@/app/api/_shared/auth';
import { requestIp } from '@/lib/curator-applications-server';
import { sendEmail } from '@/lib/email';
import { feedbackAlert, parseFeedbackInput, type FeedbackRow } from '@/lib/feedback-form';

// POST /api/feedback (2026-12-02, #1481): the public feedback form at
// /feedback. Open to anyone, signed in or not, so it is an open route: it
// never goes through the paywall, and a walled or signed-out person can
// still tell us what they think. Rules: lib/feedback-form.ts.
//
// A signed-in sender is recognised from the usual Bearer token; a bad or
// missing token just means "not signed in", never an error.

export const dynamic = 'force-dynamic';

const TABLE = 'product_feedback_answers';
const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_IP_PER_HOUR = 5;

function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY || 'urganize-feedback';
  return createHash('sha256').update(`${salt}:feedback:${ip}`).digest('hex');
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  let userId: string | null = null;
  let accountEmail: string | null = null;
  if (request.headers.get('authorization')?.startsWith('Bearer ')) {
    const auth = await getAuthenticatedUser(request);
    if (!('error' in auth) || !auth.error) {
      userId = auth.user?.id ?? null;
      accountEmail = auth.user?.email ?? null;
    }
  }

  const parsed = parseFeedbackInput(body, { signedIn: userId !== null });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });
  }
  // A bot filled the hidden field: tell it it worked, save nothing.
  if (parsed.spam) return NextResponse.json({ ok: true }, { status: 201 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const client = supabaseUrl ? createAdminClient(supabaseUrl) : null;
  if (!client) {
    return NextResponse.json({ error: 'We could not save your answers right now. Please try again later.' }, { status: 500 });
  }

  const ipHash = hashIp(requestIp(request.headers));
  if (ipHash) {
    const { count } = await client
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', new Date(Date.now() - HOUR_MS).toISOString());
    if ((count ?? 0) >= MAX_PER_IP_PER_HOUR) {
      return NextResponse.json(
        { error: 'We already have a few answers from you. Please try again in an hour.' },
        { status: 429 }
      );
    }
  }

  const answer = parsed.value;
  const { data, error } = await client
    .from(TABLE)
    .insert({
      user_id: userId,
      feel: answer.feel,
      main_use: answer.mainUse,
      best_for: answer.bestFor,
      better: answer.better,
      help: answer.help,
      contact: answer.contact,
      name: answer.name,
      ip_hash: ipHash,
    })
    .select('id,created_at')
    .single();
  if (error || !data) {
    return NextResponse.json({ error: 'We could not save your answers right now. Please try again.' }, { status: 500 });
  }

  // Oyin gets each answer by email (decision 3 on the mock). The answer is
  // already saved, so a failed email never fails the form.
  const recipient = process.env.BILLING_ALERTS_EMAIL?.trim();
  if (recipient) {
    const row: FeedbackRow = { ...answer, id: data.id, userId, accountEmail, createdAt: data.created_at };
    const alert = feedbackAlert(row);
    try {
      await sendEmail(client, {
        templateId: 'founder_ops_alert',
        to: recipient,
        trigger: 'feedback_received',
        actorUserId: userId,
        props: alert,
      });
    } catch {
      // Logged by sendEmail; the answer is in /admin/feedback either way.
    }
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
