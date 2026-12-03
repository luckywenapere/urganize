-- One team chat per rollout and per project, with UrgAns in it (2026-12-03, #1483).
--
-- Every person who can open a rollout or project talks in one shared chat.
-- UrgAns answers only when someone tags @UrgAns or taps Ask UrgAns, and when it
-- offers to change the plan the offer is stored here as a 'change' row: only
-- the person who asked (asked_by) can say yes, and the server runs the stored
-- action, never one sent by the browser.
--
-- Access is checked in app code with the service-role client (the same rule as
-- release_messages and task_comments): RLS is on with no policies, so the
-- browser can never read these rows directly. New messages reach open screens
-- through a Supabase Realtime broadcast that carries no content, only "this
-- room changed"; the screen then reads through the API, which checks access.
--
-- The people-only rollout chat (release_messages, turned off on 16 Oct) is
-- copied in as the start of each rollout's chat. Those messages were already
-- visible to the same people. release_messages itself is left untouched.
--
-- Rollback:
--   drop table if exists public.team_chat_reads;
--   drop table if exists public.team_chat_messages;

create table if not exists public.team_chat_messages (
  id uuid primary key default gen_random_uuid(),
  release_id uuid references public.releases(id) on delete cascade,
  record_id uuid references public.next_records(id) on delete cascade,
  author_kind text not null check (author_kind in ('person', 'urgans')),
  user_id uuid references auth.users(id) on delete cascade,
  -- On an UrgAns row: the person whose question it answers.
  answering_user_id uuid references auth.users(id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'change')),
  content text not null default '' check (char_length(content) <= 8000),
  -- On a 'change' row: { toolName, args, title, detail, confirmLabel, cancelLabel }.
  change jsonb,
  change_status text check (change_status in ('pending', 'confirmed', 'declined', 'failed')),
  asked_by uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint team_chat_messages_one_room check ((release_id is null) <> (record_id is null)),
  constraint team_chat_messages_author check ((author_kind = 'person') = (user_id is not null)),
  constraint team_chat_messages_change check (
    (kind = 'change') = (change is not null and change_status is not null and asked_by is not null)
  )
);

create index if not exists team_chat_messages_release_idx
  on public.team_chat_messages (release_id, created_at desc)
  where release_id is not null;

create index if not exists team_chat_messages_record_idx
  on public.team_chat_messages (record_id, created_at desc)
  where record_id is not null;

alter table public.team_chat_messages enable row level security;
grant select, insert, update, delete on public.team_chat_messages to authenticated, service_role;

-- When each person last read each room: the unread dot and the morning brief line.
create table if not exists public.team_chat_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  room_key text not null check (room_key ~ '^(rollout|project):[0-9a-f-]{36}$'),
  last_read_at timestamptz not null default now(),
  primary key (user_id, room_key)
);

alter table public.team_chat_reads enable row level security;
grant select, insert, update, delete on public.team_chat_reads to authenticated, service_role;

-- The old people-only chat becomes the start of each rollout's chat.
insert into public.team_chat_messages (id, release_id, author_kind, user_id, content, created_at, edited_at)
select m.id, m.release_id, 'person', m.user_id, left(m.content, 8000), m.created_at, m.edited_at
from public.release_messages m
on conflict (id) do nothing;
