-- Pick your song in Send to curators (#1501, 3 Dec 2026).
--
-- One song object for the whole life of a song: record_songs. It already holds
-- the songs of a project (Idea, Recording, Mixing, Done). Now a song can also
-- sit on a rollout with no project (release_id), and it can carry audio files.
--
-- * record_songs.record_id becomes nullable; release_id says which rollout the
--   song is on. A project's songs get the rollout's id when the project becomes
--   a rollout (completeRecordRollout); the update below backfills the songs of
--   projects already planned.
-- * song_files: one row per uploaded version, MP3 only (the browser turns WAV
--   and FLAC into MP3 first, as feedback links do). listen_token is the key to
--   the public page a curator opens (/s/<token>), so a pitch keeps the exact
--   version it was sent with.
-- * RLS on, no policies: every read and write goes through a service-role route.

alter table public.record_songs alter column record_id drop not null;

alter table public.record_songs
  add column if not exists release_id uuid null references public.releases(id) on delete set null;

create index if not exists record_songs_release_idx
  on public.record_songs (release_id, position)
  where release_id is not null;

update public.record_songs s
   set release_id = r.release_id
  from public.next_records r
 where s.record_id = r.id
   and r.release_id is not null
   and s.release_id is null;

create table if not exists public.song_files (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  song_id          uuid not null references public.record_songs(id) on delete cascade,
  version_number   integer not null check (version_number >= 1),
  audio_path       text not null check (char_length(audio_path) between 1 and 500),
  audio_mime       text not null,
  audio_bytes      bigint not null check (audio_bytes > 0),
  duration_seconds integer null check (duration_seconds is null or duration_seconds between 1 and 3600),
  file_name        text not null check (char_length(file_name) between 1 and 200),
  listen_token     text not null unique check (char_length(listen_token) between 20 and 64),
  created_by       uuid null references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (song_id, version_number)
);

create index if not exists song_files_song_idx on public.song_files (song_id, version_number desc);

alter table public.song_files enable row level security;

grant select, insert, update, delete on public.song_files to authenticated, service_role;
