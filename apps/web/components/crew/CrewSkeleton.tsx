/**
 * Crew while it loads: the title, the chip row, the needs card and the first
 * person cards, in the real page's sizes, so nothing moves when they arrive.
 * Used by app/(workspace)/crew/loading.tsx and by the page itself while its two
 * reads are in flight. Keep it in step with CrewPageClient.
 */
export function CrewSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-5xl animate-pulse pb-12 pt-5 sm:pt-6">
      <div className="h-8 w-28 rounded-lg bg-bg-elevated" />
      <div className="mt-2 h-5 w-72 max-w-full rounded-lg bg-bg-elevated" />
      <div className="mt-5 flex gap-2 overflow-hidden">
        {[48, 88, 92, 56].map((width, index) => (
          <div key={index} className="h-9 shrink-0 rounded-full bg-bg-elevated" style={{ width }} />
        ))}
      </div>
      <div className="mt-5 h-[64px] w-full rounded-xl bg-tile sm:max-w-xl" />
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className={`flex flex-col overflow-hidden rounded-xl bg-tile ${index > 3 ? 'hidden lg:flex' : ''}`}>
            <div className="aspect-square w-full bg-bg-elevated" />
            <div className="flex flex-col gap-2 p-3">
              <div className="h-3.5 w-2/3 rounded-full bg-bg-elevated" />
              <div className="h-3 w-1/2 rounded-full bg-bg-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
