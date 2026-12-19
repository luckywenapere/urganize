-- Show becomes a project type (#1623, 18 Dec 2026).
--
-- Shows left the app on 17 Oct (v1.155.0). They come back as a project, so a
-- show gets its own Chappi chat, its prep plan as project tasks, and its facts
-- in `details`. The old `events` table is left as it is and is not read.
--
-- Only the two checks change, and both only widen: every row allowed before
-- is still allowed. Stages must match STAGES_BY_TYPE in
-- apps/web/lib/projects/types.ts.

alter table public.projects drop constraint if exists projects_type_check;
alter table public.projects add constraint projects_type_check
  check (type in ('idea', 'song', 'video', 'deal', 'show'));

alter table public.projects drop constraint if exists projects_stage_check;
alter table public.projects add constraint projects_stage_check check (
  (type = 'idea' and stage is null)
  or (type = 'song' and stage in ('idea', 'writing', 'recording', 'mixing', 'mastered'))
  or (type = 'video' and stage in ('treatment', 'prep', 'shoot', 'edit', 'final'))
  or (type = 'deal' and stage in ('talks', 'signed', 'approval', 'live', 'paid'))
  or (type = 'show' and stage in ('booked', 'prep', 'show_day', 'debrief'))
);
