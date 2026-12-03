import type { Metadata } from 'next';
import { SongListenClient } from './SongListenClient';
import { createServiceClient } from '@/lib/feedback/server';
import { loadListenSong } from '@/lib/songs/server';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

async function load(token: string) {
  const admin = createServiceClient();
  if (!admin) return null;
  return loadListenSong(admin, token);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const song = await load(token);
  const robots = { index: false, follow: false };
  if (!song) return { title: 'Not available', robots };
  const title = song.artistName ? `${song.title} by ${song.artistName}` : song.title;
  return { title, description: 'A song pitched to you on Urganize.', robots };
}

/**
 * The page a curator opens from a pitch (#1501): the song plays here, with no
 * account and no download. The token pins the exact version that was sent. A
 * song removed since says so, plainly.
 */
export default async function SongListenPage({ params }: Props) {
  const { token } = await params;
  const song = await load(token);
  return (
    <SongListenClient
      token={token}
      song={
        song
          ? {
              title: song.title,
              artistName: song.artistName,
              versionNumber: song.versionNumber,
              durationSeconds: song.durationSeconds,
            }
          : null
      }
    />
  );
}
