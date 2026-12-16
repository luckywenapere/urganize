# Curator promo kits (2026-12-04, v1.310.0, #1503)

_Moved word for word from CLAUDE.md on 2026-12-16 (#1596), to keep that file under its size cap. Text that says "this file", "above" or "below" means CLAUDE.md._

Every curator with a published pitch page gets a "Your promo kit" card on their
Profile page (both layouts): a 9:16 video, a story picture, a post picture and a
caption, all carrying their own name, photo and short link
(urganize.app/pitch/<slug>). `GET /api/curator/promo-kit` signs the three files
from the private release-assets bucket at `curator/<user_id>/promo/<slug>/`
(video.mp4, story.png, post.png) and answers `unpublished`, `making` or `ready`.

- **The files are made OUTSIDE the app.** The video is a real screen recording
  of the pitching flow with the curator's own page and playlist in it, made on
  the founder's laptop against local Supabase and uploaded with the service
  key. A serverless function cannot film it. The steps live with the pipeline:
  `Downloads/Urganize/Video/Pitching screen recording Dec 2026/work/How to make
  a curator kit.txt`. A curator who publishes later sees "being made" until the
  next batch.
- **The slug is in the path on purpose.** A kit carries the link it was made
  with, so changing the link hides the old kit instead of handing out posts
  that point at a dead address.
- **All three or nothing.** A half-made kit reads as `making`, never as a
  broken card.
- **The copy promises nothing about replies or money** (tested). Every curator
  took free pitches when this shipped, and a free pitch has no reply deadline,
  so "we reply within 7 days" would be false. The video says "See our answer
  in the app."
- First batch, 4 Dec 2026: Soundwave Spotlight, BLVK RADIODAILY, SoundRise
  Uncovered, Olumayowa Pakman Adeyemi. Lucky Wenapere has no playlist and no
  kit; Loud Culture has not published a page.
- Merged as bc037ca without `[deploy]` in its message, so it went live with
  the follow-up commit that carries it. Check the message before merging.
