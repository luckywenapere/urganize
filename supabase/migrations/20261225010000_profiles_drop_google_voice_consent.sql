-- The Google voice question is gone (Oyin, 25 Dec 2026): the microphone just
-- works. Nothing reads this column any more, so the answers go too.
--
-- Apply AFTER the code that stops writing it is live.
-- Rollback: re-run 20261224120000_profiles_google_voice_consent.sql.

alter table public.profiles
  drop column if exists google_voice_consent_at;
