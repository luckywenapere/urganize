# Sell a song from the drop's Fan page (2026-12-25, v1.335.0, #1805, no flag)

"Sell this song" used to open only from a project's Tracklist, so a drop with no project, or one already out, could not sell. The Fan page sheet now lists the drop's songs and sells them. Mock: `docs/mocks/sell-released-song/`.

- **Rules:** `lib/fan-page-sale.ts` (tested). **Reads:** `lib/fan-page-sale-server.ts`, returned by `GET /api/releases/<id>/fan-page` beside `url` and `canWrite`. No new table or route: a new song is `POST /api/releases/<id>/songs`, then the usual upload and sale routes.
- **One sale sheet.** `SongSaleSheet` serves both doors. With `fanPage` set it also takes the file (and a name on an EP or album), goes back instead of showing its own link, and hides everything a view-only member cannot do.
- **The upload runs on Start selling**, after the price is checked. The song and its file are kept if the bank step or a retry follows, so nothing uploads twice.
- **Trap: do not swap the two sheets.** The sale sheet opens over the Fan page sheet, which hides but stays mounted. Unmounting one dialog while mounting another races the history entry each holds, and Back left the drop's page. React strict mode in dev hides or causes this differently, so test it with `reactStrictMode: false` (never commit that).
- **Old uploads** from the song upload removed on 17 October are not read here. The artist uploads the song again.
- **Not tested locally:** the bank lookup and a real sale (no payment keys on the local app). Payments did not change.
