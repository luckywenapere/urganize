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

const KIT_ROW_WIDTHS = ['w-24', 'w-28', 'w-40'] as const;

/**
 * Pitch on a phone while it loads (#1675), measured from the live screen: it
 * was one grey slab. Top: "What curators read", its line, the three-row kit
 * card, the Write button and the credits line. Then "Send to curators", its
 * two-line note, the four platform tabs and the first curator rows. Same
 * heights as the real blocks, so nothing jumps when the page arrives.
 */
export function PitchPhoneSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`mt-6 space-y-10 ${className}`} aria-hidden="true">
      <div>
        <div className="flex h-[26px] items-center">
          <SkeletonBlock className="h-5 w-44 rounded-md" />
        </div>
        <div className="mt-1 flex h-5 items-center">
          <SkeletonBlock className="h-3 w-56 rounded-md" />
        </div>
        <div className="mt-3 rounded-2xl bg-bg-surface px-4">
          {KIT_ROW_WIDTHS.map((width) => (
            <div key={width} className="flex h-16 items-center gap-3 border-b border-stroke-subtle last:border-b-0">
              <SkeletonBlock className="h-5 w-5 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <SkeletonBlock className={`h-3 ${width} rounded-md`} />
                <SkeletonBlock className="h-3 w-24 rounded-md" />
              </div>
            </div>
          ))}
        </div>
        <SkeletonBlock className="mt-3 h-12 w-full rounded-xl" />
        <div className="mt-2 flex h-5 items-center justify-center">
          <SkeletonBlock className="h-3 w-40 rounded-md" />
        </div>
      </div>
      <div>
        <div className="flex h-[26px] items-center">
          <SkeletonBlock className="h-5 w-40 rounded-md" />
        </div>
        <div className="mt-1 flex h-10 flex-col justify-center gap-2">
          <SkeletonBlock className="h-3 w-full rounded-md" />
          <SkeletonBlock className="h-3 w-16 rounded-md" />
        </div>
        <div className="mt-4 grid h-10 grid-cols-4 gap-0.5 rounded-[10px] bg-bg-elevated p-0.5">
          <SkeletonBlock className="h-9 rounded-[8px]" />
        </div>
        <div className="mt-4 overflow-hidden rounded-2xl bg-bg-surface">
          <CuratorPickListSkeleton />
        </div>
      </div>
    </div>
  );
}
