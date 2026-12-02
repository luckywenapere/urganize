import { NextRequest, NextResponse } from 'next/server';
import { requireUrgansAccess } from '@/app/api/_shared/urgans-access';
import { ensureReleaseTeamWriteAccess } from '@/lib/release-access-server';
import { isPlaybooksEnabled } from '@/lib/playbooks';
import { validateLessonDecision } from '@/lib/playbook-lessons';
import { decideLesson, loadLessonRelease } from '@/lib/playbook-lessons-server';

/**
 * POST /api/urgans/playbooks/lessons/[lessonId] (#1477): { action: 'save', share?: boolean }
 * or { action: 'dismiss' }. Saving keeps the lesson with the team. Sharing is
 * off unless share is exactly true, and then only a copy with names and numbers
 * removed reaches the Urganize team. Anyone who can work on the rollout may
 * answer; a guest may not.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: { params: Promise<{ lessonId: string }> }) {
  if (!isPlaybooksEnabled()) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const auth = await requireUrgansAccess(request);
  if ('error' in auth) return auth.error;

  const { lessonId } = await params;
  if (!UUID.test(lessonId)) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });
  const parsed = validateLessonDecision(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const found = await loadLessonRelease(auth.adminClient, lessonId);
    if (!found) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });
    const access = await ensureReleaseTeamWriteAccess(auth.adminClient, found.releaseId, auth.user);
    if ('error' in access) return access.error;
    if (found.status !== 'suggested') return NextResponse.json({ ok: true, status: found.status });

    const changed = await decideLesson({
      client: auth.adminClient,
      userId: auth.user.id,
      lessonId,
      decision: parsed.value,
      release: { title: access.release.title, artistName: access.release.artistName || null },
    });
    return NextResponse.json({ ok: true, changed });
  } catch {
    return NextResponse.json({ error: 'Could not save that. Try again.' }, { status: 500 });
  }
}
