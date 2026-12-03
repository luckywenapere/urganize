-- Team CRM (#1485, mock docs/mocks/crm-founder-view, approved 3 Dec 2026):
-- where each person came from, who introduced them, and a log of stage moves
-- for the "This week" page.
--
-- Cursors for the waitlist and feedback inflow live in app_settings
-- (keys crm_waitlist_sync and crm_feedback_sync); no table needed.

alter table public.crm_people
  add column if not exists source text
    check (source is null or source in ('waitlist', 'feedback_form', 'app_signup', 'introduction', 'event', 'social', 'outreach', 'other')),
  add column if not exists source_detail text
    check (source_detail is null or char_length(source_detail) <= 120),
  add column if not exists introduced_by_person_id uuid
    references public.crm_people(id) on delete set null;

create index if not exists crm_people_introduced_by_idx
  on public.crm_people(introduced_by_person_id)
  where introduced_by_person_id is not null;

-- Every stage a person enters, written by the database itself so no path
-- (a note, a drag, the app moving them, an undo, an import) can skip it.
create table if not exists public.crm_stage_moves (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.crm_people(id) on delete cascade,
  kind text not null,
  from_stage text,
  to_stage text not null,
  moved_at timestamptz not null default now()
);

create index if not exists crm_stage_moves_time_idx on public.crm_stage_moves(moved_at desc);
create index if not exists crm_stage_moves_person_idx on public.crm_stage_moves(person_id, moved_at);

alter table public.crm_stage_moves enable row level security;
grant select, insert, update, delete on public.crm_stage_moves to service_role;

create or replace function public.crm_log_stage_move()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.crm_stage_moves (person_id, kind, from_stage, to_stage)
    values (new.id, new.kind, null, new.stage);
  elsif new.stage is distinct from old.stage then
    insert into public.crm_stage_moves (person_id, kind, from_stage, to_stage)
    values (new.id, new.kind, old.stage, new.stage);
  end if;
  return new;
end;
$$;

drop trigger if exists crm_people_stage_move on public.crm_people;
create trigger crm_people_stage_move
  after insert or update of stage on public.crm_people
  for each row execute function public.crm_log_stage_move();

-- Notes that came in from the waitlist or the feedback form, and the record
-- that someone drafted a follow-up, say so in the history.
alter table public.crm_notes drop constraint if exists crm_notes_source_check;
alter table public.crm_notes add constraint crm_notes_source_check
  check (source in ('typed', 'pasted_chat', 'pasted_email', 'app', 'import', 'stage', 'waitlist', 'feedback', 'draft'));
