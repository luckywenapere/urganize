'use client';

import { lazyScreen, ScreenWaiting } from '@/components/app/lazyScreen';
import { WorkspaceSkeletonBody } from '@/components/loading/WorkspaceSkeleton';
import { resolvePanelBody } from '@/lib/scene-cache';

// An open drop. Its own download, so Home does not carry it (#1786); Home asks
// for it once it is up, so a drop still opens at once, and without internet.
export const WorkspaceViewLazy = lazyScreen(
  () => import('@/components/workspace/WorkspaceView').then((m) => m.WorkspaceView),
  (state) =>
    state.failed ? (
      <ScreenWaiting {...state} />
    ) : (
      <WorkspaceSkeletonBody panelBody={resolvePanelBody(null)} isFocused pageBar={false} />
    )
);
