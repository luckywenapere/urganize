# Room to read the assistant chat on a phone (2026-12-25, v1.336.1, #1841, no flag)

Founder ask, with a screenshot: with the keyboard open, a title bar, a row of buttons and empty space left two readable lines.

- **No title bar below md.** Closing the assistant is the first button of the chat's own row (`UrgAnsPane`), beside the drop picker and Drop chats. From md up the bar stays. Drop chats keeps its bar.
- Opening Drop chats and closing the assistant fade instead of sliding, because the bar above the pager changes height at that moment.
- **While the keyboard is up** (`.swipe-urgans-top` in globals.css) that row folds away, and the end space and fades of the chat shrink. On a 390px iPhone the chat goes from about 174px to 272px. All of it moves on the box's curve.
- The invite banner shows only before the first message.
- **The box hangs from the top of the screen on the tabs**, by the same numbers as `.swipe-frame`. It was measured from the bottom, where a browser toolbar can make the two disagree and leave a gap over the keyboard. Do not go back to `bottom` there.

Checked in Chromium with a pretend iPhone keyboard, also with the bottom of the page reported 85px off. The gap reported when coming in from Home was not reproduced exactly, and nothing here was checked on a real iPhone.
