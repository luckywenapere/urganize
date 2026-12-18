# A short screen before the plan wall (2026-12-18, v1.319.0, #1609, no flag)

Oyin approved `docs/mocks/paywall-value-screen` (v2) on 18 Dec 2026. The idea came from an X post by @xburak: do not show the paywall straight after onboarding; show a short screen of what the paid plan gives first. He reported better paid rates in about 5 apps. Nothing about our own numbers is known yet.

## What it does

- Since 5 Dec (#1549, no trial) a new team that has not paid goes from onboarding straight to the plan wall. Now `sendToPlansIfUnpaid` (`app/onboarding/OnboardingPageClient.tsx`) opens the screen `paywall_intro` first; its one button, "See plans", goes to `/locked` as before. The wall is unchanged.
- `PaywallIntroScreen` (`components/onboarding/`): a glass card (`surface-glass`), an eyebrow ("Almost there, Kemi"), a title, three short lines that tick in 900 ms apart (about 3 s in all), then "See plans" and the money-back line. The title says "Getting ... ready" until the last line ticks. With reduced motion everything shows at once.
- The words are `paywallIntro` in `lib/paywall-intro.ts` (pure, tested), built from the onboarding answers (`CareerDraft`): one artist with music out names the day ("Your release on 14 Feb, week by week"); an artist speaks as "you"; a roster counts its artists; no answers still reads well. No descriptions under the lines (Oyin, v2: a clear title does that job), and the assistant is not named.
- Never in the iPhone app (no prices there): it goes straight to `/locked` as before.
- Shown every time onboarding sends an unpaid team to the wall, not once per account: a person who comes back to onboarding unpaid sees it again on the way.
- Device Back holds on this screen, like the team screens.

## Decided

- Every new team sees it, not half (Oyin took the recommendation): about 22 new teams a month is too few for a split test. Compare the paid rate of new teams before and after 18 Dec.
- It waits for a tap; it never moves on by itself.

## Events

`onboarding_paywall_intro_viewed` (`artists`), `onboarding_paywall_intro_continued` (`seconds_on_screen`).

## Not checked

The iPhone app, and production.
