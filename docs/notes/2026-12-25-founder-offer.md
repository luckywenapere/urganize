# The founder's offer: double your first month back (2026-12-25, v1.335.5, #1829, no flag)

"Drop your song on your date. If you don't, I'll give you double your money back." It replaced the 30-day money-back guarantee (#1549). Oyin chose the words, the terms and the phone number.

- **One source:** `GUARANTEE_PROMISE`, `GUARANTEE_LIMITS`, `GUARANTEE_SENTENCE`, `GUARANTEE_CLAIM_DAYS`, `GUARANTEE_SINCE` and `FOUNDER_PHONE` in `packages/pricing`.
- **In the app:** `components/billing/FounderOffer.tsx`, on the screen before the plans (`PaywallIntroScreen`) and on the plan wall for a first plan only. Paying online stays the main button. Never in the iPhone app, which shows no prices.
- **Proof line** (`GUARANTEE_PROOF`), on the plan wall only: a real drop by an artist who agreed to be named.
- **At checkout** (v1.335.6, #1835): `CallFounder`, the call button alone, sits under the Pay button on phone and computer. Not on a plan change.
- **On the site:** the pricing page, the first question, `PRIMARY_CTA` and the terms.
- **The terms:** every step of one release plan ticked done, the song still missed its date, an email within 30 days of that release date, double the first month only, once per team. Teams that first paid before 25 December 2026 keep the 30-day guarantee.
- The promise leaves the steps to the terms page on purpose, so it must always carry the "Terms apply" link.
- Claims are paid by hand. Nothing checks or pays them automatically, and calls are not counted in analytics.
