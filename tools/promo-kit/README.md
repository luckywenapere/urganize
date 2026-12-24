# Promo kit maker

Makes the promo kit on a curator's Profile page (issues #1503 and #1526): a
video of the pitching flow with their name, photo and playlist in it, a story
picture (9:16) and a post picture (1:1), all carrying their link. The app shows
"being made" until the three files are in their folder.

## Every night, on GitHub

`.github/workflows/promo-kits.yml` runs at 02:00 Lagos time. It finds curators
whose page is live, who have a playlist and who have no kit for their current
link, and makes theirs (at most 5 a night; the rest wait for the next night).
When nobody needs a kit it stops after about a minute.

It needs two repository secrets: `PROD_SUPABASE_URL` and
`PROD_SUPABASE_SERVICE_ROLE_KEY`. Production is read for the curator's details
and written in one place only: `release-assets/curator/<user_id>/promo/<slug>/`.

Each run keeps its results for 14 days under **Actions → Promo kits → the run →
Artifacts**: the video, the two pictures and `sheet.jpg` (two frames a second),
to check by eye. A failed run sends the usual GitHub email.

To remake one curator (say after a new photo), run the workflow by hand from the
Actions tab and type their link, for example `soundwave-spotlight`.

A pull request that changes this folder films the demo curator and uploads
nothing, so changes are tested without any secret.

## How a kit is made

1. `demo.sql` sets up the demo on a local copy of the app: the rollout
   "Harmattan Gold" with its song, and a demo curator.
2. The demo curator is dressed as the real one (name, bio, photo, first
   playlist), all locally.
3. `record.mjs` films four takes on a phone-size screen: the curator's page,
   picking the song, asking Chappi (`ai-standin.mjs` plays the AI, no real AI is
   called), and the curator's answer.
4. `render.mjs video` cuts the takes into `scene.html` and renders it frame by
   frame at 30 fps with the music; `render.mjs images` makes the two pictures.
5. The files are checked (size, length) and uploaded.

## On a laptop

Needs Docker, ffmpeg and Chrome.

```
pnpm db:local:start
node scripts/local-db.mjs migrate
node tools/promo-kit/ai-standin.mjs          # leave running
VIDEO_AI=1 node scripts/dev-local.mjs         # leave running (port 3100)
node tools/promo-kit/run.mjs --demo           # or --pending, or --slug <link>
```

Results land in `tools/promo-kit/.work/kits/<slug>/`. On Windows the
production keys are looked up with the `SUPABASE_ACCESS_TOKEN` user variable
when the two `PROD_` variables are not set.

When the laptop is busy with other work, set `QUIET_MINUTES=40` so each take
waits for a quiet moment. A take that freezes, or misses a tap, is thrown away
and filmed again (up to 8 times). After a failure, `--reuse-takes` keeps the
good takes. If building the video stops halfway, carry on from the saved frames
with `RESUME=1 KIT=<path to kit.json> node render.mjs video`. `--no-upload`
leaves production alone: look at the kit first.

Chrome runs without the graphics chip on purpose: on a busy laptop it can stop
drawing while the page keeps working. The DM Sans font is kept in `assets/`
(SIL Open Font License), so a dropped connection cannot change the lettering.
