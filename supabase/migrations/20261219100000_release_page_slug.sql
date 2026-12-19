-- A rollout's public release page (#1626): urganize.co/<artist>/<release>.
--
-- Artist names are only unique inside a team, so two teams can both have a
-- "dorian". The page address is therefore claimed once, the first time the
-- page is shared, and kept here: unique across everyone, never reused while
-- this rollout holds it. Null until the page is shared.
--
-- The shape is two slugs joined by one slash, the same slug rule press kits use.

alter table public.releases
  add column if not exists page_slug text;

alter table public.releases
  drop constraint if exists releases_page_slug_shape_check;

alter table public.releases
  add constraint releases_page_slug_shape_check
  check (
    page_slug is null
    or (
      page_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*/[a-z0-9]+(-[a-z0-9]+)*$'
      and char_length(page_slug) between 3 and 100
    )
  );

create unique index if not exists releases_page_slug_key
  on public.releases(page_slug)
  where page_slug is not null;
