-- Creative portal (issue #1507, 2026-12-03).
--
-- Marketing service providers (designers, content creators, PR, video, ads,
-- influencers) apply and are approved the way playlist curators are. Teams post
-- paid requests for a release, the first approved creative to pick one gets it,
-- the team pays to start, and the creative's share goes straight to their bank
-- through the same Paystack subaccount curators use. Urganize keeps 20%.
--
-- Founder decisions (issue #1507): pay at once like curator pitches (a flat
-- split to the creative's subaccount, a full refund to the team on a missed
-- delivery, and the creative's share taken back from their next job), a 20%
-- share, six kinds of work, and the first creative to pick a request gets it.
--
-- A creative is a member of the curator portal: approving an application mints
-- the existing single-use curator invite, and the join route writes the
-- curator_profiles row as it always has, plus the creative_profiles row below.
-- Bank details are curator_payout_accounts, unchanged.
--
-- Access (CLAUDE.md principle 9, explicit grants): RLS is on for every table.
-- Every table revokes all from anon and authenticated first, then grants only
-- what is meant. All writes go through server routes with the service role,
-- which carry checks RLS cannot express (first to pick wins, the 24 hour pay
-- window, the split adding up).
--
--   creative_applications  anon may INSERT a fresh application only.
--   creative_profiles      a creative may SELECT their own row.
--   creative_requests      no client policy: the team side and the creative
--                          side read different columns through routes.
--   creative_job_payments  a creative may SELECT their own payments.
--   creative_recoveries    a creative may SELECT their own recoveries.
--
-- Safe to run more than once.
--
-- ROLLBACK (manual, if ever needed):
--   drop table if exists public.creative_recoveries;
--   drop table if exists public.creative_job_payments;
--   drop table if exists public.creative_requests;
--   drop table if exists public.creative_profiles;
--   drop table if exists public.creative_applications;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- 1. creative_applications
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

create table if not exists public.creative_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  kinds text[] not null check (
    cardinality(kinds) between 1 and 6
    and kinds <@ array['cover_art', 'content', 'pr', 'video', 'ads', 'influencer']::text[]
  ),
  work_url text not null check (char_length(work_url) between 1 and 500),
  min_price_kobo bigint not null check (min_price_kobo > 0),
  contact text not null check (char_length(contact) between 1 and 120),
  contact_kind text not null default 'whatsapp' check (contact_kind in ('email', 'whatsapp')),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'approved', 'declined')),
  invite_id uuid references public.curator_invites(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists creative_applications_status_created_idx
  on public.creative_applications(status, created_at desc);
create index if not exists creative_applications_ip_created_idx
  on public.creative_applications(ip_hash, created_at desc);
create index if not exists creative_applications_contact_created_idx
  on public.creative_applications(contact, created_at desc);
create index if not exists creative_applications_invite_idx
  on public.creative_applications(invite_id)
  where invite_id is not null;

alter table public.creative_applications enable row level security;

drop policy if exists "Anyone can send a new creative application" on public.creative_applications;
create policy "Anyone can send a new creative application"
  on public.creative_applications
  for insert
  to anon
  with check (
    status = 'new'
    and invite_id is null
    and reviewed_by is null
    and reviewed_at is null
  );

revoke all on public.creative_applications from anon, authenticated;
grant insert on public.creative_applications to anon;
grant select, insert, update, delete on public.creative_applications to service_role;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- 2. creative_profiles
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- The creative capability. Its existence is what makes an account a creative,
-- the same way a curator_profiles row makes it a playlist owner.

create table if not exists public.creative_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  application_id uuid references public.creative_applications(id) on delete set null,
  kinds text[] not null check (
    cardinality(kinds) between 1 and 6
    and kinds <@ array['cover_art', 'content', 'pr', 'video', 'ads', 'influencer']::text[]
  ),
  work_url text check (work_url is null or char_length(work_url) <= 500),
  min_price_kobo bigint check (min_price_kobo is null or min_price_kobo > 0),
  paused_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_creative_profiles_updated_at on public.creative_profiles;
create trigger set_creative_profiles_updated_at
before update on public.creative_profiles
for each row execute function public.set_updated_at();

alter table public.creative_profiles enable row level security;

drop policy if exists "Creatives view their profile" on public.creative_profiles;
create policy "Creatives view their profile"
  on public.creative_profiles
  for select
  to authenticated
  using (user_id = auth.uid());

revoke all on public.creative_profiles from anon, authenticated;
grant select on public.creative_profiles to authenticated;
grant select, insert, update, delete on public.creative_profiles to service_role;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- 3. creative_requests
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- One paid job a team posts for a release.
--
--   open       posted, nobody has picked it
--   picked     a creative picked it; the team has until pay_by to pay
--   paid       the team paid; the creative is working
--   delivered  the creative delivered; the team approves or asks for changes
--   approved   the team approved the work
--   refunded   not delivered in time; the team got its money back
--   cancelled  the team took it down before paying
--
-- release_id goes null rather than cascading: a paid job and its money record
-- must outlive the release. The display fields are denormalized for the same
-- reason, and so the creative's read path never has to join a team's tables.

create table if not exists public.creative_requests (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  workspace_id uuid references public.workspaces(id) on delete set null,
  release_id uuid references public.releases(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('cover_art', 'content', 'pr', 'video', 'ads', 'influencer')),
  brief text not null check (char_length(brief) between 1 and 2000),
  budget_kobo bigint not null check (budget_kobo > 0),
  due_on date not null,
  status text not null default 'open' check (status in (
    'open', 'picked', 'paid', 'delivered', 'approved', 'refunded', 'cancelled'
  )),
  release_title text not null default '',
  artist_name text not null default '',
  poster_name text not null default '',
  creative_user_id uuid references auth.users(id) on delete set null,
  creative_name text not null default '',
  picked_at timestamptz,
  pay_by timestamptz,
  paystack_reference text unique check (paystack_reference is null or char_length(paystack_reference) between 1 and 100),
  authorization_url text,
  checkout_started_at timestamptz,
  -- Fixed when the team opens checkout, so the webhook settles exactly the
  -- split Paystack was told about.
  checkout_payout_account_id uuid references public.curator_payout_accounts(id) on delete set null,
  checkout_subaccount_code text,
  checkout_share_kobo bigint check (checkout_share_kobo is null or checkout_share_kobo >= 0),
  checkout_recovery_kobo bigint check (checkout_recovery_kobo is null or checkout_recovery_kobo >= 0),
  paid_at timestamptz,
  delivered_at timestamptz,
  delivery_note text check (delivery_note is null or char_length(delivery_note) <= 2000),
  delivery_links text[] not null default '{}'::text[] check (cardinality(delivery_links) <= 10),
  changes_note text check (changes_note is null or char_length(changes_note) <= 1000),
  approved_at timestamptz,
  refunded_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creative_requests_picked_has_creative check (
    status in ('open', 'cancelled') or creative_user_id is not null
  )
);

create index if not exists creative_requests_open_idx
  on public.creative_requests(kind, created_at desc)
  where status = 'open';
create index if not exists creative_requests_release_idx
  on public.creative_requests(release_id, created_at desc);
create index if not exists creative_requests_owner_idx
  on public.creative_requests(owner_user_id, created_at desc);
create index if not exists creative_requests_creative_idx
  on public.creative_requests(creative_user_id, updated_at desc)
  where creative_user_id is not null;
create index if not exists creative_requests_pay_by_idx
  on public.creative_requests(pay_by)
  where status = 'picked';
create index if not exists creative_requests_due_idx
  on public.creative_requests(due_on)
  where status = 'paid';

drop trigger if exists set_creative_requests_updated_at on public.creative_requests;
create trigger set_creative_requests_updated_at
before update on public.creative_requests
for each row execute function public.set_updated_at();

alter table public.creative_requests enable row level security;

-- No select, insert, update or delete policy on purpose: see the header.

revoke all on public.creative_requests from anon, authenticated;
grant select, insert, update, delete on public.creative_requests to service_role;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- 4. creative_job_payments
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- One row per PAID request, written when the charge is settled. The same rules
-- as pitch_payments: creative_share_kobo is the nominal share (budget minus the
-- Urganize fee), recovery_applied_kobo is the part Urganize kept to clear an
-- earlier missed job, so the creative's bank received the difference.

create table if not exists public.creative_job_payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique references public.creative_requests(id) on delete set null,
  creative_user_id uuid not null,
  payer_user_id uuid not null,
  payout_account_id uuid references public.curator_payout_accounts(id) on delete set null,
  paystack_subaccount_code text,
  price_kobo bigint not null check (price_kobo > 0),
  creative_share_kobo bigint not null check (creative_share_kobo >= 0),
  platform_fee_kobo bigint not null check (platform_fee_kobo >= 0),
  recovery_applied_kobo bigint not null default 0 check (recovery_applied_kobo >= 0),
  paystack_fee_kobo bigint check (paystack_fee_kobo is null or paystack_fee_kobo >= 0),
  paystack_transaction_id bigint,
  paystack_reference text not null unique,
  status text not null default 'paid' check (status in ('paid', 'refund_pending', 'refunded', 'refund_failed')),
  paid_at timestamptz not null,
  refund_reason text check (refund_reason is null or refund_reason in ('missed_delivery', 'admin')),
  refund_requested_at timestamptz,
  refund_attempts integer not null default 0 check (refund_attempts >= 0),
  refund_last_error text check (refund_last_error is null or char_length(refund_last_error) <= 500),
  paystack_refund_id bigint,
  refunded_at timestamptz,
  kind text not null default '',
  release_title text not null default '',
  artist_name text not null default '',
  creative_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creative_job_payments_split_adds_up check (creative_share_kobo + platform_fee_kobo = price_kobo),
  constraint creative_job_payments_recovery_within_share check (recovery_applied_kobo <= creative_share_kobo)
);

