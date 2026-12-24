# Fan pages fill the whole phone screen (2026-12-24, v1.334.1 then v1.334.3, #1757, no flag)

The release page (`/m/<artist>/<release>`) and the buy page (`/buy/<token>`) share `Backdrop` in `components/fans/FanPage.tsx`.

- **Trap: never make the backdrop `fixed`.** iPhone Safari cuts a pinned layer off below the status bar and paints the gap with the page colour. The backdrop is `absolute`, as tall as the page, and scrolls with it.
- **Trap: the colour must be in the first bytes, never added by a script.** v1.334.1 read the cover in the browser and set the colour afterwards; on a real iPhone the strip stayed black. Now each route's `layout.tsx`, above its loading screen, renders `FanGround` and sets `themeColor`, so the loading screen is already in the cover's colour.
- The colour is the cover's average, dimmed so white text is at least 7:1 (`lib/cover-tint.ts`). The server reads it with `sharp` (`lib/cover-tint-server.ts`), keeps it per picture path, and gives up after 2.5 seconds to the dark ground; a failure is not kept.
- `load.ts` beside each page is wrapped in React `cache`, so the layout and the page share one read.
- `lib/cover-tint.test.ts` guards all of this.
- Checked on a production build with scripts turned off, in Chromium. Safari's own strip can only be checked on a real iPhone.
