import { ACTIVITY_PAGE_CARD_CLASS } from '@/lib/activity-page-style';

/**
 * The activity page's loading state (#1446). Mirrors the loaded page: on a
 * computer the header row (back, breadcrumb, stepper, Copy link), then the
 * two columns (title, notes and the two lists; the details column); on a
 * phone the icon bar, the title, the details box and the notes.
 */
export function ActivityPageSkeleton() {
  return (
    <div className={ACTIVITY_PAGE_CARD_CLASS} aria-busy="true" aria-label="Loading activity">
      {/* Computer */}
      <div className="hidden lg:block">
        <div className="flex items-center gap-3 border-b border-stroke-subtle px-5 py-3">
          <div className="h-8 w-8 shrink-0 rounded-lg skeleton-shimmer" />
          <div className="h-4 w-72 skeleton-shimmer" />
          <span className="flex-1" />
          <div className="h-4 w-14 skeleton-shimmer" />
          <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-8 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-24 rounded-full skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_280px]">
          <div className="border-r border-stroke-subtle px-7 pb-7 pt-6">
            <div className="flex items-start gap-3.5">
              <div className="mt-1.5 h-6 w-6 shrink-0 rounded-full skeleton-shimmer" />
              <div className="h-[34px] w-2/3 skeleton-shimmer" />
            </div>
            <div className="mt-6 h-4 w-24 skeleton-shimmer" />
            <div className="mt-2 h-[96px] w-full rounded-lg skeleton-shimmer" />
            <div className="mt-6 h-4 w-28 skeleton-shimmer" />
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="mt-3 flex items-center gap-3 px-2 py-2.5">
                <div className="h-[18px] w-[18px] rounded-full skeleton-shimmer" />
                <div className="h-4 flex-1 skeleton-shimmer" />
                <div className="h-6 w-6 rounded-full skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="space-y-4 bg-bg-base p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index}>
                <div className="mb-1.5 h-3 w-16 skeleton-shimmer" />
                <div className="h-9 w-full rounded-[10px] skeleton-shimmer" />
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Phone */}
      <div className="space-y-5 p-5 sm:p-6 lg:hidden">
        <div className="flex items-center justify-between">
          <div className="h-11 w-11 rounded-lg skeleton-shimmer" />
          <div className="flex gap-1">
            <div className="h-11 w-11 rounded-lg skeleton-shimmer" />
            <div className="h-11 w-11 rounded-lg skeleton-shimmer" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 shrink-0 rounded-full skeleton-shimmer" />
          <div className="h-7 w-2/3 skeleton-shimmer" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3">
              <div className="h-4 w-4 shrink-0 rounded skeleton-shimmer" />
              <div className="h-6 w-full max-w-[220px] skeleton-shimmer" />
            </div>
          ))}
        </div>
        <div className="h-20 w-full rounded-lg skeleton-shimmer" />
      </div>
    </div>
  );
}
