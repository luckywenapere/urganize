import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { projectGate } from '../../../../../_shared';
import {
  INVITE_COLUMNS,
  TRACK_COLUMNS,
  VERSION_COLUMNS,
  latestVersions,
  toInviteRow,
  toTrackRow,
  toVersionRow,
  type ProjectRow,
} from '@/lib/feedback/server';
import {
  AUDIENCE_LABEL,
  CHIP_LABEL,
  computeTrackReport,
  summaryIsStale,
  type FeedbackReactionKind,
} from '@/lib/feedback/rules';
import { buildSummaryMessages, cleanSummary } from '@/lib/feedback/summary';
import { aiConsentRefusal } from '@/lib/ai-consent-server';
import { randomUUID } from 'node:crypto';
import { generateRoutedPlainText } from '@/lib/ai/routed';
import { legacyModelFor } from '@/lib/ai/model-router';
import { recordRequestUsage } from '@/lib/ai/usage-log-server';
import { createUsageCollector } from '@/lib/credits/embedded';

export const maxDuration = 60;

type Params = { params: Promise<{ projectId: string; trackId: string }> };

type ResponseDb = {
  id: string;
  invite_id: string | null;
  listener_key: string;
  version_id: string | null;
  would_replay: boolean | null;
  chips: string[] | null;
  comment: string | null;
  voice_path: string | null;
  voice_seconds: number | null;
  voice_at_seconds: number | null;
  transcript: string | null;
  transcript_status: string | null;
  sent_at: string | null;
  updated_at: string;
};

async function loadEverything(admin: SupabaseClient, project: ProjectRow, trackId: string) {
  const [trackResult, versions, plays, reactions, responses, invites, artist] = await Promise.all([
    admin.from('feedback_tracks').select(TRACK_COLUMNS).eq('id', trackId).eq('project_id', project.id).is('deleted_at', null).maybeSingle(),
    admin.from('feedback_versions').select(VERSION_COLUMNS).eq('track_id', trackId).order('version_number', { ascending: false }),
    admin.from('feedback_plays').select('listener_key,furthest_seconds,finished,version_id').eq('track_id', trackId),
    admin.from('feedback_reactions').select('listener_key,kind,at_seconds,version_id').eq('track_id', trackId),
    admin
      .from('feedback_responses')
      .select('id,invite_id,listener_key,version_id,would_replay,chips,comment,voice_path,voice_seconds,voice_at_seconds,transcript,transcript_status,sent_at,updated_at')
      .eq('track_id', trackId)
      .order('updated_at', { ascending: false }),
    admin.from('feedback_invites').select(INVITE_COLUMNS).eq('project_id', project.id),
    admin.from('artists').select('name').eq('id', project.artistId).maybeSingle(),
  ]);
  if (!trackResult.data) return null;
  const track = toTrackRow(trackResult.data);
  const versionRows = (versions.data || []).map(toVersionRow);
  const current = latestVersions(versionRows).get(trackId) ?? null;
  const inviteById = new Map((invites.data || []).map(toInviteRow).map((invite) => [invite.id, invite]));
  const versionNumberById = new Map(versionRows.map((v) => [v.id, v.versionNumber]));

  const playRows = (plays.data || []) as Array<{ listener_key: string; furthest_seconds: number; finished: boolean }>;
  const reactionRows = (reactions.data || []) as Array<{ listener_key: string; kind: FeedbackReactionKind; at_seconds: number }>;
  const responseRows = ((responses.data || []) as ResponseDb[]).filter(
    (row) => row.sent_at || row.would_replay !== null || (row.chips?.length ?? 0) > 0 || row.comment || row.voice_path
  );

  const report = computeTrackReport({
    plays: playRows.map((p) => ({ listenerKey: p.listener_key, furthestSeconds: p.furthest_seconds, finished: p.finished })),
    reactions: reactionRows.map((r) => ({ listenerKey: r.listener_key, kind: r.kind, atSeconds: r.at_seconds })),
    responses: responseRows.map((r) => ({ listenerKey: r.listener_key, wouldReplay: r.would_replay, chips: r.chips ?? [] })),
    durationSeconds: current?.durationSeconds ?? null,
    steps: 40,
  });

  const said = responseRows.map((row) => {
    const invite = row.invite_id ? inviteById.get(row.invite_id) : null;
    return {
      id: row.id,
      who: invite ? invite.recipientName : 'Anonymous',
      audience: invite ? AUDIENCE_LABEL[invite.audience] : AUDIENCE_LABEL[project.groupAudience],
      named: Boolean(invite),
      wouldReplay: row.would_replay,
      chips: (row.chips ?? []).map((id) => CHIP_LABEL[id] ?? id),
      comment: row.comment,
      voice: row.voice_path
        ? { seconds: row.voice_seconds, atSeconds: row.voice_at_seconds, transcript: row.transcript, status: row.transcript_status }
        : null,
      versionNumber: row.version_id ? versionNumberById.get(row.version_id) ?? null : null,
      at: row.updated_at,
    };
  });

  const basis = responseRows.filter((r) => r.sent_at).length + reactionRows.length;
  return {
    track,
    current,
    versions: versionRows.map((v) => ({ id: v.id, number: v.versionNumber, fileName: v.fileName, createdAt: v.createdAt, durationSeconds: v.durationSeconds })),
    report,
    said,
    basis,
    artistName: (artist.data as { name?: string } | null)?.name ?? '',
  };
}

