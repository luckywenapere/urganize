-- The browser reads and writes only the tables it uses. Everything else goes
-- through the server, which uses the service role and is not affected here.
-- Applied on production on 25 December 2026. Do not run it again once a later
-- migration has granted the browser another table: this file would remove that.

begin;

-- 1. The browser may only touch the tables it uses.
do $$
declare
  t record;
begin
  for t in
    select c.oid::regclass as rel, c.relname, c.relkind
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p', 'v', 'm')
  loop
    if t.relkind in ('r', 'p') then
      execute format('alter table %s enable row level security', t.rel);
    end if;
    -- The public roadmap, and the two public application forms, stay as they are.
    if t.relname in ('feature_ideas', 'feature_votes', 'roadmap_ideas_public',
                     'creative_applications', 'curator_applications') then
      continue;
    end if;
    execute format('revoke all on %s from anon, authenticated', t.rel);
  end loop;
end $$;

grant select on public.curator_profiles, public.subscriptions, public.notifications to authenticated;
grant select, insert, update on public.profiles to authenticated;

do $$ begin
  if to_regclass('public.dayzero_licenses') is not null then
    execute 'grant select on public.dayzero_licenses to authenticated';
  end if;
end $$;

-- 2. Paid and access fields on a profile are set by the server, and the email
--    on a profile matches the signed-in account.
create or replace function public.protect_profile_paid_and_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claims jsonb := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
begin
  if coalesce(claims ->> 'role', '') not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if coalesce(new.is_subscribed, false)
       or coalesce(new.trial_used, false)
       or new.trial_started_at is not null
       or new.trial_ends_at is not null
       or new.paid_at is not null
       or new.promo_code is not null
       or new.promo_redeemed_at is not null
       or new.access_approved_at is not null
       or new.access_source is not null then
      raise exception 'profiles: paid and access fields can only be set by the service role'
        using errcode = '42501';
    end if;
    if coalesce(new.email, '') <> ''
       and lower(new.email) is distinct from lower(claims ->> 'email') then
      raise exception 'profiles: email must match the signed-in account' using errcode = '42501';
    end if;
  else
    if coalesce(new.is_subscribed, false) is distinct from coalesce(old.is_subscribed, false) then
      raise exception 'profiles: paid fields can only be modified by the service role'
        using errcode = '42501';
    end if;
    if new.email is distinct from old.email
       and lower(new.email) is distinct from lower(claims ->> 'email') then
      raise exception 'profiles: email must match the signed-in account' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_paid_and_email on public.profiles;
create trigger profiles_protect_paid_and_email
  before insert or update on public.profiles
  for each row execute function public.protect_profile_paid_and_email();

-- 3. Spending is read through the server, and follows the rollouts a manager is
--    given.
create or replace function public.can_view_release_spend(p_release_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (auth.uid() is null or auth.uid() = p_user_id)
    and p_user_id is not null
    and (
      exists (
        select 1 from public.releases r
        where r.id = p_release_id and r.owner_user_id = p_user_id
      )
      or exists (
        select 1
        from public.releases r
        join public.workspaces w on w.owner_id = r.owner_user_id
        join public.workspace_members m on m.workspace_id = w.id
        where r.id = p_release_id
          and m.user_id = p_user_id
          and m.status = 'active'
          and m.role in ('owner', 'admin')
          and (m.artist_scope_id is null or m.artist_scope_id = r.artist_id)
          and (m.release_scope_ids is null or r.id = any (m.release_scope_ids))
      )
    );
$$;

revoke all on function public.can_view_release_spend(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_spend_by_category(uuid, date) from public, anon, authenticated;
grant execute on function public.can_view_release_spend(uuid, uuid) to service_role;
grant execute on function public.release_spend_by_category(uuid, date) to service_role;

commit;
