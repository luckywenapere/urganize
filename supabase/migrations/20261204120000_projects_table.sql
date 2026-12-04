-- Projects as their own objects, step 1: the table (2026-12-04, #1389)
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- Approved: docs/notes/2026-12-04-projects-architecture.md (PR #1533).
--
-- 1. next_records becomes projects. A rename keeps every id and every link
--    (record_songs, record_sessions, tasks.record_id, team_chat_messages,
--    policies), so nothing moves.
-- 2. Every project gets a type (idea, song, video, deal), a stage that must
--    belong to its type, a details object (checked in lib/projects/details.ts)
--    and an optional link to another project (a video "for" a song).
-- 3. feedback_projects becomes project_feedback: a project's feedback link,
--    not a project. project_id links it; the one live row joins its project.
--    It stays nullable until the Share button (step 3) creates links itself.
-- 4. status keeps its values (idea, making, planned, dropped) in this step so
--    the running app keeps working. The architecture's open/done is later.
-- 5. Two views with the OLD names (security_invoker, so RLS still applies)
--    keep the app that is live today working until this step deploys. Drop
--    them in a later step once nothing reads them.
-- 6. merge_artists names the table inside its body, so it is recreated.
--
-- ROLLBACK (manual):
--   drop view if exists public.next_records, public.feedback_projects;
--   alter table public.project_feedback drop column if exists project_id;
--   alter table public.project_feedback rename to feedback_projects;
--   alter table public.projects drop column if exists type, drop column if exists stage,
--     drop column if exists details, drop column if exists linked_project_id;
--   alter table public.projects rename to next_records;
--   then recreate merge_artists from 20261029180000_artist_merge.sql.
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

alter table public.next_records rename to projects;

alter table public.projects
  add column if not exists type text not null default 'song',
  add column if not exists stage text,
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists linked_project_id uuid references public.projects(id) on delete set null;

-- Fill the new columns. An idea stays an idea; everything else was a record.
update public.projects set type = 'idea', stage = null where status = 'idea';

update public.projects p
   set stage = coalesce((
     select case max(case s.stage when 'idea' then 1 when 'recording' then 3 when 'mixing' then 4 when 'done' then 5 end)
              when 1 then 'idea' when 3 then 'recording' when 4 then 'mixing' when 5 then 'mastered' end
       from public.record_songs s where s.record_id = p.id
   ), 'writing')
 where p.type = 'song';

alter table public.projects drop constraint if exists projects_type_check;
alter table public.projects add constraint projects_type_check
  check (type in ('idea', 'song', 'video', 'deal'));

alter table public.projects drop constraint if exists projects_stage_check;
alter table public.projects add constraint projects_stage_check check (
  (type = 'idea' and stage is null)
  or (type = 'song' and stage in ('idea', 'writing', 'recording', 'mixing', 'mastered'))
  or (type = 'video' and stage in ('treatment', 'prep', 'shoot', 'edit', 'final'))
  or (type = 'deal' and stage in ('talks', 'signed', 'approval', 'live', 'paid'))
);

alter table public.projects drop constraint if exists projects_details_check;
alter table public.projects add constraint projects_details_check
  check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192);

alter table public.projects drop constraint if exists projects_not_linked_to_self;
alter table public.projects add constraint projects_not_linked_to_self
  check (linked_project_id is null or linked_project_id <> id);

create index if not exists projects_linked_idx on public.projects(linked_project_id)
  where linked_project_id is not null;

-- Feedback hangs off a project.
alter table public.feedback_projects rename to project_feedback;

alter table public.project_feedback
  add column if not exists project_id uuid references public.projects(id) on delete cascade;

create unique index if not exists project_feedback_project_idx
  on public.project_feedback(project_id) where project_id is not null and deleted_at is null;

-- Link each live feedback row to the project of the same artist and title.
update public.project_feedback f
   set project_id = (
     select p.id from public.projects p
      where p.artist_id = f.artist_id
        and lower(btrim(p.title)) = lower(btrim(f.title))
      order by (p.status = 'dropped'), p.created_at desc
      limit 1)
 where f.project_id is null and f.deleted_at is null;

-- Any live row with no match gets a new idea project of its own.
with orphans as (
  select f.id, f.artist_id, f.title, f.created_by, f.created_at, w.id as workspace_id
    from public.project_feedback f
    join public.artists a on a.id = f.artist_id
    join public.workspaces w on w.id = a.workspace_id
   where f.project_id is null and f.deleted_at is null
), made as (
  insert into public.projects (workspace_id, artist_id, title, status, type, created_by, created_at)
  select workspace_id, artist_id, left(btrim(title), 120), 'idea', 'idea', created_by, created_at from orphans
  returning id, artist_id, title
)
update public.project_feedback f
   set project_id = m.id
  from made m
 where f.project_id is null and f.deleted_at is null
   and f.artist_id = m.artist_id and left(btrim(f.title), 120) = m.title;

-- The old names, for the app that is live until this step deploys.
create or replace view public.next_records with (security_invoker = true) as
  select id, workspace_id, artist_id, title, kind, idea, status, release_id, snooze_until,
         created_by, created_at, updated_at, cover_path, cover_color
    from public.projects;

create or replace view public.feedback_projects with (security_invoker = true) as
  select * from public.project_feedback;

grant select, insert, update, delete on public.next_records to authenticated, service_role;
grant select, insert, update, delete on public.feedback_projects to authenticated, service_role;

notify pgrst, 'reload schema';

-- merge_artists, with the new table name (body unchanged otherwise).
CREATE OR REPLACE FUNCTION public.merge_artists(p_keep uuid, p_drop uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  k public.artists%rowtype;
  d public.artists%rowtype;
  moved_releases int := 0;
  moved_catalogue int := 0;
begin
  if p_keep is null or p_drop is null or p_keep = p_drop then
    raise exception 'merge_artists: two different artists are needed';
  end if;

  select * into k from public.artists where id = p_keep for update;
  select * into d from public.artists where id = p_drop for update;
  if k.id is null or d.id is null then
    raise exception 'merge_artists: artist not found';
  end if;
  if k.workspace_id is null or k.workspace_id is distinct from d.workspace_id then
    raise exception 'merge_artists: artists are on different teams';
  end if;

  -- Rollouts, with the two name caches renameWorkspaceArtist keeps in step.
  update public.release_metadata set primary_artist_name = k.name, updated_at = now()
  where release_id in (select id from public.releases where artist_id = p_drop);
  update public.releases set artist_id = p_keep, artist_name = k.name, updated_at = now()
  where artist_id = p_drop;
  get diagnostics moved_releases = row_count;

  -- Past releases: drop's copy of a release keep already has goes.
  delete from public.artist_catalogue_releases c
  where c.artist_id = p_drop
    and exists (
      select 1 from public.artist_catalogue_releases o
      where o.artist_id = p_keep and o.source = c.source and o.source_id = c.source_id
    );
  update public.artist_catalogue_releases set artist_id = p_keep where artist_id = p_drop;
  get diagnostics moved_catalogue = row_count;

  -- One fact per topic (except 'other').
  delete from public.artist_facts f
  where f.artist_id = p_drop and f.topic <> 'other'
    and exists (select 1 from public.artist_facts o where o.artist_id = p_keep and o.topic = f.topic);
  update public.artist_facts set artist_id = p_keep where artist_id = p_drop;

  -- One press kit per artist: drop's moves only when keep has none.
  if not exists (select 1 from public.press_kits where artist_id = p_keep) then
    update public.press_kits set artist_id = p_keep where artist_id = p_drop;
  end if;

  update public.artist_posts set artist_id = p_keep where artist_id = p_drop;
  update public.projects set artist_id = p_keep where artist_id = p_drop;
  update public.songs set artist_id = p_keep where artist_id = p_drop;
  update public.events set artist_id = p_keep where artist_id = p_drop;
  update public.opportunities set artist_id = p_keep where artist_id = p_drop;
  update public.grant_suggestions set artist_id = p_keep where artist_id = p_drop;
  update public.distribution_submissions set artist_id = p_keep where artist_id = p_drop;

  -- Teammates limited to drop now see keep. Without this, delete would set
  -- their scope to null, which means they see everything.
  update public.workspace_members set artist_scope_id = p_keep where artist_scope_id = p_drop;
  update public.workspace_invite_links set artist_scope_id = p_keep where artist_scope_id = p_drop;

  -- Keep's own look wins; drop's fills only what keep lacks.
  update public.artists set
    photo_path = coalesce(k.photo_path, d.photo_path),
    brand_background = coalesce(k.brand_background, d.brand_background),
    brand_accent = coalesce(k.brand_accent, d.brand_accent),
    updated_at = now()
  where id = p_keep;

  delete from public.artists where id = p_drop;

  return jsonb_build_object('releases', moved_releases, 'catalogue', moved_catalogue);
end;
$function$
;

-- Fill type and stage for writers that do not send them yet (the app that is
-- live until this step deploys, and any older caller). Status idea means an
-- idea; leaving idea for making turns an idea into a song.
create or replace function public.projects_fill_type_stage()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'idea' and new.type = 'song' and new.stage is null then
      new.type := 'idea';
    end if;
  elsif new.status is distinct from old.status and old.status = 'idea'
        and new.status <> 'dropped' and new.type = 'idea' and new.type = old.type then
    new.type := 'song';
  end if;
  if new.type = 'song' and new.stage is null then
    new.stage := 'writing';
  end if;
  return new;
end;
$$;

drop trigger if exists projects_fill_type_stage on public.projects;
create trigger projects_fill_type_stage
  before insert or update on public.projects
  for each row execute function public.projects_fill_type_stage();
