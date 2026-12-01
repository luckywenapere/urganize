-- Feedback links (#1460): an artist's team shares unreleased songs privately and
-- gets honest feedback back.
--
-- A PROJECT belongs to an artist (a demo batch, an EP, one song) and holds
-- TRACKS. Each track keeps every VERSION of its audio, so replacing a mix keeps
-- the links and keeps the feedback the old mix got.
--
-- Who can listen is the project's `access`:
--   team   only the team, every outside link answers "not available"
--   invite people you send it to, each with their own INVITE token
--   link   the invites, plus one group link (`group_token`) anyone can open
-- A person invite names who it is for, so feedback through it carries that
-- name. The group link is anonymous.
--
-- Listeners never sign in. A listener is a hash of the link token and a random
-- id their browser keeps (`listener_key`), so the artist sees "3 people" and
-- nobody gets a listening history.
--
-- Every read and write goes through a server route with the service role, so
-- every table has row level security on and NO policies: no browser can touch
-- them directly. Rows are stamped with the ARTIST'S OWNER (owner_user_id), the
-- same rule press kits and rollouts follow, so a project does not vanish when
-- the teammate who made it leaves.
--
-- Audio, covers and voice notes live in the private release-assets bucket under
-- feedback/<project id>/. Listeners only ever get a short signed link to a
-- compressed copy; the master never leaves the team.

create table if not exists public.feedback_projects (
  id            uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  artist_id     uuid not null references public.artists(id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 160),
  cover_path    text null,
  access        text not null default 'invite' check (access in ('team', 'invite', 'link')),
  group_token   text not null unique,
  group_audience text not null default 'fan' check (group_audience in ('ar', 'dj', 'fan')),
  created_by    uuid null references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz null
);

create index if not exists feedback_projects_artist_idx
  on public.feedback_projects (artist_id, created_at desc)
  where deleted_at is null;

create table if not exists public.feedback_tracks (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.feedback_projects(id) on delete cascade,
  position       integer not null default 0,
  title          text not null check (char_length(btrim(title)) between 1 and 160),
  bpm            integer null check (bpm is null or bpm between 40 and 250),
  music_key      text null check (music_key is null or char_length(music_key) <= 16),
  hook_seconds   integer null check (hook_seconds is null or hook_seconds between 0 and 3600),
  ai_summary     text null,
  ai_summary_at  timestamptz null,
  ai_summary_basis integer null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz null
);

create index if not exists feedback_tracks_project_idx
  on public.feedback_tracks (project_id, position)
  where deleted_at is null;

-- The current version of a track is its highest version_number.
create table if not exists public.feedback_versions (
  id               uuid primary key default gen_random_uuid(),
  track_id         uuid not null references public.feedback_tracks(id) on delete cascade,
  version_number   integer not null check (version_number >= 1),
  audio_path       text not null,
  audio_mime       text not null,
  audio_bytes      bigint not null check (audio_bytes > 0),
  duration_seconds integer null check (duration_seconds is null or duration_seconds between 1 and 3600),
  file_name        text not null,
  created_by       uuid null references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (track_id, version_number)
);

create table if not exists public.feedback_invites (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.feedback_projects(id) on delete cascade,
  token             text not null unique,
  audience          text not null default 'ar' check (audience in ('ar', 'dj', 'fan')),
  recipient_name    text not null check (char_length(btrim(recipient_name)) between 1 and 80),
  recipient_contact text null check (recipient_contact is null or char_length(recipient_contact) <= 160),
  created_by        uuid null references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  first_opened_at   timestamptz null,
  last_opened_at    timestamptz null,
  revoked_at        timestamptz null
);

create index if not exists feedback_invites_project_idx
  on public.feedback_invites (project_id, created_at desc);

-- One row per time someone pressed play. furthest_seconds is how far into the
-- song they got, which is what the "where people stopped" line is drawn from.
create table if not exists public.feedback_plays (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references public.feedback_projects(id) on delete cascade,
  track_id         uuid not null references public.feedback_tracks(id) on delete cascade,
  version_id       uuid null references public.feedback_versions(id) on delete set null,
  invite_id        uuid null references public.feedback_invites(id) on delete set null,
  listener_key     text not null,
  furthest_seconds integer not null default 0 check (furthest_seconds between 0 and 3600),
  heard_seconds    integer not null default 0 check (heard_seconds between 0 and 36000),
  finished         boolean not null default false,
  started_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists feedback_plays_track_idx
  on public.feedback_plays (track_id, started_at desc);

create table if not exists public.feedback_reactions (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.feedback_projects(id) on delete cascade,
  track_id     uuid not null references public.feedback_tracks(id) on delete cascade,
  version_id   uuid null references public.feedback_versions(id) on delete set null,
  invite_id    uuid null references public.feedback_invites(id) on delete set null,
  listener_key text not null,
  kind         text not null check (kind in ('fire', 'lost', 'again')),
  at_seconds   integer not null check (at_seconds between 0 and 3600),
  created_at   timestamptz not null default now()
);

create index if not exists feedback_reactions_track_idx
  on public.feedback_reactions (track_id, created_at desc);

-- One answer per listener per track, updated as they add to it.
create table if not exists public.feedback_responses (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.feedback_projects(id) on delete cascade,
  track_id          uuid not null references public.feedback_tracks(id) on delete cascade,
  version_id        uuid null references public.feedback_versions(id) on delete set null,
  invite_id         uuid null references public.feedback_invites(id) on delete set null,
  listener_key      text not null,
  would_replay      boolean null,
  chips             text[] not null default '{}',
  comment           text null check (comment is null or char_length(comment) <= 1000),
  voice_path        text null,
  voice_seconds     integer null check (voice_seconds is null or voice_seconds between 1 and 60),
  voice_at_seconds  integer null check (voice_at_seconds is null or voice_at_seconds between 0 and 3600),
  transcript        text null,
  transcript_status text null check (transcript_status is null or transcript_status in ('pending', 'done', 'failed')),
  sent_at           timestamptz null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (track_id, listener_key)
);

create index if not exists feedback_responses_track_idx
  on public.feedback_responses (track_id, updated_at desc);

do $$
declare t text;
begin
  foreach t in array array['feedback_projects', 'feedback_tracks', 'feedback_plays', 'feedback_responses'] loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end $$;

alter table public.feedback_projects  enable row level security;
alter table public.feedback_tracks    enable row level security;
alter table public.feedback_versions  enable row level security;
alter table public.feedback_invites   enable row level security;
alter table public.feedback_plays     enable row level security;
alter table public.feedback_reactions enable row level security;
alter table public.feedback_responses enable row level security;
