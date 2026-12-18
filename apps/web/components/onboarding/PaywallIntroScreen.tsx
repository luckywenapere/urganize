'use client';

// The short screen between onboarding and the plan wall (#1609, Oyin approved
// docs/mocks/paywall-value-screen v2). Three lines tick in one by one, the
// title settles, then "See plans" opens the wall. The words come from
// lib/paywall-intro.ts. Never shown in the iPhone app (no prices there).

import { useEffect, useRef, useState } from 'react';
import { MONEY_BACK_GUARANTEE_DAYS } from '@urganize/pricing';

import { ArrowRight, Check, Loader2, ShieldCheck } from '@/components/icons';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import type { PaywallIntro } from '@/lib/paywall-intro';
import { primaryButtonClass } from './OnboardingFrame';

/** Time between two lines ticking. Three lines, so about 3 seconds in all. */
const TICK_MS = 900;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function PaywallIntroScreen({
  intro,
  artists,
  onContinue,
}: {
  intro: PaywallIntro;
  /** How many artists the answers named, for the event only. */
  artists: number;
  onContinue: () => void;
}) {
  const total = intro.lines.length;
  // Lines ticked so far. With reduced motion everything shows at once.
  const [ticked, setTicked] = useState(() => (prefersReducedMotion() ? total : 0));
  const startedAt = useRef(0);
  const done = ticked >= total;

  useEffect(() => {
    startedAt.current = Date.now();
    captureAnalyticsEvent({ name: 'onboarding_paywall_intro_viewed', properties: { artists } });
    // Once per screen: the words do not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setTicked((n) => n + 1), ticked === 0 ? TICK_MS / 2 : TICK_MS);
    return () => window.clearTimeout(timer);
  }, [ticked, done]);

  const continueToPlans = () => {
    captureAnalyticsEvent({
      name: 'onboarding_paywall_intro_continued',
      properties: { seconds_on_screen: Math.round((Date.now() - startedAt.current) / 1000) },
    });
    onContinue();
  };

  return (
    <section
      aria-labelledby="paywall-intro"
      className="mx-auto flex min-h-[calc(100dvh-7.5rem)] w-full max-w-[480px] animate-fade-in flex-col md:min-h-0"
    >
      <div className="flex flex-1 flex-col justify-center md:flex-none">
        <div className="surface-glass rounded-2xl px-5 py-6 md:px-7 md:py-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-content-secondary">{intro.eyebrow}</p>
          <h1
            id="paywall-intro"
            aria-live="polite"
            className="mt-1.5 text-balance font-display text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-content-primary md:text-[36px]"
          >
            {done ? intro.title : intro.busyTitle}
          </h1>
          <ul className="mt-6 flex flex-col gap-4">
            {intro.lines.map((line, index) => {
              const state = index < ticked ? 'done' : index === ticked ? 'working' : 'waiting';
              return (
                <li key={line} className={`flex items-center gap-3 transition-opacity duration-300 ${state === 'waiting' ? 'opacity-50' : ''}`}>
                  {state === 'done' ? (
                    <Check className="h-6 w-6 shrink-0 animate-fade-in text-brand" aria-hidden="true" />
                  ) : state === 'working' ? (
                    <span className="grid h-6 w-6 shrink-0 place-items-center text-brand">
                      <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    </span>
                  ) : (
                    <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full border border-stroke-control" />
                  )}
                  <span className="text-[15px] font-medium leading-snug text-content-primary">{line}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-6 grid gap-2.5 pb-2">
        <button type="button" onClick={continueToPlans} disabled={!done} className={primaryButtonClass}>
          See plans
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <p
          className={`flex items-center justify-center gap-1.5 text-[13px] text-content-secondary transition-opacity duration-300 ${done ? '' : 'invisible'}`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          {MONEY_BACK_GUARANTEE_DAYS}-day money-back guarantee
        </p>
      </div>
    </section>
  );
}
