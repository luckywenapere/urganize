/**
 * The Marketplace while it loads: the title, the search box, the chip row and
 * four rows, in the real page's sizes, so nothing moves when the rows arrive.
 * Used by app/dashboard/marketplace/loading.tsx and by the page itself while
 * its two reads are in flight. Keep it in step with MarketplacePageClient.
 */
export function MarketplaceSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-3xl animate-pulse pb-12 pt-5 sm:pt-6">
      <div className="h-8 w-44 rounded-lg bg-bg-elevated" />
      <div className="mt-2 h-5 w-72 max-w-full rounded-lg bg-bg-elevated" />
      <div className="mt-6 h-[46px] w-full rounded-[14px] bg-bg-elevated sm:max-w-md" />
      <div className="mt-3 flex gap-2 overflow-hidden">
        {[48, 96, 88, 72, 80, 48, 60].map((width, index) => (
          <div key={index} className="h-9 shrink-0 rounded-full bg-bg-elevated" style={{ width }} />
        ))}
      </div>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex h-[66px] items-center gap-3 rounded-xl bg-bg-elevated/60 px-4">
            <div className="h-10 w-10 shrink-0 rounded-full bg-bg-elevated" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-3.5 w-1/2 rounded-full bg-bg-elevated" />
              <div className="h-3 w-1/3 rounded-full bg-bg-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
