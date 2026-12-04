-- Lock the billing tables and two hand-made backups (NDPA audit, Linear URG-22, #1528).
--
-- Found 2026-12-04: "Service role can manage subscriptions" and "... payments"
-- were FOR ALL USING (true) with roles {public}, not {service_role}. So the
-- public anon key, signed in or not, could read every customer's subscription
-- and payment rows and insert, update or delete them. Verified live with the
-- anon key before this ran (3 subscriptions, 12 payments readable).
--
-- The service role bypasses RLS, so these policies were never needed for the
-- server. Each table keeps its "Users can view own ..." SELECT policy, which is
-- the only thing the browser reads. Nothing in apps/web writes these tables
-- from a client component (checked).
--
-- Policies before this migration, for reference (pg_policies):
--   payments      "Service role can manage payments"      {public} ALL    true
--   payments      "Users can view own payments"           {public} SELECT auth.uid() = user_id
--   subscriptions "Service role can manage subscriptions" {public} ALL    true
--   subscriptions "Users can view own subscription"       {public} SELECT auth.uid() = user_id
--
-- No row data changes here.

drop policy if exists "Service role can manage subscriptions" on public.subscriptions;
drop policy if exists "Service role can manage payments" on public.payments;

revoke insert, update, delete, truncate on public.subscriptions from anon, authenticated;
revoke insert, update, delete, truncate on public.payments from anon, authenticated;

-- Hand-made backup tables created with RLS off, so readable through the
-- public API. Lock them to the service role. Not dropped: they are backups.
do $$
begin
  if to_regclass('public.artists_backup_20261125') is not null then
    execute 'alter table public.artists_backup_20261125 enable row level security';
    execute 'revoke all on public.artists_backup_20261125 from anon, authenticated';
  end if;
  if to_regclass('public.record_songs_backup_20261203') is not null then
    execute 'alter table public.record_songs_backup_20261203 enable row level security';
    execute 'revoke all on public.record_songs_backup_20261203 from anon, authenticated';
  end if;
end $$;
