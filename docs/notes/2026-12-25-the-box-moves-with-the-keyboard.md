# The assistant box moves with the iPhone keyboard (2026-12-25, v1.335.3, #1826, no flag)

Reported with a screenshot from iPhone Safari: the box jumps when the keyboard opens, and rests far above it. Follows #1701.

## What was wrong

1. iOS reports the visible height only when the keyboard has finished sliding. The box waited for it, so it sat behind the keyboard and then leapt about 350px in one frame. #1701 had taken out the glide.
2. Safari's address pill was cleared twice. The Dec 23 recording had `visualViewport` counting the pill's strip as visible, so 3rem was always added. In the Dec 25 screenshot the visible height already ended at the top of the pill (worked out from both the box and the end of the chat). Both happen.
3. The line under the box was removed on open, so the box dropped 22px before it rose.
4. On close, the box was hidden for a frame or two.

## What it does now

- `lib/keyboard-memory.ts` remembers the visible height with the keyboard up, per screen width, in localStorage. A tap on the box moves it there at once. The real reading corrects it.
- `--app-address-strip` is now set by `lib/keyboard-viewport.ts`: 0 when more of the screen is gone than a keyboard alone can take, otherwise the old 48px (`addressStripPx`). The line (425px) comes from one screenshot of a 390px wide iPhone plus Claude's own knowledge of the larger ones, so anything unclear keeps the strip, as before.
- `data-keyboard-moving` is on `<html>` for 450ms around the slide, iOS only. While it is there, the box (`bottom`), the frame (`height`) and the chat (`padding-bottom`) share one 280ms curve. Keep the three identical or they drift apart.
- No keyboard within 700ms (a real one is plugged in): the box goes back and the remembered height is dropped.
- Reduced motion: no glide.

## Why not a library

Checked npm and GitHub. The web ones (`react-bottom-fixed` is the closest) read `visualViewport` too, so they have the same late jump. The good keyboard libraries are React Native only.

## Limits

- The first tap ever on a phone has nothing remembered, so the box glides up just after the keyboard. From the second tap it moves with it.
- Sheets and a rollout's team chat still wait for the real reading.
- Checked in Chromium with a pretend iPhone keyboard that reports late. NOT checked on a real iPhone.
