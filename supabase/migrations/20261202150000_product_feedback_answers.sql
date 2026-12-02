-- The feedback form at /feedback (2026-12-02, #1481)
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- Oyin's Google form, "Urganize: 5 quick questions", moved onto our own page
-- (mock approved 2 Dec, docs/mocks/feedback-form). One row per answer sent.
-- Rules for what a row may hold: apps/web/lib/feedback-form.ts.
--
--  - Anyone can send it, signed in or not. A signed-in sender's user id is
--    kept so the admin page can show their account email.
--  - ip_hash is a salted hash of the sender's IP, only for the rate limit.
--    The address itself is never stored.
--
-- RLS on and no policies: the public route writes with the service role after
-- checking the form, and only /api/admin/feedback (ADMIN_EMAILS) reads.
--
-- ROLLBACK (manual):
--   drop table if exists public.product_feedback_answers;
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

create table if not exists public.product_feedback_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  feel text not null
    constraint product_feedback_answers_feel_check check (feel in ('very', 'somewhat', 'not')),
  main_use text not null default ''
    constraint product_feedback_answers_main_use_check check (char_length(main_use) <= 2000),
  best_for text not null default ''
    constraint product_feedback_answers_best_for_check check (char_length(best_for) <= 2000),
  better text not null default ''
    constraint product_feedback_answers_better_check check (char_length(better) <= 2000),
  help text[] not null default '{}'
    constraint product_feedback_answers_help_check
    check (help <@ array['call', 'plan_release', 'new_screens']::text[]),
  contact text not null default ''
    constraint product_feedback_answers_contact_check check (char_length(contact) <= 200),
  name text not null default ''
    constraint product_feedback_answers_name_check check (char_length(name) <= 120),
  ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists product_feedback_answers_created_idx
  on public.product_feedback_answers(created_at desc);

create index if not exists product_feedback_answers_ip_idx
  on public.product_feedback_answers(ip_hash, created_at desc)
  where ip_hash is not null;

alter table public.product_feedback_answers enable row level security;

grant select, insert, update, delete on public.product_feedback_answers to service_role;
