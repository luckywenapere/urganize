# Projects as their own objects: brief (2026-12-04, for Oyin's yes)

Issue: #1389. Mocks: `docs/mocks/projects/mock.html`. Design only. No code until Oyin says yes.

## What Oyin asked

Each box on the artist page that leads to a page (today: the "Get feedback" projects at the bottom) should be a project in its own right, and each project page should be built for exactly what that project is.

## What exists today (three things called "project")

| Thing | Table | Page |
|---|---|---|
| Next record (Idea, Making) | `next_records` | `/dashboard/<artist>/records/<id>` |
| Rollout (a release) | `releases` | `/dashboard?release=<id>` |
| Get feedback | `feedback_projects` | `/dashboard/<artist>/feedback/<id>` |

Shows (`events`) are a fourth thing with their own page. None of them share a shell, and "Ohema" can be both a next record and a feedback project at the same time (the screenshot shows both).

## What the research says (Google AI Mode, 4 rounds, 4 Dec 2026)

Asked how music teams worldwide run projects, then pushed on Nigeria and small phone-first teams, then asked it to challenge its own answers.

1. **A career is a set of overlapping projects, not one timeline.** Common types: song, recording, release, music video, show, brand deal, sync, merch, PR, fan community.
2. **Do not nest strictly.** Songs move between projects all the time (a song made for an EP becomes a single, or sits for two years). The song is a catalog item that projects link to, not a project that owns it. An "era" is a tag, never a required parent.
3. **What is a project, a stage, a task.** A project has its own deadline and outside people (director, promoter, brand). A stage changes who is responsible. A task is one person, one sitting.
4. **One shell, one changing top card.** Every project keeps the same header, team, chat, tasks, files and share link. Only the top card and the stages change by type.
5. **Get feedback should NOT be its own project type.** Nobody wants two places for one song, one to finish it and one to send it out. Make "Get feedback" a button on any project that has music, using the latest version.
6. **New project: name first, type second.** Open the keyboard with "What are we working on?", chips under it, default "Just an idea". No classifying at 2am after a session.
7. **Type changes.** An idea becoming a song or a show is a real type change: same tasks, files, chat, new top card. A song becoming a release is NOT a change: it starts a linked release and the song stays.
8. **What people pay for.** Content sprints happen most but nobody pays to plan TikTok posts. People pay for what protects money and avoids public mistakes: songs (versions, splits), shows (deposits, balances), releases (dates, assets, pitches). Video and brand deals next.

## Proposed structure

One `projects` object with a `type`. Each type gets its own top card, stages and one "done" moment. Tasks, files, chat, team and the feedback link are shared by all.

| Type | Top card | Stages | Done when | Hands off to | Today |
|---|---|---|---|---|---|
| Just an idea | Note, voice memo | none | becomes another type | any type | `next_records` Idea |
| Song | Player (latest version), BPM and key, splits signed | Idea, Writing, Recording, Mixing, Mastered | master in and splits signed | Release | `next_records` Making + songs |
| Release | Countdown, cover art, distributor and pitch status | Assets, Uploaded, Pitched, Pre-save, Out | live in stores | Show, Content | rollout, already built |
| Show | Date, city, call time; money in vs balance; promoter contact | Offer, Deposit, Logistics, Show day, Settled | played and paid in full | Content | Shows, already built |
| Music video | Shoot date and place; budget vs spent; cut versions | Treatment, Pre-production, Shoot, Edit, Final | final and vertical cuts approved | Release, Content | new |
| Brand deal | Brand, next deliverable due; fee and invoice; exclusivity | Talks, Signed, Approval, Live, Paid | all posts live and paid | Content | new |

Content sprints, PR and merch stay as tasks inside a Release for now (research point 8).

## Decisions (all five made by Oyin, 4 Dec 2026)

1. **Feedback stops being a project type.** DECIDED 4 Dec 2026, Oyin: yes. It becomes a button on Song, Release and Idea projects. Existing feedback projects move into a Song or Idea project each.
2. **Which types ship first.** DECIDED 4 Dec 2026, Oyin: Idea, Song, Music video, Brand deal. Was recommended: Idea, Song (fold next records in), Music video, Brand deal. Release and Show stay as their pages today and get linked in, not rebuilt.
3. **Is Release a project?** DECIDED 4 Dec 2026, Oyin: yes, as recommended: yes on the artist page and in the New project chips, but it opens the rollout page as it is. Rollout counts and plan limits keep counting `releases` only.
4. **Money on projects.** DECIDED 4 Dec 2026, Oyin: yes, as recommended. Shows and brand deals want fees, deposits and invoices: amounts shown and typed by hand, no payments. 
5. **Merge, not three tables.** DECIDED 4 Dec 2026, Oyin: yes, as recommended: one `projects` table that `next_records` and `feedback_projects` move into, with a migration. This changes the record and feedback URLs (old links redirect).

## Not decided yet, after the yes

Architecture note, then build plan in PRs, each with mocks first.
