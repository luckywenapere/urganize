// The /curator segment's own fallback is the inbox skeleton; this page is a
// list of job cards, so it holds that shape instead (#1507).

import { CreativeJobsPageSkeleton } from '@/components/loading/CreativeJobsSkeleton';

export default function CreativeJobsLoading() {
  return (
    <div className="min-h-screen">
      <div className="h-[50px] md:h-[72px]" />
      <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-5 lg:max-w-[1120px] lg:px-8 lg:pt-10">
        <div className="space-y-6">
          <CreativeJobsPageSkeleton />
          {/* Bank details, under the jobs on My jobs. */}
          <div className="space-y-3" aria-hidden="true">
            <div className="h-4 w-24 animate-pulse rounded bg-bg-surface" />
            <div className="h-24 animate-pulse rounded-xl bg-bg-surface" />
          </div>
        </div>
      </div>
    </div>
  );
}
