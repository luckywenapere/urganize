import { permanentRedirect } from 'next/navigation';

/**
 * Legacy releases-list route. The consolidated workspace at /home now
 * owns the releases column, so this route 308-redirects to /home.
 * Detail pages under /drops/[releaseId] are unaffected.
 */
export default function ReleasesListRedirect(): never {
  permanentRedirect('/home');
}
