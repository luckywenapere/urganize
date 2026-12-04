'use client';

// Pick your plan (#1516, page 9 of docs/mocks/onboarding-v4). eglitisX's
// paywall rules, which Oyin asked us to match: their own plan moving at the
// top, three sentences, plans that switch in place, every price in full, no
// timer, no tricks. It takes no money: the trial began when the team was made,
// so "Start my 3 days" only remembers the plan they picked
// (savePaywallPlanChoice), and the plan wall opens on it when the days are up.
// Never shown in the iPhone app (App Store rules): the page that hosts this
// skips it there.

import { useState } from 'react';
import { ArrowRight } from '@/components/icons';
import { PRICING_TIERS, SALES_CONTACT_EMAIL, formatTierPrice, type PricingTierId } from '@urganize/pricing';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { CAREER_PLAN_TABS, type CareerDraft, type CareerWho, rosterPreview } from '@/lib/career-onboarding';
import { planLimitLines } from '@/lib/onboarding-landing';
import { savePaywallPlanChoice } from '@/lib/onboarding-paywall';
import { TEAM_TRIAL_DAYS } from '@/lib/team-billing';
import { initialsOf, primaryButtonClass, surfaceClass } from './OnboardingFrame';
import { SHELL_CLASS } from './ProjectSteps';

type Interval = 'monthly' | 'annual';

