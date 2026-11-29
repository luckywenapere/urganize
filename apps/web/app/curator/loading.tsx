// Route-segment fallback for /curator/*. Fires before any page client mounts,
// so it renders the same card-list shape the inbox resolves into rather than a
// spinner that then jumps.

import { CuratorInboxSkeleton, CuratorDeskPageSkeleton } from '@/components/loading/CuratorSkeleton';

export default function CuratorLoading() {
  return (
    <>
      {/* Phones: the single column. lg and up: the desktop frame (#1237). */}
      <div className="min-h-screen lg:hidden">
        <div className="h-[50px] md:h-[72px] md:border-b md:border-content-primary/[0.06]" />
        <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-5">
          <CuratorInboxSkeleton />
        </div>
      </div>
      <div className="hidden lg:block">
        <CuratorDeskPageSkeleton body="inbox" />
      </div>
    </>
  );
}
