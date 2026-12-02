import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { verifyAdmin } from '../_shared';
import { canPublishPlaybooks, validateCardInput, type PlaybookStatus } from '@/lib/playbooks';
import {
  createPlaybookCard,
  loadAdminPlaybooks,
  resolvePlaybookFlag,
  setPlaybookCardStatus,
  updatePlaybookCard,
} from '@/lib/playbooks-server';
import { loadSharedLessons, reviewSharedLesson } from '@/lib/playbook-lessons-server';

/**
 * /api/admin/playbooks: UrgAns playbooks (#1448). ADMIN_EMAILS on every method.
 *
 * Founder decision (29 Nov): the team drafts, only a publisher makes a card
 * live. A publisher is an email in PLAYBOOK_PUBLISHER_EMAILS; when that is not
 * set nobody can publish, so nothing reaches answers by accident.
 *
 *   GET                                  cards, open flags, 30-day votes
 *   POST  { card }                       a new draft
 *   PATCH { id, card }                   save the text (a non-publisher's edit of a live card makes it a draft again)
 *   PATCH { id, status }                 draft | live | archived (live needs a publisher)
 *   PATCH { flagId, outcome }            fixed | dismissed
 *   PATCH { lessonId, action }           add | dismiss a shared lesson (#1477); add makes a DRAFT card
 */

export const dynamic = 'force-dynamic';

const publisher = (email: string) => canPublishPlaybooks(email, process.env.PLAYBOOK_PUBLISHER_EMAILS);

export async function GET(request: NextRequest) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin.response;
  try {
    const client = admin.supabaseAdmin as SupabaseClient;
    const [payload, sharedLessons] = await Promise.all([
      loadAdminPlaybooks(client, publisher(admin.email)),
      // A lesson read that fails must not hide the cards.
      loadSharedLessons(client).catch(() => []),
    ]);
    return NextResponse.json({ ...payload, sharedLessons }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not read the playbooks.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin.response;
  const body = (await request.json().catch(() => ({}))) as { card?: unknown };
  const parsed = validateCardInput(body.card);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const id = await createPlaybookCard(admin.supabaseAdmin as SupabaseClient, admin.userId, parsed.value);
    return NextResponse.json({ id });
  } catch {
    return NextResponse.json({ error: 'Could not save the card.' }, { status: 500 });
  }
}

const STATUSES: readonly PlaybookStatus[] = ['draft', 'live', 'archived'];

export async function PATCH(request: NextRequest) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) return admin.response;
  const client = admin.supabaseAdmin as SupabaseClient;
  const canPublish = publisher(admin.email);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const stale = () =>
    NextResponse.json({ error: 'It changed since you loaded the page. Refresh and try again.' }, { status: 409 });

  try {
    if (typeof body.flagId === 'string') {
      const outcome = body.outcome === 'fixed' || body.outcome === 'dismissed' ? body.outcome : null;
      if (!outcome) return NextResponse.json({ error: 'Fixed or dismissed?' }, { status: 400 });
      return (await resolvePlaybookFlag(client, admin.userId, body.flagId, outcome)) ? NextResponse.json({ ok: true }) : stale();
    }

    if (typeof body.lessonId === 'string') {
      const action = body.action === 'add' || body.action === 'dismiss' ? body.action : null;
      if (!action) return NextResponse.json({ error: 'Add or dismiss?' }, { status: 400 });
      const result = await reviewSharedLesson(client, admin.userId, body.lessonId, action);
      return result ? NextResponse.json({ ok: true, cardId: result.cardId }) : stale();
    }

    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Choose a card.' }, { status: 400 });

    if (body.status !== undefined) {
      const status = STATUSES.find((value) => value === body.status);
      if (!status) return NextResponse.json({ error: 'Unknown status.' }, { status: 400 });
      if (status === 'live') {
        if (!canPublish) {
          return NextResponse.json({ error: 'Only Oyin can publish a card. Save it as a draft and he will review it.' }, { status: 403 });
        }
        // A card goes live only when it is complete enough to be found and used.
        const { data } = await client
          .from('playbook_cards')
          .select('area, title, when_text, what_we_do, why, in_nigeria, mistakes, source_note, keywords')
          .eq('id', id)
          .maybeSingle();
        if (!data) return stale();
        const row = data as Record<string, unknown>;
        const check = validateCardInput(
          {
            area: row.area,
            title: row.title,
            whenText: row.when_text,
            whatWeDo: row.what_we_do,
            why: row.why,
            inNigeria: row.in_nigeria,
            mistakes: row.mistakes,
            sourceNote: row.source_note,
            keywords: row.keywords,
          },
          { forPublish: true }
        );
        if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      }
      return (await setPlaybookCardStatus(client, admin.userId, id, status)) ? NextResponse.json({ ok: true }) : stale();
    }

    const parsed = validateCardInput(body.card);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    return (await updatePlaybookCard(client, admin.userId, id, parsed.value, canPublish))
      ? NextResponse.json({ ok: true })
      : stale();
  } catch {
    return NextResponse.json({ error: 'Could not save that.' }, { status: 500 });
  }
}
