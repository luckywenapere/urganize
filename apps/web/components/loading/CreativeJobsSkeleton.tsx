// Loading shapes for the creative's two pages (#1507): the job cards on Jobs
// and My jobs, at their real heights, so the list lands where the skeleton was.

const Line = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded bg-bg-elevated ${className}`} />
);

export function CreativeJobsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="rounded-2xl bg-bg-surface p-4">
          <div className="flex items-center gap-3">
            <Line className="h-4 flex-1" />
            <Line className="h-7 w-24 rounded-full" />
          </div>
          <Line className="mt-3 h-5 w-4/5" />
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="space-y-1.5">
              <Line className="h-7 w-28" />
              <Line className="h-3 w-20" />
            </div>
            <Line className="h-4 w-24" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The whole page, header included, for the route's loading file. */
export function CreativeJobsPageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="space-y-2">
        <Line className="h-8 w-44" />
        <Line className="h-4 w-72 max-w-full" />
      </div>
      <CreativeJobsSkeleton />
    </div>
  );
}
