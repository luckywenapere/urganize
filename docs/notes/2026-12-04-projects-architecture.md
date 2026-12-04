# Projects as their own objects: architecture (2026-12-04, for Oyin's yes)

Issue: #1389. Brief: `docs/notes/2026-12-04-project-types-brief.md` (all five decisions made 4 Dec). Mocks: `docs/mocks/projects/mock.html`. No code until Oyin says yes to this note and the build plan at the end.

## What is in production today (read live, 4 Dec 2026)

| Table | Rows | Notes |
|---|---|---|
| `next_records` | 32 (9 idea, 3 making, 7 planned, 13 dropped) | the project today; songs, sessions, cover, chat, tasks hang off it |
| `record_songs` | 9 | one song object for its whole life; can also sit on a rollout (`release_id`) |
| `song_files` | 0 | audio versions of a song, each with its own listen link |
| `tasks.record_id` | 135 tasks | tasks on a project |
| `team_chat_messages.record_id` | 1 | the project's team chat |
| `feedback_projects` | 1 live | "Ohema", same artist and title as a `next_records` row |
| `feedback_tracks` | 0 | so no audio, plays or notes to move |

Code that names these: `next_records` in 9 files, `feedback_projects` in 5, the `/records/` path in 23. Small enough to move in one go.

## The decision in one line

**`next_records` becomes `projects`.** Rename the table, add a `type`, a `stage` and a `details` field. Everything that already points at it (songs, sessions, tasks, chat, cover) keeps working, because a rename keeps the links. Feedback stops being its own object and hangs off a project.

Why rename instead of a new table: every link to a project already points at `next_records`. A new table would mean moving 135 tasks, the chat, the songs and the sessions across and rewriting every foreign key, for no gain. A rename does it in one statement and keeps every id, so no link breaks.

## The `projects` table

| Column | What | Notes |
|---|---|---|
| `id`, `workspace_id`, `artist_id`, `title`, `idea`, `cover_path`, `cover_color`, `release_id`, `snooze_until`, `created_by`, timestamps | kept as they are | `idea` is the note on every type |
| `type` | `idea`, `song`, `video`, `deal` | new, not null. A check lists the four. Release and Show are not stored here (decision 3): they stay `releases` and `events` |
| `status` | `open`, `planned`, `done`, `dropped` | the life of the project, the same for every type. Today's `idea` and `making` both become `open` |
| `stage` | per type, see below | new. Null for an idea. A check allows only the pairs below, so a deal can never be "Mixing" |
| `details` | jsonb, default `{}` | the type's own fields (shoot day, fee, contact). Read and written only through one parser per type in code |
| `linked_project_id` | another project | new, nullable, `on delete set null`. A video "for Ohema" points at the Ohema song |
| `kind` | `single`, `ep`, `album` | kept for song projects that plan a release |

### Stages by type

| Type | Stages | Done when |
|---|---|---|
| Idea | none | it turns into another type |
| Song | `idea`, `writing`, `recording`, `mixing`, `mastered` | mastered and the split is signed |
| Music video | `treatment`, `prep`, `shoot`, `edit`, `final` | the final and the 9:16 cuts are approved |
| Brand deal | `talks`, `signed`, `approval`, `live`, `paid` | everything is live and the fee is paid |

A song project's stage is the project's. Each of its songs (`record_songs`) still has its own stage, as today.

### What goes in `details`

Structured, not free text: one TypeScript parser per type in `lib/projects/details.ts` (the `parseRecordCreate` pattern) checks every field. Unknown keys are dropped and wrong values refused, so the jsonb never fills with junk.

- **Song:** `bpm`, `music_key`, `split_signed` (count) and `split_total`.
- **Music video:** `shoot_date`, `shoot_place`, `call_time`, `director` (a contact id or a name), `budget_kobo`, `spent_kobo`.
- **Brand deal:** `brand`, `contact` (id or name), `next_due` and `next_due_label`, `fee_kobo`, `paid_kobo`, `invoice_note`, `exclusive_until`, `exclusive_note`.

**Money (decision 4):** whole kobo as integers, typed in by hand. Nothing is charged and nothing is sent. Naira only for now. A team that works in dollars is a later question.

Why jsonb and not columns: three types, each with 4 to 8 fields that only it uses. Columns would mean about twenty nullable columns, most empty on any given row. The parser gives the same checks a column would. If a field ever needs a database index (say, every deal paid this month), it moves out into a real column then.

## Feedback hangs off a project (decision 1)

- `feedback_projects` gains `project_id` (references `projects`, `on delete cascade`, unique) and keeps every other column: tokens, access, invites, plays, reactions and notes. The table is **renamed `project_feedback`**: it is now a project's feedback link, not a project.
- Its own `title`, `artist_id` and `cover_path` stop being read. They come from the project. They are dropped in a later clean-up once nothing reads them.
- **The one live row** ("Ohema") gets the `id` of the "Ohema" project of the same artist. Any row with no match gets a new `idea` project with its title. Today there is none, but the migration handles it.
- **Listener links do not change.** `group_token` and the invite tokens stay as they are, so a link already sent to a DJ keeps working.
- The Share button on Song, Idea and Release pages makes the feedback link the first time it is pressed, then reuses it. On a Release, the link belongs to the rollout's song project if it has one, otherwise to a new hidden `song` project. Open question for the build: whether a Release should get its own `project_feedback.release_id` instead.
- **Later, not now:** `feedback_tracks` and `feedback_versions` duplicate `record_songs` and `song_files`. With 0 tracks in production, the merge is cheap, but it changes the listener pages too, so it gets its own pull request after this.

