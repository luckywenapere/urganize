-- LOCAL ONLY. The demo the promo kit videos are filmed in (issue #1526), on top
-- of supabase/local/seed.sql. Never run this against production.
--
-- What it adds:
--   the artist "Tobi Adeyemi" and the rollout "Harmattan Gold" (031), with its
--   story, credits, a press kit, and the song on file (version 1; the audio
--   itself is uploaded by tools/promo-kit/run.mjs)
--   curator@test.localhost  the curator being filmed (c1). run.mjs dresses it
--                           as each real curator before filming.
--   tolu@test.localhost     a second curator (c2) with two playlists
--   a credit top-up for the owner's team, so asking Chappi never runs dry
--
-- Dates are relative to today, so the demo looks the same on any day.

begin;

delete from public.playlist_pitches;
delete from public.curator_playlists where curator_user_id in ('00000000-0000-4000-a000-0000000000c1', '00000000-0000-4000-a000-0000000000c2');
delete from public.curator_profiles where user_id in ('00000000-0000-4000-a000-0000000000c1', '00000000-0000-4000-a000-0000000000c2');
delete from public.song_files where song_id = '353797b8-a82f-40f4-bf36-43e52b9979b2';
delete from public.record_songs where id = '353797b8-a82f-40f4-bf36-43e52b9979b2';
delete from public.press_kit_sections where kit_id = 'f755d8b0-95cf-4d26-96f8-86da0c3b558e';
delete from public.press_kits where id = 'f755d8b0-95cf-4d26-96f8-86da0c3b558e';
delete from public.release_epk_fields where release_id = '00000000-0000-4000-a000-000000000031';
delete from public.tasks where release_id = '00000000-0000-4000-a000-000000000031';
delete from public.releases where id = '00000000-0000-4000-a000-000000000031';
delete from public.artists where id = '00000000-0000-4000-a000-000000000021';
delete from public.credit_ledger where dedupe_key = 'video-demo-topup';

-- ── The rollout being pitched ───────────────────────────────────────────────
insert into public.artists (id, owner_user_id, workspace_id, name, slug)
values ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000001',
        '00000000-0000-4000-a000-000000000010', 'Tobi Adeyemi', 'ayo-vance');

insert into public.releases (id, owner_user_id, artist_id, title, artist_name, release_type, status, release_date, metadata)
values ('00000000-0000-4000-a000-000000000031', '00000000-0000-4000-a000-000000000001',
        '00000000-0000-4000-a000-000000000021', 'Harmattan Gold', 'Tobi Adeyemi', 'single', 'planning',
        current_date + 12,
        '{"distribution_prep_added": ["dist_prep_details", "dist_prep_credits", "dist_prep_artwork"]}');

insert into public.tasks (release_id, workspace_id, created_by, title, status, due_date, position, metadata)
select '00000000-0000-4000-a000-000000000031', '00000000-0000-4000-a000-000000000010',
       '00000000-0000-4000-a000-000000000001', t.title, 'todo', current_date - 2, t.pos,
       case when t.task_id is null then jsonb_build_object('handoff_item', t.handoff)
         else jsonb_build_object(
           'phase', 'pre_release',
           'template', jsonb_build_object('role', 'manager', 'tags', t.tags, 'task_id', t.task_id, 'optional', false,
                                          'task_type', 'task', 'duration_days', 1, 'compressed_runway', false),
           'distribution_prep', jsonb_build_object('due', to_char(current_date - 2, 'YYYY-MM-DD') || 'T00:00:00.000Z',
                                                   'releaseDate', to_char(current_date + 12, 'YYYY-MM-DD')))
       end
from (values
  ('Set the genre, lyrics language and explicit tag', 1, 'dist_prep_details', '["distribution","planning"]'::jsonb, null),
  ('Add the songwriters to the credits', 2, 'dist_prep_credits', '["distribution","planning"]'::jsonb, null),
  ('Upload the final cover art (3000 x 3000, JPG or PNG)', 3, 'dist_prep_artwork', '["distribution","asset_production"]'::jsonb, null),
  ('Send the cover art to the distributor', 4, null, null, 'cover_art'),
  ('Send the metadata to the distributor', 5, null, null, 'metadata')
) as t(title, pos, task_id, tags, handoff);