/** This week across their artists: the first step of each, ticking over. Their own data. */
function Motion({ draft, today }: { draft: CareerDraft; today: string }) {
  const rows = rosterPreview(draft, today)
    .map((entry) => ({ name: entry.name, step: entry.steps[0] }))
    .filter((row) => row.step)
    // Artists with something coming lead; a 'nothing planned' row only fills a gap.
    .sort((x, y) => Number(x.step?.when === 'any time') - Number(y.step?.when === 'any time'))
    .slice(0, 3);
  if (!rows.length) return null;
  return (
    <div aria-hidden="true" className={`${surfaceClass} career-motion shrink-0 rounded-2xl p-3.5`}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-content-primary">Up next</span>
        <span className="font-mono text-[11px] text-content-secondary">
          {draft.artists.length} {draft.artists.length === 1 ? 'artist' : 'artists'}
        </span>
      </div>
      <ul className="mt-2.5 grid gap-1.5">
        {rows.map((row, index) => (
          <li key={row.name} className="flex items-center gap-2 rounded-lg bg-bg-hover px-2.5 py-2 text-[13px] text-content-primary">
            <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full border-[1.5px] border-content-tertiary">
              <span className={`career-tick career-tick-${index} h-2 w-2 rounded-full bg-brand`} />
            </span>
            <span className="min-w-0 flex-1 truncate">{row.step.title}</span>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand/15 text-[9px] font-semibold text-brand">
              {initialsOf(row.name)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlanRow({
  tier,
  interval,
  selected,
  onPick,
}: {
  tier: PricingTierId;
  interval: Interval;
  selected: boolean;
  onPick: () => void;
}) {
  const definition = PRICING_TIERS[tier];
  const line = planLimitLines(tier)[0] ?? definition.audience;
  if (definition.contactSales) {
    return (
      <a
        href={`mailto:${SALES_CONTACT_EMAIL}?subject=${encodeURIComponent('Urganize for our label')}`}
        className={`${surfaceClass} flex min-h-[64px] items-center gap-3 rounded-xl px-4 py-3 hover:bg-bg-hover`}
      >
        <span aria-hidden="true" className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-content-primary">{definition.label}</span>
          <span className="block text-[12.5px] text-content-secondary">{line}</span>
        </span>
        <span className="shrink-0 text-[14px] font-semibold text-brand">Talk to us</span>
      </a>
    );
  }
  const price = formatTierPrice(tier, interval) ?? '';
  const [amount, per] = price.split('/');
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={`motion-press flex min-h-[64px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-fast ${
        selected ? 'border-brand bg-brand/10' : 'border-stroke-control bg-bg-surface app-glass hover:bg-bg-hover'
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${selected ? 'border-brand bg-brand' : 'border-content-tertiary'}`}
      >
        {selected ? <span className="h-2 w-2 rounded-full bg-content-inverse" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-content-primary">{definition.label}</span>
        <span className="block text-[12.5px] text-content-secondary">{line}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-mono text-[15px] font-medium text-content-primary">{amount}</span>
        <span className="block text-[11px] text-content-secondary">a {per}</span>
      </span>
    </button>
  );
}

function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-11 rounded-full bg-bg-hover p-1 text-[13.5px] font-semibold">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={`flex flex-1 items-center justify-center rounded-full transition-colors duration-fast ${
            option.value === value ? 'bg-bg-surface text-content-primary shadow-sm' : 'text-content-secondary'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function firstBuyable(tiers: readonly PricingTierId[]): PricingTierId {
  return tiers.find((tier) => !PRICING_TIERS[tier].contactSales) ?? tiers[0];
}

export function CareerPlanScreen({
  draft,
  today,
  onDone,
}: {
  draft: CareerDraft;
  today: string;
  onDone: () => void;
}) {
  const startTab: CareerWho = draft.who ?? 'manager';
  const [tab, setTab] = useState<CareerWho>(startTab);
  const [interval, setPayInterval] = useState<Interval>('monthly');
  const tiers = CAREER_PLAN_TABS.find((item) => item.value === tab)?.tiers ?? CAREER_PLAN_TABS[1].tiers;
  const [picked, setPicked] = useState<PricingTierId>(firstBuyable(tiers));
  const chosen = tiers.includes(picked) && !PRICING_TIERS[picked].contactSales ? picked : firstBuyable(tiers);

  const start = () => {
    savePaywallPlanChoice({ tier: chosen, interval });
    captureAnalyticsEvent({ name: 'onboarding_plan_chosen', properties: { tier: chosen, interval, tab } });
    onDone();
  };

  return (
    <section aria-labelledby="career-plan" className={`${SHELL_CLASS} min-h-[calc(100dvh-7.5rem)] gap-4 md:min-h-0`}>
      <Motion draft={draft} today={today} />
      <div>
        <h1 id="career-plan" className="text-balance font-display text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-content-primary">
          {draft.who === 'artist' ? 'Your music is ready.' : 'Your roster is ready.'}
        </h1>
        <p className="mt-2 text-pretty text-[15px] leading-relaxed text-content-secondary">
          Pick the plan you’ll keep. Use everything for {TEAM_TRIAL_DAYS} days, no card needed. Change or cancel any time in Settings.
        </p>
      </div>
      <Segments
        label="Who it’s for"
        options={CAREER_PLAN_TABS.map((item) => ({ value: item.value, label: item.label }))}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setPicked(firstBuyable(CAREER_PLAN_TABS.find((item) => item.value === next)?.tiers ?? tiers));
        }}
      />
      <div role="radiogroup" aria-label="Plans" className="grid gap-2">
        {tiers.map((tier) => (
          <PlanRow key={tier} tier={tier} interval={interval} selected={tier === chosen} onPick={() => setPicked(tier)} />
        ))}
      </div>
      <Segments
        label="How often you pay"
        options={[
          { value: 'monthly' as const, label: 'Monthly' },
          { value: 'annual' as const, label: 'Yearly · 2 months off' },
        ]}
        value={interval}
        onChange={setPayInterval}
      />
      <div className="flex-1" />
      <div className="grid gap-1">
        <button type="button" onClick={start} className={`${primaryButtonClass} inline-flex items-center justify-center gap-2`}>
          Start my {TEAM_TRIAL_DAYS} days
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="text-center text-[13px] text-content-secondary">Nothing to pay today. No card needed.</p>
      </div>
    </section>
  );
}
