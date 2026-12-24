-- Permission to send a voice clip to Google (2026-12-24, #1724).
--
-- Dictation goes to OpenAI. When OpenAI is down, Google can do it instead, but
-- only for somebody who said yes to that: this is the moment they did. Null
-- means they have not been asked, or said no, or took it back in Settings.
--
-- Separate from ai_consent_at on purpose: that one is the whole-app AI question
-- (still switched off), and a yes about Google must not count as a yes to it.
-- User-writable under the existing profiles RLS, like ai_consent_at.
--
-- Rollback:
--   alter table public.profiles drop column if exists google_voice_consent_at;

alter table public.profiles
  add column if not exists google_voice_consent_at timestamptz;

comment on column public.profiles.google_voice_consent_at is
  'When the person agreed that Google may turn their voice into text. Null = not agreed.';
