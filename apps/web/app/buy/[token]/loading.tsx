/** The buy page loading: grey shapes of the real card, never a spinner. */
export default function Loading() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-8" aria-hidden>
      <div className="h-[18px] w-24 rounded-md bg-content-primary/10" />
      <section className="app-glass flex flex-col gap-6 rounded-xl border border-stroke-default/60 bg-bg-surface/60 p-5">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-lg bg-content-primary/10" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-5 w-32 rounded-md bg-content-primary/10" />
            <div className="h-4 w-20 rounded-md bg-content-primary/10" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-4 w-24 rounded-md bg-content-primary/10" />
          <div className="h-11 w-full rounded-lg bg-content-primary/10" />
        </div>
        <div className="h-11 w-full rounded-full bg-content-primary/10" />
      </section>
    </main>
  );
}
