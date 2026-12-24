# The curator pick list, each curator once (2026-12-24, v1.333.2, #1736)

The Pitch tab listed one row per playlist, so the same person repeated: the live Spotify list had 18 rows for 5 curators, 10 of them one person. Founder approved mock: `docs/mocks/curator-pick-list`.

- **One list for phone and computer:** `components/pitching/CuratorPickList.tsx`. A curator with one playlist is ticked on the row. A curator with more opens to a tick box per playlist, and the closed row keeps "2 of 10 picked". Several can stay open. The words and the grouping are in `lib/curator-pick-list.ts`.
- **No "tick all", on purpose.** A drop can have 10 pitches waiting (`MAX_WAITING_PITCHES_PER_RELEASE`), and one curator can own 10 playlists.
- **Pitches and people are counted apart.** `pitchSummary().count` is pitches (one per playlist); `lines` is one per curator. The button says "Send 3 pitches", the card says "3 pitches to 2 curators". Before, three playlists of one person read as "3 curators picked".
- **Who a row belongs to:** `curatorGroupKey` in `lib/pitch-groups.ts`, shared with the answers list. The browse API sends `curatorKey`, a number made up per response, so two people with one name stay apart and the curator's auth id still never leaves the server. Do not store it: it can change on the next load. Sent pitches carry no key and still group by name.
- **Prices:** said once on the curator's line when every playlist costs the same, on each playlist when they differ.
- **The phone send bar runs to the bottom edge**, behind the floating menu, so no strip of the list shows between them.
- **Loading:** `components/loading/CuratorPickListSkeleton.tsx`, one copy for the phone card, the computer card and `PitchDeskSkeleton`.
- What is sent, what it costs and the top-up sheet did not change.
