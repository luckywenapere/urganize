import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MusicShell } from '@/components/music/MusicShell';
import { MUSIC_SIDE_OPEN, TEAM_HOST, isMusicHost } from '@/lib/music-host';

export const metadata: Metadata = {
  title: 'Music',
  description: 'Listen to new music from artists on Urganize.',
};

// One shell for the whole music side. Next keeps this layout mounted while a
// listener moves between Songs, You and Search, so the song that is playing
// keeps playing through every tab change.
//
// Closed for now (#1460): every /music page sends people to the workspace. The
// code and the songs stay; set MUSIC_SIDE_OPEN in lib/music-host.ts to reopen.
export default async function MusicLayout({ children }: { children: ReactNode }) {
  if (!MUSIC_SIDE_OPEN) {
    const host = (await headers()).get('host');
    redirect(isMusicHost(host) ? `https://${TEAM_HOST}/` : '/dashboard');
  }
  return <MusicShell>{children}</MusicShell>;
}
