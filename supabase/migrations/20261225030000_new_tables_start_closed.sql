-- A new table starts closed to the browser, and reordering playbook steps in the
-- database is for the server only.
-- Applied on production on 25 December 2026. Safe to run again.
--
-- Replaces the table and sequence defaults of 20261024120000_explicit_table_grants.sql.
-- The service role keeps its defaults, and no existing table changes.

begin;

-- 1. Reordering playbook steps in the database is for the server only.
do $$
declare
  f regprocedure := to_regprocedure('public.reorder_release_playbook_steps(uuid, uuid, text, uuid[])');
begin
  if f is not null then
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end if;
end $$;

-- 2. A new table starts closed to the browser. A migration that needs one open
--    grants it by name. Today's tables keep the access they have.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

commit;