insert into public.release_epk_fields (release_id, owner_user_id, story, story_source, credits, updated_by)
values ('00000000-0000-4000-a000-000000000031', '00000000-0000-4000-a000-000000000001',
  'Tobi wrote Harmattan Gold in Jos, the week the dust came in. A slow Afropop love song about waiting out the dry season with someone you miss.',
  'user',
  '[{"name": "Ayo Vance", "role": "Artist and songwriter"}, {"name": "Dami Kolade", "role": "Producer"}, {"name": "Femi Ojo", "role": "Mix and master"}]',
  '00000000-0000-4000-a000-000000000001');

insert into public.press_kits (id, owner_user_id, artist_id, slug, state, visibility, available_for_interview, published_at)
values ('f755d8b0-95cf-4d26-96f8-86da0c3b558e', '00000000-0000-4000-a000-000000000001',
        '00000000-0000-4000-a000-000000000021', 'ayo-vance', 'published', 'public', false, now() - interval '2 days');

insert into public.press_kit_sections (owner_user_id, kit_id, section, content, published_content, status, source, position, hidden)
select '00000000-0000-4000-a000-000000000001', 'f755d8b0-95cf-4d26-96f8-86da0c3b558e',
       s.section, s.content, s.content, s.status, s.source, s.pos, false
from (values
  ('header', '{}'::jsonb, 'empty', 'autofill', 1),
  ('bios', '{"short": "Ayo Vance is an Afropop singer from Jos, now in Lagos. Soft voice, big hooks."}'::jsonb, 'draft', 'user', 2),
  ('latest_release', jsonb_build_object(
     'story', 'Tobi wrote Harmattan Gold in Jos, the week the dust came in. A slow Afropop love song about waiting out the dry season with someone you miss.',
     'title', 'Harmattan Gold', 'releaseId', '00000000-0000-4000-a000-000000000031', 'description', '',
     'releaseDate', to_char(current_date + 12, 'YYYY-MM-DD'), 'releaseType', 'single'), 'draft', 'autofill', 3),
  ('music', '{}'::jsonb, 'empty', 'autofill', 4),
  ('assets', '{}'::jsonb, 'empty', 'autofill', 5),
  ('video', '{}'::jsonb, 'empty', 'autofill', 6),
  ('credits', '{"credits": [{"roles": ["Artist and songwriter"], "legalName": "Ayo Vance", "stageName": "Ayo Vance", "contribution": ""}, {"roles": ["Producer"], "legalName": "Dami Kolade", "stageName": "Dami Kolade", "contribution": ""}, {"roles": ["Mix and master"], "legalName": "Femi Ojo", "stageName": "Femi Ojo", "contribution": ""}]}'::jsonb, 'ready', 'autofill', 7),
  ('numbers', '{}'::jsonb, 'empty', 'autofill', 8),
  ('press', '{}'::jsonb, 'empty', 'autofill', 9),
  ('live', '{}'::jsonb, 'empty', 'autofill', 10),
  ('contact', '{"contacts": [{"name": "Kemi Adebayo", "role": "", "email": "kemi@harmattan.records"}, {"name": "invited@test.localhost", "role": "", "email": "invited@test.localhost"}]}'::jsonb, 'draft', 'user', 11),
  ('links', '{}'::jsonb, 'empty', 'autofill', 12)
) as s(section, content, status, source, pos);

-- The song, version 1. audio_bytes is corrected once the file is uploaded.
insert into public.record_songs (id, workspace_id, title, stage, position, release_id)
values ('353797b8-a82f-40f4-bf36-43e52b9979b2', '00000000-0000-4000-a000-000000000010', 'Harmattan Gold', 'done', 0,
        '00000000-0000-4000-a000-000000000031');

