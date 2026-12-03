# Team chat on every rollout, project and artist page (2026-12-03, v1.306.0, #1504)

Founder: "we should be able to access the team chat from inside the rollout too ... both mobile and desktop and not just rollout, also in the making and the rest." Mock approved: `docs/mocks/team-chat-everywhere/mock.html` (v1), with the recommended answers to its three questions. Builds on `2026-12-03-team-chat.md` (#1483). Same switch, `NEXT_PUBLIC_FEATURE_TEAM_CHAT`. No migration.

## What changed

- **One button, same place** (`components/team-chat/TeamChatButton.tsx`): `icon` on a phone (round, green count), `pill` on a computer ("Team chat" plus count). On the rollout phone header (`RolloutPhoneHeader`), the rollout desktop header (`WorkspaceDesktopFocused`, before Brief), the project page's back row on a phone and its header on a computer (`RecordPageClient`).
- **The panel** (`components/team-chat/TeamChatPanel.tsx`, store `stores/useTeamChatPanelStore.ts`), mounted once by `SwipeFrame` (phone chrome) and `WorkspaceFrame` (computer chrome). Phone: full screen, a `DialogPanel`, Back returns. Computer: a fixed card on the right, not modal; `#main-content.team-chat-push` (globals.css) pads the page so the plan stays in view. It closes when you leave the page or rollout it was opened on, and when the AI drawer opens (they share the right side; opening the chat closes the drawer).
- **Artist page** (`components/team-chat/ArtistTeamChats.tsx`): an artist has no chat of their own (founder chose the list). The button lists the artist's rollouts, projects in the making and out-now rollouts with the last thing said and new counts, newest talk first (`orderTeamChatRooms`). Phone: a bottom sheet. Computer: a list under the button.
- **Counts and last line**: `POST /api/team-chat/unread` now also takes `recordIds` and returns `rooms` (`'rollout:<id>' | 'project:<id>'` to `{ unread, last }`), from `loadTeamChatSummaries` (`lib/team-chat-server.ts`), which applies the rollout rule and the records rule in bulk. `unread` (rollout ids) is still returned for the Assistant tab's dots. Hook: `useTeamChatSummaries`; it reads again when a chat closes.
- **Links**: `teamChatPath` for a rollout is now `/dashboard?release=<id>&chat=1` (push, email, morning brief); the panel opens on `chat=1` and drops it. A project still uses `?chat=1` on its page.
- **The chat's look** (`TeamChat.tsx`): teammates' messages show face, name and time with no bubble; yours are soft green on the right; the AI has its own mark, "answering <name>" and the time, in a light green box. The ⋯ on a message shows on hover on a computer and on press and hold on a phone. A message shows at once as yours; if it does not reach the server it stays with "Didn't send. Tap to try again" (`outbox`). New empty state. The skeleton matches the new rows.
- **The phone box** on a rollout says "Ask AI, just you" (it is your private AI; the team chat is the button).
- `ProjectChatSheet` is the private AI only now; its `team` mode renders nothing.

## Left as it was

The Assistant tab's rollout list of team chats (founder: decide later). Team chat routes and access rules.

## Verified, and not

- Measured on the local test copy (`pnpm dev:local`), phone and computer: the button on a rollout, a project and an artist page; the panel opens; the page makes room on a computer (main padding 468px at 1440 wide); `?chat=1` opens it; the artist list shows last lines in order.
- Not seen: a green count (the test copy has one user, and your own messages never count), the failed-send state, and press and hold on a real phone.
