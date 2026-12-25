'use client';

// Plan wall v2 (#1612, founder-approved mock docs/mocks/plan-wall-v2): one
// headline and one line, plan rows where the chosen one is solid, three ticks,
// one button, and the first charge in plain words under it. Every word and
// number comes from lib/plan-wall-v2.ts; this file only lays them out.
// TeamWall still owns who sees the wall and what a tap on the button does.

import { useMemo, useState } from 'react';
import { PRICING_TIERS, type BillingInterval, type PriceListVersion, type PricingCurrencyCode, type PricingTierId } from '@urganize/pricing';
import { AlertTriangle, Check, CheckCircle2, Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { FounderOffer } from '@/components/billing/FounderOffer';
import { cn } from '@/lib/utils';
import { onRadioGroupKeyDown } from '@/lib/radio-group-keys';
import type { CountableLimitKey } from '@/lib/entitlements';
import {
  YEARLY_SAVING,
  WALL_HONEST_LINE,
  planRowDay,
  planRowPrice,
  planRowWho,
  planTicks,
  wallBandTier,
  wallBandText,
  wallChoices,
  wallCharge,
  wallHeading,
  wallSmallPrint,
  wallTalk,
  wallUpgradeCharge,
  type WallSituation,
  type WallV2Facts,
} from '@/lib/plan-wall-v2';

export type PlanWallV2Props = {
  situation: WallSituation;
  /** The plans to show, in pricing order: what checkout can charge, plus Label
   *  for a team too big for those (wallOffer). */
  offered: readonly PricingTierId[];
  /** The plan we suggest for this team. It opens picked and carries the band. */
  recommended: PricingTierId | null;
  /** The team's plan now. Moving up only. */
  currentTier: PricingTierId | null;
  /** The tap changes a paid plan (TeamWall's isPlanChangeForTeam), charged as
   *  the difference for the days left. Otherwise it is a full-price checkout. */
  isPlanChange: boolean;
  persona: string | null;
  need: CountableLimitKey | null;
  usage: { artists: number | null; seats: number | null; activeReleases: number | null } | null;
  facts: WallV2Facts | null;
  currency: PricingCurrencyCode;
  introMonthsLeft: number;
  /** The price list this team buys from (#1837). */
  priceList?: PriceListVersion;
  interval: BillingInterval;
  onInterval: (interval: BillingInterval) => void;
  /** The plan the person tapped before, if any (the sign-up paywall's choice). */
  initialTier: PricingTierId | null;
  /** A null period means "the one the team pays on now", for the server to read. */
  onPay: (tier: PricingTierId, interval: BillingInterval | null) => void;
  busy: boolean;
  error: string | null;
  /** A change that finished without a payment page. */
  done: string | null;
  onWhatsApp: () => void;
};

const PERIODS: readonly { id: BillingInterval; label: string }[] = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'annual', label: 'Yearly' },
];

