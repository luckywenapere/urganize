import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListenerClient, type ListenerTrack } from './ListenerClient';
import { createServiceClient, loadPlayableTracks, resolveListenLink, signedCoverUrl } from '@/lib/feedback/server';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

async function load(token: string) {
  const admin = createServiceClient();
  if (!admin) return null;
  const link = await resolveListenLink(admin, token);
  if (!link) return null;
  const [entries, artist, cover] = await Promise.all([
    loadPlayableTracks(admin, link.project.id),
    admin.from('artists').select('name').eq('id', link.project.artistId).maybeSingle(),
    signedCoverUrl(admin, link.project.coverPath),
  ]);
  let earlyCount = 0;
  if (link.kind === 'group') {
    const plays = await admin
      .from('feedback_plays')
      .select('listener_key')
      .eq('project_id', link.project.id)
      .is('invite_id', null)
      .limit(5000);
    earlyCount = new Set(((plays.data || []) as Array<{ listener_key: string }>).map((p) => p.listener_key)).size;
  }
  return { admin, link, entries, artistName: (artist.data as { name?: string } | null)?.name ?? '', cover, earlyCount };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const data = await load(token);
  const robots = { index: false, follow: false };
  if (!data) return { title: 'Not available', robots };
  const title = data.artistName ? `${data.link.project.title} by ${data.artistName}` : data.link.project.title;
  const description = 'Not out yet. Have a listen and say what you think.';
  return {
    title,
    description,
    robots,
    openGraph: { title, description, ...(data.cover ? { images: [{ url: data.cover }] } : {}) },
    twitter: { card: data.cover ? 'summary_large_image' : 'summary', title, description },
  };
}

/**
 * The page a listener opens from a feedback link (#1460). No account: the link
 * is the key. It plays straight away, and everything they can say sits on the
 * one screen while the song plays. A closed link says "not available" and
 * nothing more.
 */
export default async function ListenPage({ params }: Props) {
  const { token } = await params;
  const data = await load(token);
  if (!data || data.entries.length === 0) notFound();
  const { admin, link, entries, artistName, cover, earlyCount } = data;

  if (link.invite) {
    const now = new Date().toISOString();
    await admin
      .from('feedback_invites')
      .update({ last_opened_at: now, ...(link.invite.firstOpenedAt ? {} : { first_opened_at: now }) })
      .eq('id', link.invite.id);
  }

  const tracks: ListenerTrack[] = entries.map(({ track, version }) => ({
    id: track.id,
    title: track.title,
    durationSeconds: version.durationSeconds,
    bpm: track.bpm,
    musicKey: track.musicKey,
    hookSeconds: track.hookSeconds,
  }));

  return (
    <ListenerClient
      token={token}
      kind={link.kind}
      audience={link.audience}
      recipientName={link.invite?.recipientName ?? null}
      artistName={artistName}
      projectTitle={link.project.title}
      coverUrl={cover}
      tracks={tracks}
      earlyCount={earlyCount}
    />
  );
}
