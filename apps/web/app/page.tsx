import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { LOGIN_COOKIE_NAME } from '@/lib/login-cookie';
import { MUSIC_SIDE_OPEN, TEAM_HOST, entryPathForRequest, isMusicHost } from '@/lib/music-host';

// The site root (#1378, #1380): music.urganize.app opens the music side for
// anyone; studio.urganize.app (and every other address) opens the workspace for
// someone who is signed in and sign-in for someone who is not. One server
// redirect from the address and the sign-in hint cookie, so nothing waits on
// the browser and a signed-out person never sees the workspace skeleton first.
export default async function HomePage() {
  const host = (await headers()).get('host');
  const hasHint = (await cookies()).get(LOGIN_COOKIE_NAME)?.value === '1';
  // While the music side is closed (#1460), its address hands people to the
  // workspace's own address, where their sign-in lives.
  if (!MUSIC_SIDE_OPEN && isMusicHost(host)) redirect(`https://${TEAM_HOST}/`);
  redirect(entryPathForRequest(host, hasHint));
}