## Page addresses

| Today | New | Old one |
|---|---|---|
| `/dashboard/<artist>/records/<id>` | `/dashboard/<artist>/projects/<id>` | permanent redirect |
| `/dashboard/<artist>/feedback/<id>` | `/dashboard/<artist>/projects/<id>?share=1` (opens the share panel) | redirect, looked up by `project_feedback.id` |
| `/api/records/*`, `/api/feedback/projects/*` | `/api/projects/*` | the old routes stay one release as thin wrappers, then are removed |

Every surface that builds a project link (`taskHref`, chat, push and email links, the AI's `recordIdFromPath`) goes through one helper, `projectHref`, so nothing hand-writes the path again.

## The Projects list on the artist page

One server read, `GET /api/workspace/artists/<id>/projects`, returns one list in one shape: the `projects` rows plus the artist's rollouts (`releases`) and shows (`events`), each with `type`, `title`, the one line that matters for its type, and where it opens. Grouped Now and Out:

- A rollout is Out once it is out (the existing `recap-eligibility` rule).
- A show is Out once it has happened.
- A project is Out when it is `done` or `planned`.

`dropped` is hidden.

Rollout counts, plan limits and the scoreboard keep counting `releases` only (decision 3). The list is a read and changes no count.

## Type changes

- **Idea into anything:** set `type`, set the first `stage`, keep `details` empty. Tasks, files, chat, songs and the note all stay, because they hang off the same row.
- **Song into a release:** not a type change. "Plan the release" is today's `completeRecordRollout`: the project becomes `planned`, its open tasks move to the rollout, and the song stays.
- **Anything else** (for example a video into a deal) is refused. It would only happen by mistake.

## Access and security

- RLS as today: team members read their own team's rows, and only the service role writes. Every write is a route that checks the team first (`decideReleaseAccess`'s artist-scope rule, which projects already follow).
- An artist-limited teammate sees only that artist's projects. A rollout-limited teammate sees none.
- Money is visible to everyone on the team who can see the project. Hiding money from some teammates is a later question, and Oyin's call.

## The AI

- `get_project` returns `type`, `stage` and the parsed `details`.
- New tools: `create_project` (type and title) and `update_project` (stage and the type's fields, checked by the same parser). The AI never invents money. It only writes amounts the team says in the chat.
- The project chat already exists. Its context gains the type and the top-card facts.

## Migration (one file, backed up first)

1. Back up `next_records` and `feedback_projects`.
2. `alter table next_records rename to projects` (and its indexes and checks).
3. Add `type` (fill existing rows: `idea` stays `idea`, everything else becomes `song`), `stage` (`making` rows get their furthest song's stage, defaulting to `recording`), `details`, `linked_project_id`. Map `status`: `idea`/`making` to `open`; `planned` and `dropped` stay.
4. Add the type and stage checks.
5. Rename `feedback_projects` to `project_feedback`, add `project_id`, link the Ohema row, and set it not null.
6. Verify the counts match the backup, then report in one line.

`tasks.record_id` and `team_chat_messages.record_id` keep their column names for now: the links follow the rename. Renaming them to `project_id` is cosmetic and can wait for a quiet pull request.

## Build plan: pull requests in order, mocks already approved

1. **The table and the move.** Migration, `lib/projects/*` (types, stages, details parsers with tests), `/api/projects/*`, old routes as wrappers, `projectHref`, redirects. The project page reads the new shape, but looks the same as today.
2. **The Projects list and New project.** The artist page list (projects, rollouts and shows), the New project sheet (name first, then type), and Turn into on an idea.
3. **Song page and the Share button.** The song top card (player, tempo and key, splits), stages, and Get feedback as a button. The old "Get feedback" section on the artist page goes.
4. **Music video page.** Its top card, the cut tabs, budget, and the link to its song.
5. **Brand deal page.** Its top card, money, the exclusivity warning.
6. **The AI tools** (`create_project`, `update_project`) and the chat context.
7. **Later:** merge feedback tracks into songs, rename the `record_id` columns, drop the old feedback columns.

Each pull request: loading skeletons updated in the same pull request, light and dark checked, changelog entry and version bump (they are all in `apps/web`), opened by Urganize Bot for Oyin's approval.

## Measured vs assumed

- **Measured:** the row counts above (production, read-only, 4 Dec 2026), and the files and routes that name these tables.
- **Assumed:** that `making` projects map best to `song`. Nine of them are ideas and stay ideas, so only the three making ones and the planned ones are guessed. Which fields a team fills in first is a prediction too: there is no click data.
