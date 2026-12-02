import { NextRequest, NextResponse } from 'next/server';
import { requireUrgansAccess } from '@/app/api/_shared/urgans-access';
import { resolveChappiContext } from '@/lib/chappi/dispatch';
import { listVisibleReleases } from '@/lib/chappi/release-scope';
import { isPlaybooksEnabled } from '@/lib/playbooks';
import { findOrCreateLessonSuggestion } from '@/lib/playbook-lessons-server';

/**
 * GET /api/urgans/playbooks/lessons (#1477): the lesson the chat should offer
 * now, or { lesson: null }. A week after a rollout's release day the AI writes
 * one lesson from what happened on it (once, ever, per rollout), and it waits
 * here until the team saves it or says not now. Not metered: like the review,
 * it is the reason to come back, not a paid action.
 */

export const maxDuration = 30;

export async function GET(request: NextRequest) {
  if (!isPlaybooksEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireUrgansAccess(request);
  if ('error' in auth) return auth.error;

  try {
    const ctx = await resolveChappiContext({
      user: auth.user,
      adminClient: auth.adminClient,
      origin: request.nextUrl.origin,
      authToken: '',
    });
    const releases = await listVisibleReleases(ctx);
    const lesson = await findOrCreateLessonSuggestion({
      client: auth.adminClient,
      releases: releases.map((release) => ({
        id: release.id,
        ownerUserId: release.ownerUserId,
        title: release.title,
        artistName: release.artistName ?? null,
        releaseDate: release.releaseDate,
        status: release.status,
        metadata: release.metadata,
      })),
      actorUserId: auth.user.id,
    });
    return NextResponse.json({ lesson });
  } catch {
    // A lesson is a nice-to-have: never let it break the chat.
    return NextResponse.json({ lesson: null });
  }
}
