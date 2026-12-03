-- The CRM: what each lead is (#1485, approved 3 Dec 2026).
--
-- Leads only (manager, label, artist, distributor, other). Investors, partners
-- and press keep their role line, so it is null for them. Filled by the AI
-- from notes, guessed from sign-up for people added from the app, and changed
-- by hand on a person's page.
--
-- The cursor for adding new sign-ups by themselves lives in app_settings
-- (key crm_app_sync), so nothing else changes here.

alter table public.crm_people
  add column if not exists lead_type text
  check (lead_type is null or lead_type in ('manager', 'label', 'artist', 'distributor', 'other'));
