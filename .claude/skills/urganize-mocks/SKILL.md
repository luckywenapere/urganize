---
name: urganize-mocks
description: How to build an Urganize mock (any screen, flow or page drawn before any code). Use whenever a session makes or changes a mock, a mockup, a design option or a screen preview for Urganize, including "mock it first", "show me a mock", "design this", or any new Urganize feature (mocks come before code). Holds the house look (DM Sans like the logo, the real wordmark, the wallpaper, 60% glass cards, shadcn/ui), the starter kit, and the checks to run before showing it. Never start from docs/mocks/song-to-review or any mock from before 15 Nov 2026.
---

# Urganize mocks

Every feature starts as a mock, before any code is written. Since 25 December
2026 the mock does not wait for Oyin's yes when Oyin asked for the work: hold it
to the rules here, build it, and show it once it is live. Prices, payments,
sign-in, security, database changes, cost, messages to people and features Oyin
never asked for still need a yes (`docs/notes/2026-12-24-unattended-work.md`).
Oyin has had to repeat the look rules more than once, so they live here. Follow
all of them every time, without being asked.

## The look (same as the app, never a generic one)

Check these against the code when in doubt: `apps/web/app/layout.tsx` (fonts),
`apps/web/app/globals.css` (tokens, wallpaper, cards), `apps/web/components/ui/`
(shadcn primitives).

1. **One font family: DM Sans, the Urganize logo's family.** Body and UI in DM
   Sans. Headlines and big numbers are DM Sans bold with -0.02em tracking (the
   app's `--font-display`). Dates, counts, statuses and IDs are DM Sans
   with tabular figures. Never DM Mono, Young Serif, Instrument Sans or Space Mono: the app retired them on
   2026-11-15 (#1307).
2. **The real logo.** Use `apps/web/public/images/urganize-logo.png` (cream
   wordmark), inverted on light like `.app-wordmark`. Never draw a "U" square
   or type "Urganize" as a stand-in logo.
3. **The wallpaper behind the page.** Light theme = the day picture, dark = the
   night sky (`apps/web/public/images/wallpapers/`), with the same scrims as
   globals.css (day: cream gradient .25/.58/.70; night: rgba(2,4,10,.36 to .52)).
4. **Cards are 60% glass, as on Home.** Fill `rgb(var(--color-bg-surface) / 0.6)`
   (dark: `rgba(13, 18, 14, 0.5)`), `backdrop-filter: blur(14px)`, a hairline
   border (stroke at about 8%), `shadow 0 6px 16px rgba(26,22,17,.06)`,
   `rounded-xl`. Top bars and sticky bars: `bg-base / 0.42` with `blur(18px)`
   (dark: `rgba(6,9,10,.34)`). Inputs and choice rows inside a card use a soft
   card fill (about 50%), not a solid block.
5. **shadcn/ui (new-york).** Build from the registry components' real class
   strings (Button, Card, Badge, Input, Checkbox, Tabs, Alert, Separator...),
   themed with the app's tokens. Tailwind compiled into the file so it opens
   offline. Icons are custom drawn in one set, inspired by shadcn, never stock
   library icons dropped in (founder rule, 25 Dec 2026).
6. **Tokens from globals.css, light and dark.** Brand green `20 100 58` (light)
   / `127 217 154` (dark). Over the wallpaper the secondary text is darker in
   light (`44 40 34`) and lighter in dark (`214 211 203`). Never hardcode a
   colour that only works in one theme. Every mock has a Dark/Light toggle.
7. **Better than today, not a copy.** Clearer hierarchy, better spacing, one
   obvious action per screen, tap targets at least 44px, phone first (375px
   frame, 16px gutters, no sideways scroll).

## Reference apps: borrow the pattern, never the brand

Two apps to look at when laying out a screen (added 2026-12-18, Oyin, from
@jaimintf's "give Claude the design system of top apps" boards). Take their
layout and rhythm only. Colours, fonts, logo and copy stay Urganize's, and
their "Join for free" / "Get started" buttons are banned words here.

**Strava** (the closest fit: a feed of real work done by a team)
- Activity feed: one card per event, who did it and when on top, then two or
  three big facts in a row (label small and grey over the number), then
  reactions and actions in one quiet row at the bottom. Use it for Home, team
  activity and the rollout timeline.
- Paywall: one headline, a short line, two plan rows with the chosen one solid
  and dark and the other outlined, one full-width button, and the exact date
  the card is charged written under it. Use it for the plan wall.
- Welcome: one picture of the product in use, one sentence, one main button
  and one text link. Nothing else.

**Duolingo** (the closest fit: onboarding and "what do I do next")
- A path: one current step, big and highlighted with a "Continue" label over
  it, the done steps behind it and the locked ones greyed out. Use it for the
  first-rollout steps and any checklist where order matters.
- A slim stat row at the top (streak, counts) with an icon and a number each,
  no labels. Use it for the release countdown and tasks left.
- Paywall: a "Recommended" band on the best plan card, three ticked benefits
  per plan, one outlined button each.

## Copy in mocks

Plain words a fifth grader understands. No em dashes. Urganize is a waitlist
beta: never "start free", "sign up", "get started". Say "deliver", not "ship".
No hype. Names and numbers are made up and the mock says so.

## The kit

Start from `docs/mocks/feedback-form/build.js` or `docs/mocks/founder-crm/build.js`
(the approved references; both already do points 1 to 6; founder-crm has the
Admin shell, phone and computer, and puts the wallpapers inside `mock.html`). Copy it into `docs/mocks/<slug>/`, keep the primitives and
the `<style>`/wallpaper/logo blocks, and replace the screens. Setup once in the
folder: `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then
`node build.js`. The older kits still load stock icons from `lucide-static`:
use them only as a drawing reference and replace them in a new mock. Delete the generated `src.html`, `in.css`, `out.css`,
`tailwind.config.js` and any `package.json` before committing; commit only
`build.js` and `mock.html`. **Never start from `docs/mocks/song-to-review/build.js` or any mock dated
before 15 Nov 2026** (founder call, 3 Dec 2026): they use retired fonts, flat
backgrounds and solid cards.

## What every mock page contains

- A header: "Mock vN · date · issue #N", a title, one or two lines on what it is.
- Decision cards: where it lives, where data goes, what changed and why.
- The screens: phone first, then desktop, including the empty, error and done
  states, not just the happy path.
- "What I chose": the open questions, what you picked and why. Add "What I need
  from you" only for something that still needs Oyin's yes, as a yes/no.
- "Measured vs assumed".

## Before showing it

1. Screenshot it in both themes with Playwright (deviceScaleFactor 1) and look
   at every screen. Check a 390px-wide viewport has no sideways scroll.
2. Run the `design:design-critique` skill on it, fix what it finds, and tell
   Oyin in one line what changed.
3. Send it with SendUserFile (`display: 'render'`), commit it on the working
   branch, and carry on to the code. Stop for a yes only if Oyin asked to see the
   mock first, or for the part that still needs one.
