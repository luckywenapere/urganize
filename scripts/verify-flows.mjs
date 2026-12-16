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
};

export const SEED_ACCOUNTS = {
  owner: 'owner@test.localhost',
};

export const FLOWS = {
  'sign-in': {
    description: 'The sign-in page, signed out',
    account: null,
    path: '/auth',
    ready: 'input[type="email"]',
  },
  home: {
    description: 'Home for the seeded team owner',
    account: 'owner',
    path: '/dashboard',
  },
  rollout: {
    description: 'The rollout "First Light" and its plan',
    account: 'owner',
    path: `/dashboard?release=${SEED.releaseId}`,
    ready: 'text=First Light',
  },
  'activity-page': {
    description: 'The first activity of "First Light" on its own page',
    account: 'owner',
    path: async ({ sql }) => {
      const id = await sql(
        `select id from public.tasks where release_id = '${SEED.releaseId}' order by position limit 1`
      );
      return `/dashboard/activities/${id}`;
    },
  },
  artist: {
    description: 'The artist page for "Test Artist"',
    account: 'owner',
    path: `/dashboard/${SEED.artistId}`,
    ready: 'text=Test Artist',
  },
};
