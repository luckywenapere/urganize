# Typing on iPhone without the screen jumping (2026-12-23, v1.329.1, #1701)

Reported with a screen recording of the assistant box on Team in Safari 26, then "it happens everywhere keyboard is".

## What was wrong

1. iOS pans the whole page to show a focused field the keyboard will cover. The phone tabs, sheets and chats already follow the keyboard, so the two pulled against each other (on the tabs, `undoPan` took the pan back on every event).
2. Opening the assistant also slid the pages sideways at the same time (from Home, past Artists and Team).
3. The box had a 300ms glide on `bottom`, made for the old bottom bar, so it drifted over the chat.
4. Safari 26 floats its address as a pill over the bottom 50px of the page while the keyboard is up, and `visualViewport` still counts that strip as visible.

## What it does now

- `lib/focus-in-place.ts`, installed once by `lib/keyboard-viewport.ts`, iOS only. For any typing field inside a pinned layout (a dialog, a phone tab's page, a rollout chat, anything `position: fixed`) the field is moved off the top of the screen for the moment it takes focus, so iOS has nothing to reveal. It covers taps (touchend is taken over) and our own `focus()` calls (`HTMLElement.prototype.focus` is wrapped). A new field needs nothing of its own.
- A tap on a field's label counts as a tap on the field (`fieldForTap`, v1.330.1, #1711): the browser's own label focus skips the wrapped `focus()`. A button or link inside a label is left alone.
- Left to the browser: drags, long presses, a field that already has focus, date and time pickers, and fields in an ordinary scrolling page, where iOS's own single scroll is right.
- The first tap puts the caret at the end of the text. The next tap moves it as usual.
- A field in a phone tab is scrolled into view inside its page, as sheets already were, and the pinned assistant box steps aside for it.
- `go('urgans', { fade: true })`: opening from the box is a 200ms fade. Swipes and tab taps still slide.
- `--app-address-strip` (3rem) is the pill's strip, set only in an iPhone Safari 26+ tab. Anything that sits on the keyboard adds it: the box, the chats, every sheet.
- The assistant chat stays at its newest message when the keyboard makes it shorter.

## Verified

- In Chromium with an iPhone Safari 26 user agent, real touch events and a simulated keyboard: the assistant, the Invite sheet, a rollout's team chat and a settings field. Each took focus in place, the document never moved, and the field ended above the pill. With an Android user agent nothing is taken over.
- NOT verified: a real iPhone keyboard. The pan is iOS behaviour that no Linux browser has, so check on a phone.
