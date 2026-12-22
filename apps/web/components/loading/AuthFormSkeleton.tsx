import { Logo } from '@urganize/ui/Logo';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';

// The password pages' skeleton (#1550, #1675), shaped like AuthFormLayout:
// the logo, the heading, one sentence, then the card with one label and field
// per field on the page, and the button, in the same places.
export function AuthFormSkeleton({ fields = 1, lines = 2 }: { fields?: number; lines?: 1 | 2 }) {
  return (
    <main className="auth-form-shell relative min-h-screen" aria-busy="true">
      <div className="urg-above">
        <section className="lg:grid lg:min-h-screen lg:grid-cols-2">
          <div className="lg:flex lg:min-h-screen lg:flex-col lg:px-14 lg:pb-10 lg:pt-8">
            <header className="px-4 pt-5 lg:p-0">
              <Logo size="md" />
            </header>
            <div className="flex flex-col px-4 pt-12 lg:mx-auto lg:my-auto lg:w-full lg:max-w-[400px] lg:px-0 lg:py-12">
              <SkeletonBlock className="h-10 w-64 rounded-lg lg:h-[46px] lg:w-80" />
              <SkeletonBlock className="mt-3 h-4 w-72 rounded-md" />
              {lines === 2 ? <SkeletonBlock className="mt-2 h-4 w-40 rounded-md" /> : null}
              <div className="mt-8 flex w-full flex-col gap-4 rounded-2xl border border-stroke-default bg-bg-surface app-glass-until-lg p-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
                {Array.from({ length: fields }, (_, index) => (
                  <div key={index} className="flex flex-col gap-2">
                    <SkeletonBlock className="h-4 w-24 rounded-md" />
                    <SkeletonBlock className="h-11 w-full rounded-lg md:h-[38px] lg:h-[46px] lg:rounded-xl" />
                  </div>
                ))}
                <SkeletonBlock className="h-11 w-full rounded-lg md:h-[38px] lg:mt-2 lg:h-12 lg:rounded-full" />
              </div>
              <div className="mt-4 flex h-11 items-center justify-center lg:justify-start">
                <SkeletonBlock className="h-4 w-32 rounded-md" />
              </div>
            </div>
          </div>
          <div className="hidden lg:block lg:p-4 lg:pl-0">
            <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-32px)] lg:min-h-[560px] lg:w-full lg:rounded-[20px] lg:bg-bg-elevated" />
          </div>
        </section>
      </div>
    </main>
  );
}
