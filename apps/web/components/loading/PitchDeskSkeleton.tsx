import { CuratorPickListSkeleton } from './CuratorPickListSkeleton';
import { SkeletonBlock } from './SkeletonBlock';

/**
 * Pitch on a computer while it loads (#1550): lines shaped like the real page
 * (CreditPitchPicker's desk layout), not the five big slabs it had, which
 * pulsed together and read as a faded copy of the page.
 *
 * Left: the "Send it to curators" heading and its line, then the curator card
 * (platform pills, then one row per curator, #1736). Right:
 * the "Your pitch" card and the kit checklist. One copy, used by both the
 * scene itself (PitchScene) and the rollout skeleton (WorkspaceSkeleton), so
 * the two frames are the same.
 */
export function PitchDeskSkeleton({ className = 'grid' }: { className?: string }) {
  return (
    <div
      className={`mx-auto mt-6 w-full max-w-[1120px] grid-cols-[minmax(0,1fr)_340px] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px] ${className}`}
      aria-hidden="true"
    >
      <div className="min-w-0 space-y-4">
        <div>
          <SkeletonBlock className="h-10 w-72 rounded-lg" />
          <SkeletonBlock className="mt-2 h-4 w-80 rounded-md" />
        </div>
        <div className="rounded-2xl border border-stroke-default bg-bg-surface overflow-hidden pt-4">
          <div className="flex gap-2 px-5 pb-3">
            <SkeletonBlock className="h-8 w-20 rounded-full" />
            <SkeletonBlock className="h-8 w-24 rounded-full" />
            <SkeletonBlock className="h-8 w-20 rounded-full" />
            <SkeletonBlock className="h-8 w-16 rounded-full" />
          </div>
          <div className="border-t border-stroke-subtle">
            <CuratorPickListSkeleton />
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-2xl border border-stroke-default bg-bg-surface p-5">
          <SkeletonBlock className="h-3 w-20 rounded" />
          <SkeletonBlock className="mt-2.5 h-7 w-44 rounded-md" />
          <SkeletonBlock className="mt-2 h-4 w-52 rounded" />
          <SkeletonBlock className="mt-4 h-11 w-full rounded-full" />
        </div>
        <div className="space-y-3 rounded-2xl border border-stroke-default bg-bg-surface p-5">
          <SkeletonBlock className="h-4 w-28 rounded" />
          <SkeletonBlock className="h-3.5 w-48 rounded" />
          <SkeletonBlock className="h-3.5 w-40 rounded" />
          <SkeletonBlock className="h-3.5 w-44 rounded" />
        </div>
      </div>
    </div>
  );
}
