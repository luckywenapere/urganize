# Fan pages fill the whole phone screen (2026-12-24, v1.334.1, #1757, no flag)

The release page (`/m/<artist>/<release>`) and the buy page (`/buy/<token>`) share `Backdrop` in `components/fans/FanPage.tsx`.

- **Trap: never make the backdrop `fixed`.** iPhone Safari cuts a pinned layer off below the status bar and paints the gap with the page colour, which left black strips. The backdrop is `absolute`, as tall as the page, and scrolls with it. `lib/cover-tint.test.ts` guards this, the two loading screens included.
- The page background and the `theme-color` tag take one colour averaged from the cover (`lib/cover-tint.ts`), dimmed so white text is at least 7:1. Both ends of the page fade into it. Until the cover is read, or if it can't be, it is the old dark ground.
- Reading the colour does not download the cover a second time (measured in Chromium with the store's cache headers: one full download, one 304).
- Not checked on a real iPhone when written: only in Chromium at phone and desktop sizes.
