# White glass cards across the app (2026-12-05, v1.318.0, #1562, no flag)

Oyin approved the white glass card on the direct-to-fan mock (#1544) and asked
for it on every card, sheet and panel, light and dark, with no green accent.
Mock: `docs/mocks/glass-cards/mock.html` (v2, approved 5 Dec 2026).

## The tokens (one place: `apps/web/app/globals.css`)

| Token | Light | Dark | Tailwind |
|---|---|---|---|
| `--glass-fill` | white 60% | white 8% | `bg-glass` |
| `--glass-strong` | white 90% | rgb(30 30 32) 90% | `bg-glass-strong` |
| `--glass-rim` | white 85% | white 16% | `border-glass-rim` |
| `--glass-bowl`, `--glass-lip`, `--glass-drop` | ink 7%, white 95%, ink 8% | black 35%, white 12%, black 30% | `shadow-glass` (via `--shadow-glass`) |
| `--glass-blur` | 14px | 14px | `backdrop-blur-glass` |
| `--tile` | ink 6% | white 8% | `bg-tile` |
| `--field` | white 70% | white 6% | `bg-field` |

Dark values sit in the first `:root` block, light in `html[data-theme='light']`.
The Tailwind names are in `packages/config/tailwind/preset.js`.

**New code:** put `surface-glass` on a card, sheet or panel (it sets fill, rim,
bowl and blur, in the components layer so utilities still win). Add
`surface-glass-strong` when it floats over other content. The shadcn `Card`
uses `surface-glass`.

## How the 700-odd existing cards follow without an edit

- `bg-bg-surface` (no alpha) is a colour function in the preset that reads
  `var(--surface-fill)`. The app shell (`html[data-app-shell]`) sets it to the
  glass. Anything that floats (`.fixed`, a bottom sheet's `rounded-t-*`,
  `role=dialog|menu|listbox`, `aria-modal`) gets `--glass-strong`, so page text
  never shows through words on top. Inputs, textareas and selects get
  `--field` and keep `border-stroke-control`. Outside the app shell (public
  pages) the fallback is the old solid surface. `bg-bg-surface/95` and other
  explicit alphas still mean that alpha of the solid surface.
- A rounded `bg-bg-surface` also gets the bowl shadow and blur, and its hairline
  border (`border-border`, `border-stroke-*`) becomes the rim. A brand or status
  border (selected, error) is left alone.
- Every rule is (0,1,0) or lower, and the shadow is written through
  `--tw-shadow` with Tailwind's ring variables, so hover, focus, selected rings
  and per-width utilities still win.
- Light `--color-bg-surface` and `--color-bg-elevated` are white now (they were
  cream), so solid surfaces match the white glass.

## No green

`--color-brand` is ink (26 22 17) in light and near white (242 242 240) in all
dark blocks; the `--brand-primary*` hex set and `--border-focus` follow. So
every `bg-brand`, `text-brand`, `bg-brand/10` tile and focus ring is ink or
grey. Status colours keep their meaning (success stays green, warning amber,
error red), as decided on the mock. The public pages (press kit, `/p`, claim,
brief share, capture, credits islands) keep their own palette, also as decided.

## Home on a computer

My tasks, Delegated, Team and Artists each sit on a glass card (`HOME_CARD` in
`components/home-desktop/home-style.ts`), and the two task cards sit 24px apart.
`HomeDesktopSkeleton` uses the same cards. The chat card has its own glass.

## Traps

- `lib/text-contrast.test.ts` holds text and the accent at 4.5:1 on the glass
  blend in both themes, and fails if the accent turns green again.
- `bg-surface` is glass for EVERY utility, not only `bg-`: `text-`, `ring-` and
  `border-bg-surface` would be see-through. Use `ring-bg-elevated` (solid) for
  avatar cut-out rings and `text-content-inverse` for text on `bg-brand`.
  Never `text-white` or `text-black` on the accent: it is ink in light and
  near white in dark.
- Blur on many cards costs paint time on slow phones. Not measured yet.
- Team chat name colours (one is emerald) are identity colours, not the accent,
  and were left.