export function PlanWallV2(props: PlanWallV2Props) {
  const { situation, offered, recommended, currentTier, facts, currency } = props;
  // Which plans, which period, and how the tap is charged: one rule, so the
  // rows, the switch and the line under the button agree (lib/plan-wall-v2.ts).
  const mode = useMemo(
    () =>
      wallChoices({
        situation,
        currentTier,
        offered,
        isPlanChange: props.isPlanChange,
        planInterval: facts?.planInterval,
        selectedInterval: props.interval,
      }),
    [situation, currentTier, offered, props.isPlanChange, facts?.planInterval, props.interval]
  );
  const { choices, moveUp } = mode;
  const interval = mode.displayInterval;
  const [picked, setPicked] = useState<PricingTierId | null>(null);
  // Derived, never corrected in an effect: the list arrives late, and a stored
  // pick must not name a plan that is not on it.
  // The suggestion already starts from the plan they tapped at sign-up and moves
  // up until one holds the team, so it wins: the old tap may be too small now.
  const start = recommended ?? props.initialTier;
  const chosen =
    picked && choices.includes(picked) ? picked : start && choices.includes(start) ? start : (choices[0] ?? null);
  const now = useMemo(() => new Date(), []);

  const heading = wallHeading({
    situation,
    facts,
    now,
    need: props.need,
    currentTier: moveUp ? currentTier : null,
    targetTier: moveUp ? chosen : null,
    usage: props.usage,
  });
  const talk = chosen ? wallTalk(chosen) : null;
  const charge = !chosen
    ? null
    : talk
      ? talk
      : mode.prorated
        ? wallUpgradeCharge({ tier: chosen, interval, currency, quote: facts?.upgradeQuotes?.[chosen], priceList: props.priceList, now })
        : wallCharge({ tier: chosen, interval, currency, introMonthsLeft: props.introMonthsLeft, priceList: props.priceList, now });
  const rows: PricingTierId[] = moveUp && currentTier ? [currentTier, ...choices] : choices;
  const bandTier = wallBandTier(recommended, choices, moveUp);
  const band = wallBandText(situation, props.persona, bandTier);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-[28px] leading-[1.1] text-balance text-content-primary sm:text-[36px]">{heading.headline}</h1>
        <p className="text-[13px] leading-snug text-balance text-muted-foreground sm:text-[15px]">{heading.line}</p>
      </header>

      {mode.showPeriod ? (
        <div
          role="group"
          aria-label="How often you pay"
          className="surface-glass mx-auto grid h-11 w-full max-w-[360px] grid-cols-2 items-center rounded-lg p-1"
        >
          {PERIODS.map((period) => {
            const on = interval === period.id;
            return (
              <button
                key={period.id}
                type="button"
                aria-pressed={on}
                onClick={() => props.onInterval(period.id)}
                className={cn(
                  'motion-focus inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-sm font-medium',
                  // Solid, like the picked plan. The page colour on the glass was
                  // 1.06 to 1 in light and 1.27 in dark: nobody could see it (#1694).
                  on ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'
                )}
              >
                {period.label}
                {period.id === 'annual' ? (
                  <span
                    className={cn(
                      'rounded px-1.5 py-px text-[11px] font-semibold',
                      on ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/15 text-primary'
                    )}
                  >
                    {YEARLY_SAVING}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div
        role="radiogroup"
        aria-label="Choose a plan"
        className="flex flex-col gap-2 pt-1 sm:gap-2.5"
        onKeyDown={(event) => {
          const index = chosen ? choices.indexOf(chosen) : 0;
          onRadioGroupKeyDown(event, Math.max(0, index), (next) => setPicked(choices[next] ?? null));
        }}
      >
        {rows.map((tier) => {
          const isCurrent = moveUp && tier === currentTier;
          const on = !isCurrent && tier === chosen;
          const price = planRowPrice(tier, interval, currency, props.priceList);
          const day = on ? planRowDay(tier, interval, currency, props.priceList) : null;
          const soft = on ? 'text-primary-foreground/80' : 'text-muted-foreground';
          const tag = isCurrent ? 'Your plan now' : tier === bandTier ? band : null;
          const row = (
            <>
              {tag ? (
                <span
                  className={cn(
                    'absolute -top-2.5 right-3 inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold',
                    isCurrent
                      ? 'border border-input bg-background text-muted-foreground'
                      : on
                        ? 'border border-primary-foreground/40 bg-background text-foreground'
                        : 'bg-primary text-primary-foreground'
                  )}
                >
                  {tag}
                </span>
              ) : null}
              <span className="flex items-center gap-3">
                {isCurrent ? (
                  <span className="size-5 shrink-0" aria-hidden="true" />
                ) : on ? (
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary" aria-hidden="true">
                    <Check className="size-3.5" />
                  </span>
                ) : (
                  <span className="size-5 shrink-0 rounded-full border-2 border-input" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-semibold leading-tight">{PRICING_TIERS[tier].label}</span>
                    {price ? (
                      <span className="whitespace-nowrap text-[15px] font-semibold tabular-nums">
                        {price.amount}
                        <span className={cn('text-[13px] font-normal', soft)}>{price.per}</span>
                      </span>
                    ) : null}
                  </span>
                  <span className={cn('mt-0.5 flex items-baseline justify-between gap-2 text-[13px] leading-snug', soft)}>
                    <span className="truncate">{planRowWho(tier)}</span>
                    {price?.monthly ? <span className="whitespace-nowrap text-[11px] tabular-nums">{price.monthly}</span> : null}
                  </span>
                </span>
              </span>
              {day ? <span className="mt-1.5 block pl-8 text-[13px] font-semibold leading-snug tabular-nums">{day}</span> : null}
              {on ? (
                <span className="mt-3 flex flex-col gap-1.5 border-t border-primary-foreground/20 pt-3 sm:grid sm:grid-cols-3 sm:gap-x-4">
                  {planTicks(tier, interval, currency).map((tick) => (
                    <span key={tick} className="flex items-start gap-2 text-sm leading-snug">
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{tick}</span>
                    </span>
                  ))}
                </span>
              ) : null}
            </>
          );
          if (isCurrent) {
            return (
              <div key={tier} className="surface-glass relative rounded-xl px-4 py-2.5 text-left text-content-primary opacity-80">
                {row}
              </div>
            );
          }
          return (
            <button
              key={tier}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              disabled={props.busy}
              onClick={() => setPicked(tier)}
              className={cn(
                'motion-focus relative block w-full rounded-xl border px-4 text-left',
                on
                  ? 'border-primary bg-primary py-3 text-primary-foreground shadow-md'
                  : 'surface-glass py-2.5 text-content-primary hover:border-input'
              )}
            >
              {row}
            </button>
          );
        })}
      </div>


      {/* One button. On a phone it stays at the bottom of the screen with the
          charge line, so the price of the tap is always in view. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col items-center gap-2.5 border-t border-stroke-default bg-bg-base/80 px-4 pb-4 pt-3 backdrop-blur-lg sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:pt-2 sm:backdrop-blur-none">
        {props.error ? (
          <p role="alert" className="flex w-full max-w-[420px] items-start gap-2 rounded-lg border border-status-error/40 bg-status-error/10 px-3.5 py-3 text-sm text-content-primary">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-status-error" aria-hidden="true" />
            <span>
              <span className="block font-medium">{props.error}</span>
              <span className="block text-[13px] text-muted-foreground">You were not charged. Tap the button to try again.</span>
            </span>
          </p>
        ) : null}
        {props.done ? (
          <p className="flex w-full max-w-[420px] items-start gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{props.done}</span>
          </p>
        ) : null}
        {chosen && charge ? (
          <>
            <Button
              type="button"
              size="lg"
              className="h-12 w-full max-w-[420px] rounded-lg text-[15px] font-semibold"
              disabled={props.busy}
              onClick={() => (talk ? props.onWhatsApp() : props.onPay(chosen, mode.payInterval))}
            >
              {props.busy ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Opening the payment page
                </>
              ) : (
                charge.button
              )}
            </Button>
            <p className="max-w-[460px] text-center text-[13px] leading-snug text-muted-foreground">
              <b className="font-semibold text-foreground">{charge.lead}</b> {charge.rest}
            </p>
          </>
        ) : null}
      </div>

      {/* Label as the picked plan is already the WhatsApp button above. */}
      {talk ? null : (
        <>
          <p className="text-center text-[13px] leading-snug text-content-primary">{wallSmallPrint(currency)}</p>
          {situation === 'first_plan' ? (
            <div className="flex flex-col gap-1">
              <p className="text-balance text-center text-[13px] leading-snug text-content-secondary">{WALL_HONEST_LINE}</p>
              <FounderOffer proof />
            </div>
          ) : null}
          <p className="text-center text-[13px] text-content-primary">
            Running a label?{' '}
            <button
              type="button"
              onClick={props.onWhatsApp}
              className="motion-focus inline-flex min-h-11 items-center font-semibold text-content-primary underline underline-offset-4 hover:text-brand"
            >
              Talk to us on WhatsApp
            </button>
          </p>
        </>
      )}
    </div>
  );
}

/** The wall while its facts load: the same blocks in the same order. */
export function PlanWallV2Skeleton({ rows = 4, period = true }: { rows?: number; period?: boolean }) {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-4">
      <div className="flex flex-col items-center gap-2">
        <div className="h-7 w-4/5 rounded bg-bg-elevated sm:h-10" />
        <div className="h-4 w-3/5 rounded bg-bg-elevated sm:h-5" />
      </div>
      {period ? <div className="mx-auto h-11 w-full max-w-[360px] rounded-lg bg-bg-elevated" /> : null}
      <div className="flex flex-col gap-2 pt-1 sm:gap-2.5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className={cn('rounded-xl bg-bg-elevated', index === 0 ? 'h-[182px] sm:h-[136px]' : 'h-[62px]')} />
        ))}
      </div>
      <div className="flex flex-col items-center gap-2.5 pt-2">
        <div className="h-12 w-full max-w-[420px] rounded-lg bg-bg-elevated" />
        <div className="h-4 w-3/4 max-w-[400px] rounded bg-bg-elevated" />
      </div>
      <div className="mx-auto h-3 w-2/3 max-w-[360px] rounded bg-bg-elevated" />
      <div className="mx-auto h-[212px] w-full max-w-[420px] rounded-xl bg-bg-elevated" />
      <div className="mx-auto h-11 w-1/2 max-w-[260px] rounded bg-bg-elevated" />
    </div>
  );
}
