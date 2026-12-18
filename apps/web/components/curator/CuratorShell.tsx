'use client';

// The frame every /curator page renders inside. Since #1445 it is the same
// frame as the rest of the app: the photo background (AppWallpaperMark), the
// team top bar's look with the curator's pages as its tabs (CuratorTopBar),
// and one centred column. No bottom tab bar and no left menu any more, so a
// curator moves around the way everyone else does.
//
// It also holds the access rules in ONE place, so no page repeats them:
//   flag off           -> the marketing site
//   not signed in      -> /login with a next back to here
//   no curator profile -> that account's own home
//
// The gate is the curator_profiles row (hasCuratorProfile), not profiles.role:
// an account can own playlists AND run releases, and such a dual account has a
// team role here. While the capability is still unknown (null) we wait rather
// than bounce, or a dual account would be thrown out of its own inbox on load.
//
// AppShell adds /curator to its standalone-route list, so none of the team
// chrome (topbar, identity card, UrgAns rail, dock) renders around this.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase/client';
import { HOME_PATH } from '@/lib/home-path';
import { isPitchPaymentsEnabled } from '@/lib/pitch-payments';
import { useCuratorStore } from '@/stores/useCuratorStore';
import { useCreativeStore } from '@/stores/useCreativeStore';
import { waitingCount } from '@/lib/curator-desk';
import { AppWallpaperMark } from '@/components/app/AppWallpaper';
import { CuratorTopBar, type CuratorTab } from '@/components/curator/CuratorTopBar';

const PITCHING_ENABLED = process.env.NEXT_PUBLIC_FEATURE_PITCHING === 'true';
// Read once at module scope: a NEXT_PUBLIC_ flag is inlined at build time, so
// it cannot change under a mounted shell.
const PAYMENTS_ENABLED = isPitchPaymentsEnabled();

// The tabs, in reading order. Earnings only exists once paid pitching does,
// so it sits behind the same flag as its page.
const TABS: ReadonlyArray<CuratorTab> = [
  { href: '/curator', label: 'Pitches' },
  { href: '/curator/playlists', label: 'Playlists' },
  ...(PAYMENTS_ENABLED ? [{ href: '/curator/earnings', label: 'Earnings' }] : []),
  { href: '/curator/profile', label: 'Profile' },
];

// The creative's tabs (#1507). Only for an account with a creative profile.
const CREATIVE_TABS: ReadonlyArray<CuratorTab> = [
  { href: '/curator/requests', label: 'Jobs' },
  { href: '/curator/jobs', label: 'My jobs' },
];

export function CuratorShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const hasCuratorProfile = useAuthStore((state) => state.hasCuratorProfile);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const logout = useAuthStore((state) => state.logout);

  const [isActivating, setIsActivating] = useState(false);
  const [activationError, setActivationError] = useState('');

  // The waiting dot on Pitches and the name in the account menu. Both come
  // from the store the pages already fill, and the loads coalesce with the
  // page's own, so this adds no request a page was not making.
  const pitches = useCuratorStore((state) => state.pitches);
  const curatorProfile = useCuratorStore((state) => state.profile);
  const loadPitches = useCuratorStore((state) => state.loadPitches);
  const loadProfile = useCuratorStore((state) => state.loadProfile);
  const waiting = useMemo(() => waitingCount(pitches), [pitches]);
  // A creative (#1507) gets two more tabs, first: the open jobs and their own.
  const creative = useCreativeStore((state) => state.me);
  const loadCreative = useCreativeStore((state) => state.loadMe);
  const tabs = useMemo<ReadonlyArray<CuratorTab>>(
    () => (creative && creative.jobsEnabled ? [...CREATIVE_TABS, ...TABS] : TABS),
    [creative]
  );
  const isCuratorReady = isAuthenticated && hasCuratorProfile === true;

  useEffect(() => {
    if (!isCuratorReady) return;
    void loadPitches();
    void loadProfile();
    void loadCreative();
  }, [isCuratorReady, loadPitches, loadProfile, loadCreative]);

  useEffect(() => {
    if (!PITCHING_ENABLED) {
      router.replace('/');
      return;
    }
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/curator')}`);
      return;
    }
    if (hasCuratorProfile === false) {
      router.replace(HOME_PATH);
    }
  }, [hasCuratorProfile, isAuthLoading, isAuthenticated, pathname, router]);

  if (!PITCHING_ENABLED) return null;

  const isCurator = isAuthenticated && hasCuratorProfile === true;
  // role 'curator' means the team side was never switched on. Everyone else here
  // already has a workspace waiting, so they get a plain link to it.
  const isCuratorOnly = isCurator && user?.role === 'curator';

  // Turns the team side on for a playlist owner who also wants to run releases:
  // clears the curator-only marker, then lands them in the workspace. The
  // workspace itself is provisioned lazily by the first request that needs it.
  const handleActivateTeam = async () => {
    setActivationError('');
    setIsActivating(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken = session?.access_token;
      if (!accessToken) throw new Error('Sign in again to set this up.');

      const response = await fetch('/api/curator/activate-team', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not set up your team.');
      }

      // Force: the role just changed server-side, so the recency guard has to be
      // skipped or the app would still route this account back here.
      await checkAuth({ force: true });
      router.push(HOME_PATH);
    } catch (error) {
      setActivationError(error instanceof Error ? error.message : 'Could not set up your team.');
      setIsActivating(false);
    }
  };

  return (
    <div className="min-h-screen">
      <AppWallpaperMark />
      {isCurator ? (
        <CuratorTopBar
          tabs={tabs}
          waiting={waiting}
          displayName={curatorProfile?.displayName || user?.name || ''}
          teamAction={
            isCuratorOnly
              ? { kind: 'activate', busy: isActivating, onActivate: () => void handleActivateTeam() }
              : { kind: 'link', href: HOME_PATH }
          }
          activationError={activationError}
          onSignOut={() => void logout()}
        />
      ) : (
        // Holds the bar's height while auth resolves, so nothing jumps.
        <div className="h-[50px] md:h-[72px]" aria-hidden="true" />
      )}

      <main className="mx-auto w-full max-w-3xl px-5 pb-16 pt-5 lg:max-w-[1120px] lg:px-8 lg:pt-10">
        {isCurator || isAuthLoading || (isAuthenticated && hasCuratorProfile === null)
          ? children
          : null}
      </main>
    </div>
  );
}
