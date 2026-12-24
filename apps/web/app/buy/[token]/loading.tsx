/** The buy page loading (#1620): grey shapes of the real page, never a spinner.
 *  Same frame as BuyClient: the cover, the title, then the buying step. */
export default function Loading() {
  return (
    <main
      className="relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-6 pt-10 lg:grid lg:max-w-[960px] lg:grid-cols-[400px_360px] lg:items-center lg:justify-center lg:gap-16 lg:py-16"
      aria-hidden
    >
      <div className="absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-[#0e0e10]" />
      <div className="mx-auto aspect-square w-full max-w-[280px] rounded-xl bg-white/10 lg:max-w-[400px]" />
      <div className="mt-10 flex flex-1 flex-col gap-8 lg:mt-0 lg:flex-none">
        <div className="flex flex-col items-center gap-2 lg:items-start">
          <div className="h-7 w-44 rounded-md bg-white/15 lg:h-10 lg:w-64" />
          <div className="h-4 w-20 rounded-md bg-white/15" />
        </div>
        <div className="mt-auto flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 lg:mt-0">
          <div className="h-12 w-full rounded-full bg-white/15" />
          <div className="h-12 w-full rounded-full bg-white/15" />
          <div className="mx-auto h-3 w-48 rounded-md bg-white/15" />
        </div>
      </div>
    </main>
  );
}
