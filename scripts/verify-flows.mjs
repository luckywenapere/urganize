// The flows `pnpm verify <flow>` knows (#1594). One entry per screen worth
// checking. Keep each one small: a page, who is signed in, and at most a few
// steps. Ids come from supabase/local/seed.sql, which fixes them.
//
//   account  a seeded account (see SEED_ACCOUNTS) or null for signed out
//   path     where to go, or (ctx) => path when it needs a lookup:
//            ctx.sql(query) runs SQL in the LOCAL database and returns the
//            first column of the first row
//   ready    optional text or selector that must show before the screenshot
//   steps    optional async (page) => {} run after the page is ready

export const SEED = {
  password: 'Local-rz4BgKBeRTFyxF',
  workspaceId: '00000000-0000-4000-a000-000000000010',
  artistId: '00000000-0000-4000-a000-000000000020',
  releaseId: '00000000-0000-4000-a000-000000000030',
  /** Made by the song-project flow, not by the seed. */
  songProjectId: '00000000-0000-4000-a000-000000000040',
};

export const SEED_ACCOUNTS = {
  owner: 'owner@test.localhost',
  lapsed: 'lapsed@test.localhost',
};

export const FLOWS = {
  'sign-in': {
    description: 'The sign-in page, signed out',
    account: null,
    path: '/login',
    ready: 'input[type="email"]',
  },
  'sign-up': {
    description: 'The first sign-up screen, signed out',
    account: null,
    path: '/signup',
    ready: 'text=A manager',
  },
  'plan-page': {
    description: 'The plan page a team sees once its trial has ended',
    account: 'lapsed',
    path: '/locked',
    ready: 'text=Solo Plus',
  },
  'plan-page-signed-out': {
    description: 'The plan page for a visitor who is signed out',
    account: null,
    path: '/locked',
    ready: 'text=Sign in to continue.',
  },
  home: {
    description: 'Home for the seeded team owner',
    account: 'owner',
    path: '/home',
  },
  rollout: {
    description: 'The rollout "First Light" and its plan',
    account: 'owner',
    path: `/home?release=${SEED.releaseId}`,
    ready: 'text=First Light',
  },
  'activity-page': {
    description: 'The first activity of "First Light" on its own page',
    account: 'owner',
    path: async ({ sql }) => {
      const id = await sql(
        `select id from public.tasks where release_id = '${SEED.releaseId}' order by position limit 1`
      );
      return `/activities/${id}`;
    },
  },
  artist: {
    description: 'The artist page for "Test Artist"',
    account: 'owner',
    path: `/artistes/${SEED.artistId}`,
    ready: 'text=Test Artist',
  },
  'song-project': {
    description: 'A song being made: its steps, tracklist and video row',
    account: 'owner',
    path: async ({ sql }) => {
      await sql(
        `insert into public.projects (id, workspace_id, artist_id, title, kind, status, type, stage, created_by)
         select '${SEED.songProjectId}', '${SEED.workspaceId}', '${SEED.artistId}', 'Verify Song', 'single', 'making', 'song', 'recording', id
         from auth.users where email = '${SEED_ACCOUNTS.owner}'
         on conflict (id) do nothing`
      );
      await sql(
        `insert into public.record_songs (workspace_id, record_id, title)
         select '${SEED.workspaceId}', '${SEED.songProjectId}', 'Verify Song'
         where not exists (select 1 from public.record_songs where record_id = '${SEED.songProjectId}')`
      );
      return `/artistes/${SEED.artistId}/projects/${SEED.songProjectId}`;
    },
    ready: 'button:has-text("Add a video")',
  },
  'crew-curator': {
    description: 'One playlist curator in Crew, whose playlists open in a new tab',
    account: 'owner',
    path: async ({ sql }) => {
      await sql(
        `insert into public.curator_profiles (user_id, display_name)
         select id, 'Verify Curator' from auth.users where email = '${SEED_ACCOUNTS.lapsed}'
         on conflict (user_id) do nothing`
      );
      await sql(
        `insert into public.curator_playlists (curator_user_id, name, platform, genres, follower_count, url)
         select id, v.name, v.platform, v.genres, v.followers, v.url
         from auth.users, (values
           ('Verify Playlist', 'spotify', array['afrobeats', 'amapiano'], 12400, 'https://open.spotify.com/playlist/verify'),
           ('Verify Mix', 'other', array['alternative'], null, 'https://example.com/mix')
         ) as v(name, platform, genres, followers, url)
         where email = '${SEED_ACCOUNTS.lapsed}'
           and not exists (select 1 from public.curator_playlists where name = v.name)`
      );
      return '/crew';
    },
    ready: 'text=Verify Curator',
    steps: async (page) => {
      await page.locator('text=Verify Curator').locator('visible=true').first().click();
      await page.locator('a[href="https://open.spotify.com/playlist/verify"]').waitFor({ state: 'visible' });
    },
  },
  // The phone in three tabs (#1621). ?tabs=three turns it on for the local
  // owner and stays on (?tabs=two turns it off), so run these after `home`.
  'three-tabs': {
    description: 'Three phone tabs: the Home tab',
    account: 'owner',
    path: '/home?tabs=three',
    ready: '[data-home-tab]',
  },
  'three-tabs-team': {
    description: 'Three phone tabs: the Team tab',
    account: 'owner',
    path: '/team?tabs=three',
    ready: '[data-swipe-tab="team"][aria-current="page"]',
  },
  'three-tabs-chat': {
    description: 'Three phone tabs: tapping the box opens the assistant',
    account: 'owner',
    path: '/home?tabs=three',
    ready: '[data-home-tab]',
    steps: async (page) => {
      await page.locator('.swipe-dock input[aria-label="Message Chappi"]').click();
      await page.getByRole('button', { name: 'Close the assistant' }).filter({ visible: true }).waitFor();
      await page.waitForTimeout(600);
    },
  },
};
