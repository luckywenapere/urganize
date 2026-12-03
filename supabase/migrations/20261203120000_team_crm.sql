-- The team CRM in Admin (#1485, mocks approved 3 Dec 2026).
--
-- Everyone with Admin access (ADMIN_EMAILS) writes notes; the server sorts
-- them into people, companies, notes and follow-ups. Every table is read and
-- written ONLY by the service role from /api/admin/crm/*, which checks
-- verifyAdmin first. RLS is on with no policies, so a signed-in browser
-- reads nothing directly.
--
-- Nothing here touches an existing table. The round target lives in
-- app_settings (key crm_round); the naira rate is the one Runway already keeps.

create table if not exists public.crm_companies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 160),
  name_key      text not null,
  about         text,
  created_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists crm_companies_name_key_idx on public.crm_companies (name_key);

create table if not exists public.crm_people (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(name) between 1 and 160),
  name_key             text not null,
  kind                 text not null default 'lead' check (kind in ('lead', 'investor', 'partner', 'press')),
  stage                text not null default 'new' check (stage in (
                         'new', 'talking', 'demo_booked', 'trial', 'paying', 'lost',
                         'due_diligence', 'committed', 'passed', 'working_together', 'ended')),
  company_id           uuid references public.crm_companies(id) on delete set null,
  role                 text,
  email                text,
  phone                text,
  city                 text,
  met_at               text,
  owner_user_id        uuid,
  amount_usd           numeric(14, 2) check (amount_usd is null or amount_usd >= 0),
  closed_reason        text,
  closed_note          text,
  summary              text,
  summary_at           timestamptz,
  last_note_at         timestamptz,
  linked_workspace_id  uuid,
  linked_team_name     text,
  linked_team_state    text,
  linked_checked_at    timestamptz,
  created_by           uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists crm_people_email_idx on public.crm_people (email) where email is not null;
create index if not exists crm_people_phone_idx on public.crm_people (phone) where phone is not null;
create index if not exists crm_people_name_key_idx on public.crm_people (name_key);
create index if not exists crm_people_company_idx on public.crm_people (company_id);

-- One undoable save: everything a note created or changed, so Undo can put it back.
create table if not exists public.crm_saves (
  id              uuid primary key default gen_random_uuid(),
  author_user_id  uuid not null,
  source          text not null,
  headline        text not null,
  changes         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  undone_at       timestamptz,
  undone_by       uuid
);
create index if not exists crm_saves_created_idx on public.crm_saves (created_at desc);

create table if not exists public.crm_notes (
  id              uuid primary key default gen_random_uuid(),
  person_id       uuid not null references public.crm_people(id) on delete cascade,
  author_user_id  uuid,
  source          text not null check (source in ('typed', 'pasted_chat', 'pasted_email', 'app', 'import', 'stage')),
  body            text not null check (char_length(body) between 1 and 20000),
  save_id         uuid references public.crm_saves(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists crm_notes_person_idx on public.crm_notes (person_id, created_at desc);

create table if not exists public.crm_followups (
  id                uuid primary key default gen_random_uuid(),
  person_id         uuid not null references public.crm_people(id) on delete cascade,
  title             text not null check (char_length(title) between 1 and 300),
  due_on            date not null,
  due_time          text check (due_time is null or due_time ~ '^\d{2}:\d{2}$'),
  assignee_user_id  uuid not null,
  created_by        uuid,
  save_id           uuid references public.crm_saves(id) on delete set null,
  done_at           timestamptz,
  done_by           uuid,
  created_at        timestamptz not null default now()
);
create index if not exists crm_followups_open_idx on public.crm_followups (due_on) where done_at is null;

-- Notes it would not save on its own ("To check").
create table if not exists public.crm_inbox (
  id              uuid primary key default gen_random_uuid(),
  author_user_id  uuid not null,
  source          text not null,
  body            text not null check (char_length(body) between 1 and 20000),
  reason          text not null check (reason in ('no_name', 'newsletter', 'ai_down', 'unsure')),
  detail          text,
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz,
  resolved_by     uuid,
  resolution      text
);
create index if not exists crm_inbox_open_idx on public.crm_inbox (created_at desc) where resolved_at is null;

-- "Not the same person": a pair the team said apart, so it is not suggested again.
create table if not exists public.crm_merge_dismissals (
  person_a    uuid not null references public.crm_people(id) on delete cascade,
  person_b    uuid not null references public.crm_people(id) on delete cascade,
  created_by  uuid,
  created_at  timestamptz not null default now(),
  primary key (person_a, person_b),
  check (person_a < person_b)
);

-- One 8am reminder per person per Lagos day.
create table if not exists public.crm_reminders_sent (
  user_id   uuid not null,
  sent_on   date not null,
  due_count integer not null default 0,
  sent_at   timestamptz not null default now(),
  primary key (user_id, sent_on)
);

alter table public.crm_companies        enable row level security;
alter table public.crm_people           enable row level security;
alter table public.crm_saves            enable row level security;
alter table public.crm_notes            enable row level security;
alter table public.crm_followups        enable row level security;
alter table public.crm_inbox            enable row level security;
alter table public.crm_merge_dismissals enable row level security;
alter table public.crm_reminders_sent   enable row level security;

-- No policies on purpose: only the service role (which bypasses RLS) reads or
-- writes these, from routes that check ADMIN_EMAILS first.

grant select, insert, update, delete on public.crm_companies        to authenticated, service_role;
grant select, insert, update, delete on public.crm_people           to authenticated, service_role;
grant select, insert, update, delete on public.crm_saves            to authenticated, service_role;
grant select, insert, update, delete on public.crm_notes            to authenticated, service_role;
grant select, insert, update, delete on public.crm_followups        to authenticated, service_role;
grant select, insert, update, delete on public.crm_inbox            to authenticated, service_role;
grant select, insert, update, delete on public.crm_merge_dismissals to authenticated, service_role;
grant select, insert, update, delete on public.crm_reminders_sent   to authenticated, service_role;

create trigger crm_companies_set_updated_at before update on public.crm_companies
  for each row execute function public.set_updated_at();
create trigger crm_people_set_updated_at before update on public.crm_people
  for each row execute function public.set_updated_at();

-- The 8am follow-up reminder: weekdays at 07:00 UTC (08:00 Lagos). pg_cron and
-- not Vercel Cron because the Vercel slots are full (same as the morning brief).
-- The route skips anyone with nothing due, and sends at most once a day.
select cron.schedule(
  'urganize-crm-reminders',
  '0 7 * * 1-5',
  $job$
    select net.http_get(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'urganize_app_url')
             || '/api/cron/crm-reminders',
      headers := jsonb_build_object(
        'Authorization',
        'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'urganize_cron_secret')
      ),
      timeout_milliseconds := 58000
    );
  $job$
);
