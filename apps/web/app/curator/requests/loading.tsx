// The /curator segment's own fallback is the inbox skeleton; this page is a
// list of job cards, so it holds that shape instead (#1507).

import { CreativeJobsPageSkeleton } from '@/components/loading/CreativeJobsSkeleton';

export default function CreativeJobsLoading() {
  return (
    <div className="min-h-screen">
      <div className="h-[50px] md:h-[72px]" />
      <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-5 lg:max-w-[1120px] lg:px-8 lg:pt-10">
        <CreativeJobsPageSkeleton />
      </div>
    </div>
  );
}