create index if not exists creative_job_payments_creative_idx
  on public.creative_job_payments(creative_user_id, paid_at desc);
create index if not exists creative_job_payments_refund_pending_idx
  on public.creative_job_payments(refund_requested_at)
  where status = 'refund_pending';

drop trigger if exists set_creative_job_payments_updated_at on public.creative_job_payments;
create trigger set_creative_job_payments_updated_at
before update on public.creative_job_payments
for each row execute function public.set_updated_at();

alter table public.creative_job_payments enable row level security;

drop policy if exists "Creatives view their job payments" on public.creative_job_payments;
create policy "Creatives view their job payments"
  on public.creative_job_payments
  for select
  to authenticated
  using (creative_user_id = auth.uid());

revoke all on public.creative_job_payments from anon, authenticated;
grant select on public.creative_job_payments to authenticated;
grant select, insert, update, delete on public.creative_job_payments to service_role;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- 5. creative_recoveries
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- A missed delivery refunds the team in full. The creative's share has usually
-- reached their bank already, so Urganize funds that refund and this row is
-- what the creative owes back. It is cleared from their next paid jobs, oldest
-- first. One row per refunded payment, so a sweep run twice never charges a
-- creative twice for one miss.

create table if not exists public.creative_recoveries (
  id uuid primary key default gen_random_uuid(),
  creative_user_id uuid not null,
  source_payment_id uuid not null unique references public.creative_job_payments(id) on delete restrict,
  owed_kobo bigint not null check (owed_kobo > 0),
  recovered_kobo bigint not null default 0 check (recovered_kobo >= 0),
  status text not null default 'open' check (status in ('open', 'cleared', 'written_off')),
  cleared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creative_recoveries_within_owed check (recovered_kobo <= owed_kobo)
);

create index if not exists creative_recoveries_open_idx
  on public.creative_recoveries(creative_user_id, created_at)
  where status = 'open';

drop trigger if exists set_creative_recoveries_updated_at on public.creative_recoveries;
create trigger set_creative_recoveries_updated_at
before update on public.creative_recoveries
for each row execute function public.set_updated_at();

alter table public.creative_recoveries enable row level security;

drop policy if exists "Creatives view their recoveries" on public.creative_recoveries;
create policy "Creatives view their recoveries"
  on public.creative_recoveries
  for select
  to authenticated
  using (creative_user_id = auth.uid());

revoke all on public.creative_recoveries from anon, authenticated;
grant select on public.creative_recoveries to authenticated;
grant select, insert, update, delete on public.creative_recoveries to service_role;
