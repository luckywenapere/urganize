-- Direct to fan (#1544, 5 Dec 2026): fans buy a song once at the artist's price.
--
-- * song_sales: one row per song that has been put on sale. buy_token is the
--   key to the public buy page (/buy/<token>), so the link stays the same when
--   the price changes or selling is paused and started again. The payout is
--   fixed on the row (payout_account_id, subaccount_code) when selling starts or
--   the bank changes; each purchase copies it, so a sale settles to the account
--   it was made against.
-- * song_purchases: one row per checkout. paystack_reference is the key the
--   webhook and the thank-you page settle on (whichever is first; the second
--   finds it paid). download_token is the key to the download, which works
--   five times over 30 days (lib/song-sales.ts).
-- * Money is kobo. price_kobo is the artist's price, fee_kobo the card fee the
--   fan pays on top, artist_share_kobo what goes to the artist's bank,
--   platform_fee_kobo Urganize's cut (0 at launch).
-- * RLS on, no policies: every read and write goes through a service-role
--   route, as song_files does.

create table if not exists public.song_sales (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  song_id           uuid not null unique references public.record_songs(id) on delete cascade,
  price_kobo        integer not null check (price_kobo between 20000 and 5000000),
  status            text not null default 'on' check (status in ('on', 'off')),
  buy_token         text not null unique check (char_length(buy_token) between 16 and 64),
  payout_user_id    uuid null references auth.users(id) on delete set null,
  payout_account_id uuid null,
  subaccount_code   text null,
  created_by        uuid null references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists song_sales_workspace_idx on public.song_sales (workspace_id);

create table if not exists public.song_purchases (
  id                 uuid primary key default gen_random_uuid(),
  sale_id            uuid not null references public.song_sales(id) on delete cascade,
  song_id            uuid not null references public.record_songs(id) on delete cascade,
  workspace_id       uuid not null references public.workspaces(id) on delete cascade,
  file_id            uuid null references public.song_files(id) on delete set null,
  fan_email          text not null check (char_length(fan_email) between 3 and 254),
  price_kobo         integer not null check (price_kobo > 0),
  fee_kobo           integer not null default 0 check (fee_kobo >= 0),
  total_kobo         integer not null check (total_kobo > 0),
  artist_share_kobo  integer not null check (artist_share_kobo >= 0),
  platform_fee_kobo  integer not null default 0 check (platform_fee_kobo >= 0),
  subaccount_code    text null,
  paystack_reference text not null unique,
  paystack_fee_kobo  integer null,
  status             text not null default 'pending' check (status in ('pending', 'paid', 'needs_review')),
  paid_at            timestamptz null,
  download_token     text null unique,
  download_count     integer not null default 0 check (download_count >= 0),
  download_expires_at timestamptz null,
  emailed_at         timestamptz null,
  song_title         text not null default '',
  artist_name        text not null default '',
  created_at         timestamptz not null default now(),
  check (total_kobo = price_kobo + fee_kobo),
  check (artist_share_kobo + platform_fee_kobo = price_kobo)
);

create index if not exists song_purchases_sale_idx on public.song_purchases (sale_id, status, paid_at desc);
create index if not exists song_purchases_song_idx on public.song_purchases (song_id, status);

alter table public.song_sales enable row level security;
alter table public.song_purchases enable row level security;

grant select, insert, update, delete on public.song_sales to service_role;
grant select, insert, update, delete on public.song_purchases to service_role;
