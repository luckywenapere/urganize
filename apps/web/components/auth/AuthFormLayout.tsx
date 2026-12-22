import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@urganize/ui/Logo';
import { ArrowLeft } from '@/components/icons';

// The sign-in page's layout for the small password pages (#1550, #1675):
// forgot password and reset password. A heading, one sentence, one card and
// a way back, with the studio photo on a computer. Nothing fades in, so on
// weak data the form is the first thing on screen.

export function BackToSignIn() {
  return (
    <Link
      href="/login"
      className="hit-44 relative inline-flex h-11 items-center gap-1.5 text-sm font-medium text-content-secondary transition-colors hover:text-content-primary"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to sign in
    </Link>
  );
}

export function AuthFormLayout({
  heading,
  line,
  children,
}: {
  heading: ReactNode;
  line: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="auth-form-shell relative min-h-screen pb-[env(safe-area-inset-bottom,0px)]">
      <div className="urg-ground-sunburst lg:hidden" aria-hidden="true" />
      <div className="urg-above">
        <section className="lg:grid lg:min-h-screen lg:grid-cols-2">
          <div className="lg:flex lg:min-h-screen lg:flex-col lg:px-14 lg:pb-10 lg:pt-8">
            <header className="px-4 pt-5 lg:p-0">
              <Logo size="md" priority />
            </header>

            <div className="flex flex-col px-4 pt-12 lg:mx-auto lg:my-auto lg:w-full lg:max-w-[400px] lg:px-0 lg:py-12">
              <h1 className="text-balance font-display text-[28px] font-normal leading-10 tracking-[-0.012em] text-content-primary lg:text-[40px] lg:leading-[46px]">
                {heading}
              </h1>
              <p className="mt-2 text-body leading-[23px] text-content-secondary">{line}</p>

              {/* Until the app code runs, a form has no handler: a tap would send
                  it as a plain GET, into the address bar. The sign-in page's
                  guard (#1388) blocks taps and this line says why. */}
              <p role="status" className="getting-ready mt-6 text-sm text-content-secondary">
                Getting ready. This takes a few seconds on a slow connection.
              </p>

              <div data-wait-hydrate className="mt-8 w-full rounded-2xl border border-stroke-default bg-bg-surface app-glass-until-lg p-5 shadow-[0_1px_2px_rgba(26,22,17,0.04),0_8px_24px_rgba(26,22,17,0.06)] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
                {children}
              </div>

              <div className="mt-4 flex justify-center lg:justify-start">
                <BackToSignIn />
              </div>
            </div>
          </div>

          {/* The sign-in page's photo, computer only: on a phone the form is the whole job. */}
          <div className="hidden lg:block lg:p-4 lg:pl-0">
            <Image
              src="/images/auth-studio.webp"
              alt="Two people at work in a recording studio. Photo by Dwayne Joe on Unsplash."
              width={960}
              height={1200}
              sizes="50vw"
              className="lg:sticky lg:top-4 lg:h-[calc(100vh-32px)] lg:min-h-[560px] lg:w-full lg:rounded-[20px] lg:object-cover lg:grayscale"
            />
          </div>
        </section>
      </div>
    </main>
  );
}
