'use client';

/**
 * The Home tab of the three-tab phone row (#1621). Step 1 of the plan
 * (docs/notes/2026-12-18-phone-three-tabs-plan.md) only adds the tab; its cards
 * (the morning brief, the plan, what your team did) arrive in step 3. Until
 * then it says so plainly. Only accounts with three tabs on see it.
 */
export function HomeTabPane() {
  return (
    <div className="swipe-page mx-auto w-full max-w-[40rem] px-5 pt-6" data-home-tab>
      <div className="rounded-2xl border border-content-primary/[0.08] bg-bg-surface p-5">
        <h1 className="text-[20px] font-semibold text-content-primary">Home</h1>
        <p className="mt-2 text-[15px] leading-6 text-content-secondary">
          Your morning brief, your plan and what your team did will show here.
        </p>
      </div>
    </div>
  );
}
