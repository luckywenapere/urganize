import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cleanClientId,
  createServiceClient,
  listenerKeyFor,
  loadPlayableTracks,
  resolveListenLink,
  type ListenLink,
  type TrackRow,
  type VersionRow,
} from '@/lib/feedback/server';

/**
 * The listener's routes are PUBLIC: no account, the link token is the only
 * key. A link that is closed, revoked, deleted or never existed answers the
 * same plain 404, so a guessed token learns nothing.
 */
export const LINK_GONE = 'This link is not available.';

export function gone() {
  return NextResponse.json({ error: LINK_GONE }, { status: 404 });
}

export type ListenGate =
  | { error: NextResponse }
  | { admin: SupabaseClient; link: ListenLink; listenerKey: string; track: TrackRow; version: VersionRow };

/** The link, the listener and the track they are on, or the error to return. */
export async function listenGate(token: string, clientIdRaw: unknown, trackId: unknown): Promise<ListenGate> {
  const admin = createServiceClient();
  if (!admin) return { error: NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 }) };
  const link = await resolveListenLink(admin, token);
  if (!link) return { error: gone() };
  const clientId = cleanClientId(clientIdRaw);
  if (!clientId) return { error: NextResponse.json({ error: 'Reload the page and try again.' }, { status: 400 }) };
  if (typeof trackId !== 'string') return { error: gone() };
  const tracks = await loadPlayableTracks(admin, link.project.id);
  const entry = tracks.find((candidate) => candidate.track.id === trackId);
  if (!entry) return { error: gone() };
  return { admin, link, listenerKey: listenerKeyFor(token, clientId), track: entry.track, version: entry.version };
}

export function clampSeconds(value: unknown, max = 3600): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n));
}
