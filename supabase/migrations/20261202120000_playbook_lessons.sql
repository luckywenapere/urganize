-- UrgAns playbooks: lessons after a release (2026-12-02, #1477)
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- A week after release day, the AI offers the team one lesson from that
-- rollout, built from what happened in the plan (mock screen 4, approved
-- 29 Nov). The team saves it or says not now.
--
--  - A saved lesson stays with the team that owns the rollout: the AI uses it
--    in that team's answers and nobody else's.
--  - Sharing with Urganize is off unless the person ticks it (decision 3,
--    29 Nov). A shared lesson keeps a copy with names and numbers removed,
--    and waits in /admin/playbooks (Shared lessons tab, mock screen 6) until
--    an admin turns it into a draft card or dismisses it.
--  - One lesson per rollout, ever: once offered it is never offered again,
--    whatever the answer.
--
-- RLS on and no policies, like playbook_cards: every read and write goes
-- through a route that has already checked the caller can see the rollout.
--
-- ROLLBACK (manual):
--   drop table if exists public.playbook_lessons;
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

create table if not exists public.playbook_lessons (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null unique references public.releases(id) on delete cascade,
  -- The rollout's owner: whose team the lesson belongs to.
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  area text not null
    constraint playbook_lessons_area_check
    check (area in ('promotion', 'marketing', 'music_business', 'negotiation',
                    'design', 'operations', 'community', 'brand_strategy')),
  title text not null
    constraint playbook_lessons_title_check check (char_length(title) between 3 and 120),
  body text not null default ''
    constraint playbook_lessons_body_check check (char_length(body) <= 400),
  status text not null default 'suggested'
    constraint playbook_lessons_status_check check (status in ('suggested', 'saved', 'dismissed')),
  -- Sharing with Urganize. 'none' unless the person ticked the box.
  share_status text not null default 'none'
    constraint playbook_lessons_share_check check (share_status in ('none', 'pending', 'added', 'dismissed')),
  shared_title text
    constraint playbook_lessons_shared_title_check check (shared_title is null or char_length(shared_title) <= 120),
  shared_body text
    constraint playbook_lessons_shared_body_check check (shared_body is null or char_length(shared_body) <= 400),
  shared_card_id uuid references public.playbook_cards(id) on delete set null,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playbook_lessons_share_needs_saved
    check (share_status = 'none' or (status = 'saved' and shared_title is not null))
);

create index if not exists playbook_lessons_owner_idx
  on public.playbook_lessons(owner_user_id, created_at desc)
  where status = 'saved';

create index if not exists playbook_lessons_pending_share_idx
  on public.playbook_lessons(created_at)
  where share_status = 'pending';

alter table public.playbook_lessons enable row level security;

drop trigger if exists set_playbook_lessons_updated_at on public.playbook_lessons;
create trigger set_playbook_lessons_updated_at
  before update on public.playbook_lessons
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.playbook_lessons to authenticated, service_role;
