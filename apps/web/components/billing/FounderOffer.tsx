import { FOUNDER_PHONE, FOUNDER_PHONE_HREF, GUARANTEE_LIMITS, GUARANTEE_PROMISE, GUARANTEE_PROOF } from '@urganize/pricing';

/** The number that dials the founder, signed. On its own under the Pay button at
 *  checkout, and inside the offer below. */
export function CallFounder({ className = '' }: { className?: string }) {
  return (
    <div className={`w-full text-center text-[13px] leading-snug text-content-secondary ${className}`}>
      <a
        href={FOUNDER_PHONE_HREF}
        className="motion-focus flex min-h-11 w-full items-center justify-center rounded-full border border-stroke-control px-4 text-[15px] font-semibold text-content-primary hover:bg-bg-elevated"
      >
        Call me to pay: {FOUNDER_PHONE}
      </a>
      <p className="mt-1">Oyin, founder</p>
    </div>
  );
}

/**
 * The founder's offer to a team that has not paid yet: the promise, its
 * limits, and a number that dials the founder. Paying online stays the main
 * button above it. Not for the iPhone app, which shows no prices.
 */
export function FounderOffer({ proof = false }: { proof?: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-1 text-center text-[13px] leading-snug text-content-secondary">
      <p className="text-balance text-sm font-medium text-content-primary">{GUARANTEE_PROMISE}</p>
      <p>
        {GUARANTEE_LIMITS}{' '}
        <a href="https://urganize.co/terms" target="_blank" rel="noopener noreferrer" className="motion-focus underline underline-offset-4 hover:text-content-primary">
          Terms apply
        </a>
      </p>
      <CallFounder className="mt-1.5" />
      {proof ? <p className="mt-2 text-balance text-content-primary">{GUARANTEE_PROOF}</p> : null}
    </div>
  );
}
