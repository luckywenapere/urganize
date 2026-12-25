# One font everywhere: DM Sans (2026-12-25, v1.335.4, #1491, no flag)

Founder call: only one font for everything Urganize, the one in the logo. The screens already followed it (#1307, #1555). This moved the rest.

- **Emails the app sends:** `FONT_STACK` starts with DM Sans, and `renderEmail` adds `FONT_HEAD` (`lib/email/templates/theme.ts`) to `<head>`. The files are ours: `apps/web/public/email/fonts/`, opened to other sites by a header in `next.config.js`. Never rename or remove them: sent mail points at them.
- **Sign-in emails** (`supabase/templates/`): same font. The live copies change only when they are installed through the Management API (see the README there).
- **Limit:** Apple Mail loads the font. Gmail and Outlook drop web fonts, so people there see a plain system font, never a serif. Outlook on Windows would pick Times for an unknown first font, so it gets Arial by a comment only it reads.
- **Pictures:** the recap card, share posters, person card and the site's share images. All eight page cards now come from `apps/homepage/scripts/generate-share-cards.mjs`; five had been drawn elsewhere, in the old serif.
- **Plain pages** outside the app shell (crash page, offline page, song download message) name DM Sans too. Offline, it shows only if the browser already has the file.
- **Left alone:** the tick badge glyph (DM Sans has no tick), `packages/stageshow` (draws fake phones and code windows).
- DM Sans' static files have no naira sign, so that one character falls back in emails.

`lib/one-font-guard.test.ts` fails if a screen, email or picture names another font.
