/**
 * Loading shapes for the feedback pages (#1460). Each matches its real page's
 * layout, so nothing jumps when the data arrives.
 */

const block = 'animate-pulse rounded-xl bg-bg-surface';

export function FeedbackProjectSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl pb-12 lg:max-w-[1120px]" aria-busy="true">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="h-[34px] w-[34px] animate-pulse rounded-full bg-bg-surface" />
        <div className="h-3 w-40 animate-pulse rounded bg-bg-surface" />
      </div>
      <div className="flex items-center gap-4">
        <div className={`h-20 w-20 ${block}`} />
        <div className="flex-1 space-y-2">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-bg-surface" />
          <div className="h-3 w-40 animate-pulse rounded bg-bg-surface" />
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={`h-72 ${block}`} />
        <div className="flex flex-col gap-4">
          <div className={`h-56 ${block}`} />
          <div className={`h-64 ${block}`} />
          <div className={`h-32 ${block}`} />
        </div>
      </div>
    </div>
  );
}

export function FeedbackReportSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl pb-12 lg:max-w-[1120px]" aria-busy="true">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="h-[34px] w-[34px] animate-pulse rounded-full bg-bg-surface" />
        <div className="h-3 w-40 animate-pulse rounded bg-bg-surface" />
      </div>
      <div className="h-9 w-64 animate-pulse rounded-lg bg-bg-surface" />
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          <div className={`h-20 ${block}`} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`h-[72px] ${block}`} />
            ))}
          </div>
          <div className={`h-56 ${block}`} />
          <div className={`h-72 ${block}`} />
        </div>
        <div className="flex flex-col gap-4">
          <div className={`h-48 ${block}`} />
          <div className={`h-40 ${block}`} />
        </div>
      </div>
    </div>
  );
}