insert into public.song_files (id, workspace_id, song_id, version_number, audio_path, audio_mime, audio_bytes,
                               duration_seconds, file_name, listen_token, created_by)
values ('d5906def-485d-44bf-8a10-2a9c803b9ea4', '00000000-0000-4000-a000-000000000010',
        '353797b8-a82f-40f4-bf36-43e52b9979b2', 1,
        'songs/353797b8-a82f-40f4-bf36-43e52b9979b2/f146a68e-42e6-4ff9-827c-1de1b0abb43b-Harmattan-Gold.mp3',
        'audio/mpeg', 961817, 40, 'Harmattan Gold.mp3', 'OxqrJXpYbMmUHnilsVgW9APL',
        '00000000-0000-4000-a000-000000000001');

-- The owner has already agreed to AI, so asking Chappi goes straight through.
update public.profiles set ai_consent_at = now() - interval '3 days' where id = '00000000-0000-4000-a000-000000000001';

insert into public.credit_ledger (workspace_id, pool, kind, credits, dedupe_key, metadata)
values ('00000000-0000-4000-a000-000000000010', 'topup', 'topup', 450, 'video-demo-topup', '{}');

-- ── Two curators ────────────────────────────────────────────────────────────
-- The seed removes every @test.localhost account first, so these are new.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, last_sign_in_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('Local-rz4BgKBeRTFyxF', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', u.name, 'full_name', u.name),
       now() - interval '3 days', now(), now() - interval '1 day', '', '', '', '', '', '', '', ''
from (values
  ('00000000-0000-4000-a000-0000000000c1'::uuid, 'curator@test.localhost', 'Soundwave Spotlight'),
  ('00000000-0000-4000-a000-0000000000c2'::uuid, 'tolu@test.localhost', 'Tolu Adeyemi')
) as u(id, email, name)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id, 'email', u.email, 'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now()
from (values
  ('00000000-0000-4000-a000-0000000000c1'::uuid, 'curator@test.localhost'),
  ('00000000-0000-4000-a000-0000000000c2'::uuid, 'tolu@test.localhost')
) as u(id, email)
on conflict do nothing;

insert into public.profiles (id, name, email, role, onboarding_completed, onboarding_completed_at, access_approved_at, access_source)
values
  ('00000000-0000-4000-a000-0000000000c1', 'Soundwave Spotlight', 'curator@test.localhost', 'curator', true,
   now() - interval '3 days', now() - interval '3 days', 'admin'),
  ('00000000-0000-4000-a000-0000000000c2', 'Tolu Adeyemi', 'tolu@test.localhost', 'curator', true,
   now() - interval '3 days', now() - interval '3 days', 'admin')
on conflict (id) do update set name = excluded.name, role = excluded.role;

insert into public.curator_profiles (user_id, display_name, bio, slug, published_at)
values
  ('00000000-0000-4000-a000-0000000000c1', 'Soundwave Spotlight',
   'Discover the next wave of African music with Soundwave Spotlight.', 'soundwave-spotlight', now() - interval '2 days'),
  ('00000000-0000-4000-a000-0000000000c2', 'Tolu Adeyemi', '', null, null);

insert into public.curator_playlists (curator_user_id, name, platform, genres, follower_count, url, credit_price)
values
  ('00000000-0000-4000-a000-0000000000c1', 'Soundwave Spotlight Playlist', 'apple_music', '{afrobeats,"afro pop",alternative}', null,
   'https://music.apple.com/ng/playlist/soundwave-spotlight-playlist/pl.u-zPyLmVLCeGbLk6v', 0),
  ('00000000-0000-4000-a000-0000000000c2', 'Harmattan Mornings', 'apple_music', '{Afropop}', 950,
   'https://music.apple.com/playlist/harmattanmornings', 0),
  ('00000000-0000-4000-a000-0000000000c2', 'Lagos Late Night', 'spotify', '{Afrobeats,R&B}', 1800,
   'https://open.spotify.com/playlist/lagoslatenight', 100);

commit;