/** The feedback on one track: the numbers, the line, the tags and what people said. */
export async function GET(request: NextRequest, context: Params) {
  const { projectId, trackId } = await context.params;
  const gate = await projectGate(request, projectId, false);
  if ('error' in gate) return gate.error;
  const data = await loadEverything(gate.admin, gate.project, trackId);
  if (!data) return NextResponse.json({ error: 'Track not found.' }, { status: 404 });
  return NextResponse.json({
    project: { id: gate.project.id, title: gate.project.title, artistId: gate.project.artistId, artistName: data.artistName },
    track: {
      id: data.track.id,
      title: data.track.title,
      durationSeconds: data.current?.durationSeconds ?? null,
      hookSeconds: data.track.hookSeconds,
    },
    versions: data.versions,
    report: data.report,
    said: data.said,
    summary: data.track.aiSummary,
    summaryStale: summaryIsStale(data.track.aiSummaryBasis, data.basis),
    hasFeedback: data.basis > 0,
  });
}

/** Ask the AI for a fresh one-line read. Only when something new came in. */
export async function POST(request: NextRequest, context: Params) {
  const { projectId, trackId } = await context.params;
  const gate = await projectGate(request, projectId, false);
  if ('error' in gate) return gate.error;
  const refusal = await aiConsentRefusal(gate.admin, gate.user.id);
  if (refusal) return refusal;
  const data = await loadEverything(gate.admin, gate.project, trackId);
  if (!data) return NextResponse.json({ error: 'Track not found.' }, { status: 404 });
  if (data.basis === 0) return NextResponse.json({ summary: null });
  if (!summaryIsStale(data.track.aiSummaryBasis, data.basis) && data.track.aiSummary) {
    return NextResponse.json({ summary: data.track.aiSummary });
  }

  const comments = data.said.flatMap((entry) => {
    const parts = [entry.comment, entry.voice?.transcript].filter((part): part is string => Boolean(part));
    return parts.map((text) => ({ who: entry.named ? `${entry.who} (${entry.audience})` : `${entry.audience}, anonymous`, text }));
  });

  const usage = createUsageCollector(legacyModelFor('status') ?? null);
  let raw = '';
  let failed = false;
  try {
    raw = await generateRoutedPlainText({
      surface: 'status',
      messages: buildSummaryMessages({ title: data.track.title, artistName: data.artistName, report: data.report, comments }),
      timeoutMs: 25_000,
      maxRetries: 2,
      deadlineMs: Date.now() + 50_000,
      onUsage: usage.onUsage,
      onFailure: usage.onFailure,
    });
  } catch {
    failed = true;
  }
  await recordRequestUsage(gate.admin, {
    context: {
      requestId: randomUUID(),
      feature: 'status',
      workspaceId: null,
      ownerUserId: gate.project.ownerUserId || null,
      actorUserId: gate.user.id,
      releaseId: null,
    },
    calls: usage.calls,
    failures: usage.failures,
    creditsCharged: 0,
  }).catch(() => undefined);
  if (failed) {
    return NextResponse.json({ error: 'The AI could not read it right now. Try again in a moment.' }, { status: 502 });
  }
  const summary = cleanSummary(raw);
  if (!summary) return NextResponse.json({ error: 'The AI could not read it right now. Try again in a moment.' }, { status: 502 });
  await gate.admin
    .from('feedback_tracks')
    .update({ ai_summary: summary, ai_summary_at: new Date().toISOString(), ai_summary_basis: data.basis })
    .eq('id', trackId);
  return NextResponse.json({ summary });
}
