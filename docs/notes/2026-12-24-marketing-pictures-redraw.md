# Marketing pictures and animations redrawn (2026-12-24, #1762)

Every product picture and all five homepage animations on the marketing site still showed the old green and cream app. They now show today's app: white glass over the day picture, black accents, DM Sans, and Home, Ask Chappi and Crew in the menu.

## What to know

- **One look in both site themes.** The site is dark; the pictures and loops use the app's light look, like the /download pictures. `light` and `dark` in each `ProductShot` point to the same file and the `-dark` files are gone. The story, hero and demo loops no longer take a `theme`.
- **The page pictures are drawn, not captured.** The demo account's real screens show real curators' names and photos, which must not go on a marketing page. The one source for all 21 is `docs/mocks/marketing-pictures/pics.html`.
- **The desktop app has no artists list.** Only the phone has an Artists tab, so the roster is always drawn on a phone. Do not draw a desktop roster table again.
- **No Earnings tab in the curator picture:** paid pitching is off in production.
- `/brand` has four real captures of the demo account (`workspace-releases` is Home, `workspace-tasks` is a drop's plan), light and dark.
- `public/images/wallpapers/day-app.webp` is the app's day wallpaper at 1600x900, used by all five loops.

## Retaking

- **Page pictures:** edit `pics.html`, open it in headless Chrome at device scale factor 2, add the class `on` to one `.pic` at a time (its id is the file name, `window.LIST` has the sizes), capture with a transparent background, save as WebP quality 84.
- **Loop stills:** the recipe in `2026-11-01-hero-loop.md` ("Retaking the stills"), light only. Hero 1000x560 at 2.7x and 358x540 at 3x. Demo 720x440 at 2.5x and 358x580 at 3x. Story 560x400 (late: 560x380) and 358x430 / 358x420 / 358x380 at 2x.
- Run a loop still once with nothing else running: a busy laptop makes the capture time out.
