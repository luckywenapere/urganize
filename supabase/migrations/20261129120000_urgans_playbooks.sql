-- UrgAns playbooks (2026-11-29, #1448; founder approved docs/mocks/urgans-playbooks)
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- Urganize's own know-how, written as short cards. UrgAns reads the live cards
-- that match a question and shows which ones it used under the answer.
--
-- 1. playbook_cards: one card per row, in one of eight areas. Five written
--    parts (when, what we do, why, in Nigeria, mistakes), where it comes from,
--    and the words people use (keywords) so the right card is found.
--    status: draft (not used), live (used in answers), archived (kept, unused).
--    The team drafts; only a publisher (PLAYBOOK_PUBLISHER_EMAILS) sets live.
-- 2. playbook_feedback: a thumbs up or down on an answer that used cards.
--    A thumbs up keeps only the card ids. A thumbs down also keeps the
--    question, the answer, a reason and an optional note, and waits in the
--    admin review list (status open) until it is fixed or dismissed.
-- 3. NO POLICIES: both tables are read and written only by service-role
--    routes (the admin pages, the UrgAns route and the feedback route).
--    Grants are explicit (Supabase stopped auto-granting on 30 Oct 2026).
-- 4. New tables only. Nothing existing changes.
--
-- ROLLBACK (manual):
--   drop table if exists public.playbook_feedback;
--   drop table if exists public.playbook_cards;
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

create table if not exists public.playbook_cards (
  id uuid primary key default gen_random_uuid(),
  area text not null
    constraint playbook_cards_area_check
    check (area in ('promotion', 'marketing', 'music_business', 'negotiation',
                    'design', 'operations', 'community', 'brand_strategy')),
  title text not null
    constraint playbook_cards_title_check check (char_length(title) between 3 and 80),
  when_text text not null default ''
    constraint playbook_cards_when_check check (char_length(when_text) <= 600),
  what_we_do text not null default ''
    constraint playbook_cards_what_check check (char_length(what_we_do) <= 600),
  why text not null default ''
    constraint playbook_cards_why_check check (char_length(why) <= 600),
  in_nigeria text not null default ''
    constraint playbook_cards_nigeria_check check (char_length(in_nigeria) <= 600),
  mistakes text not null default ''
    constraint playbook_cards_mistakes_check check (char_length(mistakes) <= 600),
  source_note text not null default ''
    constraint playbook_cards_source_check check (char_length(source_note) <= 300),
  keywords text[] not null default '{}'
    constraint playbook_cards_keywords_check check (cardinality(keywords) <= 16),
  status text not null default 'draft'
    constraint playbook_cards_status_check check (status in ('draft', 'live', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists playbook_cards_live_idx
  on public.playbook_cards(area)
  where status = 'live';

alter table public.playbook_cards enable row level security;

drop trigger if exists set_playbook_cards_updated_at on public.playbook_cards;
create trigger set_playbook_cards_updated_at
  before update on public.playbook_cards
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.playbook_cards to authenticated, service_role;

create table if not exists public.playbook_feedback (
  id uuid primary key default gen_random_uuid(),
  card_ids uuid[] not null
    constraint playbook_feedback_cards_check check (cardinality(card_ids) between 1 and 5),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null
    constraint playbook_feedback_kind_check check (kind in ('up', 'down')),
  reason text
    constraint playbook_feedback_reason_check
    check (reason is null or reason in ('wrong_for_nigeria', 'out_of_date', 'too_general', 'other')),
  note text
    constraint playbook_feedback_note_check check (note is null or char_length(note) <= 1000),
  question text
    constraint playbook_feedback_question_check check (question is null or char_length(question) <= 2000),
  answer text
    constraint playbook_feedback_answer_check check (answer is null or char_length(answer) <= 4000),
  status text not null default 'none'
    constraint playbook_feedback_status_check check (status in ('none', 'open', 'fixed', 'dismissed')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint playbook_feedback_down_is_reviewed
    check ((kind = 'up' and status = 'none' and question is null and answer is null and note is null)
        or (kind = 'down' and status <> 'none'))
);

create index if not exists playbook_feedback_open_idx
  on public.playbook_feedback(created_at)
  where status = 'open';

create index if not exists playbook_feedback_cards_idx
  on public.playbook_feedback using gin (card_ids);

alter table public.playbook_feedback enable row level security;

grant select, insert, update, delete on public.playbook_feedback to authenticated, service_role;
