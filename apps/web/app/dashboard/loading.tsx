'use client';

import { usePathname } from 'next/navigation';
import { WorkspaceSkeleton, WorkspaceSkeletonBody } from '@/components/loading/WorkspaceSkeleton';
import { isArtistPageEnabled } from '@/lib/artist-page';
import { resolvePanelBody } from '@/lib/scene-cache';

/**
 * Route-segment Suspense fallback for /dashboard.
 *
 * Without this, /dashboard inherited the ROOT `loading.tsx` (a centered brand
 * mark), so a client-side navigation here showed brand mark → WorkspaceSkeleton
 * → content: two unrelated loading UIs in sequence before anything real. This
 * makes the first frame the same workspace-shaped skeleton the page renders
 * itself, so the handoff is invisible.
 *
 * Since Oct 30, 2026 /dashboard without ?release= is the artist list, which
 * draws its own skeleton, so the workspace shape would be a wrong first frame
 * there. It reads only the path (useSearchParams in a fallback fails the
 * static build).
 *
 * A rollout (/dashboard?release=…) used to get nothing here, and this fallback
 * is all the server sends for /dashboard, so a weak connection saw an empty
 * wallpaper until the app code arrived (#1550: about 610 KB). Now the rollout
 * skeleton is always in the HTML, hidden by CSS unless the pre-paint script in
 * app/layout.tsx marked <html> with data-dash-release because the URL has
 * ?release=. DashboardPageClient clears the mark once the page is running, so
 * a later in-app visit to Home never shows it.
 */
export default function DashboardLoading() {
  const pathname = usePathname();
  if ((pathname === '/dashboard' || pathname === '/dashboard/artists') && isArtistPageEnabled()) {
    if (pathname !== '/dashboard') return null;
    return (
      <div className="dash-release-first-frame">
        <WorkspaceSkeletonBody panelBody={resolvePanelBody(null)} isFocused pageBar={false} />
      </div>
    );
  }
  return <WorkspaceSkeleton />;
}
