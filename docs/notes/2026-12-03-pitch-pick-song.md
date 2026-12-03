# Pick your song when you pitch (2026-12-03, v1.305.0, #1501, no flag)

Send to curators used to ask for a pasted song link. Every one of the 25 pitches
in production (3 Dec) carried a Spotify or SoundCloud link. Now the artist picks
a song on the rollout, or uploads it in the composer. Mock (approved by Oyin on
3 Dec): `docs/mocks/pitch-pick-song/mock.html`.

## Oyin's two calls (3 Dec)

- **A song that is out is pitched with the rollout's Altlink smart link**, never
  a pasted link. "Out" is the Altlink rule: release day has passed, Lagos time
  (`isReleasedOn`).
- **Play and Upload also go on the project page's songs**, in the same change.

## One song object

There is no new song table. `record_songs` (the project tracklist) is the song:

- `record_id` is now nullable and `release_id` is new, so a song belongs to a
  project, a rollout, or both. `completeRecordRollout` copies the project's
  songs onto the rollout when the project becomes one; the migration backfilled
  the one existing case.
- `song_files` holds the audio, one row per uploaded version (MP3 only; WAV and
  FLAC are turned into a 256 kbps MP3 in the browser by the feedback-links
  encoder, `lib/feedback/upload.ts`). Each row has a `listen_token`.
- The old song stores (`songs` from Shows, `song_versions`, audio `assets`,
  `music_tracks`, `feedback_tracks`) are untouched. Pointing feedback tracks at
  `record_songs` is a follow-up.

Migration `20261203120000_song_files.sql`, applied 3 Dec after backing up
`record_songs` to `record_songs_backup_20261203` (9 rows). RLS on, no policies,
service role only, explicit grants.

## What a curator gets

`decidePitchSong` (`lib/songs/rules.ts`, tested) is the one rule:

- not out, file uploaded: `<APP_ORIGIN>/song/<token>`, a public page that plays
  that exact version (the token is on the file row, so a later upload never
  changes what an old pitch plays). The audio goes through
  `/api/song/<token>/stream`, a 302 to a 30-minute signed URL. No download
  button, noindex, no paywall.
- not out, no file: Send waits ("Add your song first.").
- out: the rollout's live smart link (`loadLiveSmartLinkUrl`); with none, Send
  waits and links to the Distribute smart link tab.

The pitch row keeps storing a URL in `playlist_pitches.song_url`, so
`send_credit_pitches` and the curator inbox did not change. `/api/pitching/send`
takes an optional `songId` and works the URL out on the server; a body without
one (the AI pitch tool, the credits-off `CuratorPicker`) still sends a typed
link as before.

## Code

- Rules: `lib/songs/rules.ts`. Server: `lib/songs/server.ts`. Upload:
  `lib/songs/upload.ts`.
- Routes: `GET/POST /api/releases/<id>/songs`, `POST /api/songs/<id>/upload-url`,
  `POST /api/songs/<id>/files`, public `GET /api/song/<token>/stream`.
- UI: `components/pitching/PitchSongField.tsx` (the Song row in
  `CreditPitchPicker`), `components/songs/` (sheets, player, tile), the public
  page `app/song/[token]`, and the tracklist rows on the project page.
- `/song/` is a public standalone route in `AppShell` and gets the wallpaper for
  everyone (`lib/appearance.ts`).

## Not done

- The AI pitch tool still takes a pasted link.
- The curator's song page does not show the pitch note (the token belongs to
  the file, not to a pitch).
- Never deleted: removing a song cascades its files, and an old pitch link then
  shows "This song is no longer available".
