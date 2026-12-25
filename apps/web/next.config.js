/** @type {import('next').NextConfig} */

// The /_next/image optimizer fetches whatever host remotePatterns allows, so a
// '**' wildcard turns it into an open proxy anyone can drive to burn image-
// optimization quota. Both next/image call sites (workspace release cover art,
// settings workspace logo) load signed Supabase Storage URLs, so only that
// host/path is allowed. Derived from env at build time; a malformed URL fails
// the build loudly rather than shipping a broken allowlist.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseHostname = supabaseUrl ? new URL(supabaseUrl).hostname : null;

// PostHog reverse proxy (2026-09-04). Firefox's tracking protection was
// blocking us-assets.i.posthog.com outright — status code (null), the request
// never left the browser — so the SDK could not load and not one event was ever
// recorded. The same block killed Vercel's own SAME-ORIGIN
// /_vercel/insights/script.js, which is what proved it was the browser rather
// than anything we serve (this app sets no CSP at all).
//
// Serving PostHog from our own domain makes the traffic first-party, so URL
// pattern matching has nothing to catch. PostHog's figure is that blockers drop
// 10-25% of events, and for error tracking the missing quarter is invisible.
//
// The path is duplicated in lib/analytics/posthog-proxy.ts, which this file
// cannot import (CommonJS, build time). posthog-proxy.test.ts LOADS this file
// and asserts the resolved rewrites match — drifting apart means the SDK posts
// into a 404, which looks exactly like having nothing to report.
const POSTHOG_PROXY_PATH = '/urg-relay';
const posthogConfiguredHost = (process.env.NEXT_PUBLIC_POSTHOG_HOST || '').trim().replace(/\/+$/, '');
const posthogIngestHost =
  !posthogConfiguredHost || posthogConfiguredHost === 'https://app.posthog.com'
    ? 'https://us.i.posthog.com'
    : posthogConfiguredHost;
const posthogAssetsHost =
  posthogIngestHost === 'https://eu.i.posthog.com'
    ? 'https://eu-assets.i.posthog.com'
    : 'https://us-assets.i.posthog.com';

// One id per deployment (falls back to the commit, then the build time).
const BUILD_ID = (
  process.env.VERCEL_DEPLOYMENT_ID ||
  (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12) ||
  `local-${Date.now().toString(36)}`
).replace(/[^A-Za-z0-9_-]/g, '');

// The Oct 16, 2026 feature cuts (URG-319). See the `env` block below.
const CUT_FEATURE_FLAGS = require('./lib/cut-features.json');

// Short links that say where a visitor came from (#1185): go.urganize.co/x,
// /ig ... Each slug is rewritten to /api/go/<slug>. See lib/source-links.ts.
const SOURCE_LINK_SLUGS = Object.keys(require('./lib/source-links.json'));

// One hop from every old or shared address (#1380). Hosts and cookie name are
// repeated from lib/app-hosts.ts and lib/login-cookie.ts, which this CommonJS
// file cannot import; lib/host-redirects.test.ts holds the copies together.
//
// go.urganize.co (Vercel serves it with no domain-level redirect): a short
// link slug is answered by the rewrite below with ONE 307 to its tagged final
// page; the bare root goes to sign-in or the workspace by the sign-in hint
// cookie; every other path goes to the same path on urganize.co. Share links
// carry urganize.co itself since #1615; these rules only matter if the go.
// name is ever pointed at this project.
//
// The old app host, studio.urganize.co (the app from 18 Dec 2026, #1611, until
// it moved to urganize.co, #1615), keeps serving the app only for a browser
// that holds the sign-in hint cookie, so lib/legacy-host-handoff.ts can carry
// its localStorage session across. Everyone else, signed out, is sent to the
// same path and query on urganize.co before any page loads. The .app names
// are gone: urganize.app lapsed and will not be renewed. API paths are
// never redirected, so webhook and MCP callers on an old host keep working.
const APP_ORIGIN = 'https://urganize.co';
const LOGIN_HINT_COOKIE = 'urganize_in';
const LEGACY_APP_HOSTS = ['studio.urganize.co'];

// One address (#1615): urganize.co serves the app from this project and the
// marketing site from the other Vercel project. Anything this app has no page
// or file for falls through to the site (the fallback rewrite below), and the
// bare root shows the site to a visitor with no sign-in hint cookie. Set
// MARKETING_ORIGIN to the marketing project's own vercel.app address (never
// urganize.co itself, which would loop). Unset, nothing is rewritten and this
// app answers every address on its own, as it did on studio.urganize.co.
const MARKETING_ORIGIN = (process.env.MARKETING_ORIGIN || '').trim().replace(/\/+$/, '');

// Next's link preloads (#1777). On Vercel a request carrying the segment
// prefetch header has its path turned into `/pricing.segments/_tree.segment.rsc`
// before any rewrite runs. Passed on like that, headers and all, the marketing
// project adds the ending a second time and answers 404. So hand it the plain
// page path and let it add the ending once. (Vercel can also shorten the ending
// to a bare `.rsc` on the way, so both are taken off.) The headers must be there: a request
// for the built file itself, with none, already works through the catch-all.
const SITE_PREFETCH_REWRITE = {
  source: '/:page(.+?)(\\.segments/.+\\.segment)?\\.rsc',
  has: [
    { type: 'header', key: 'rsc', value: '1' },
    { type: 'header', key: 'next-router-prefetch', value: '1' },
    { type: 'header', key: 'next-router-segment-prefetch' },
  ],
  destination: `${MARKETING_ORIGIN}/:page`,
};

// A rollout's release page (#1626): urganize.co/<artist>/<release>. A fallback
// rewrite, so it is only tried when no page, route or file of this app answers,
// and before the site's catch-all. Any first part either app uses is left alone
// (lib/release-page-reserved.json, the same list lib/release-page.ts builds
// addresses around).
const RELEASE_PAGE_RESERVED = require('./lib/release-page-reserved.json');
const SLUG_PATTERN = '[a-z0-9]+(?:-[a-z0-9]+)*';
const RELEASE_PAGE_REWRITE = {
  source: `/:artist((?!(?:${RELEASE_PAGE_RESERVED.join('|')})(?![a-z0-9-]))${SLUG_PATTERN})/:release(${SLUG_PATTERN})`,
  destination: '/m/:artist/:release',
};

// Every page left /dashboard on 18 Dec 2026 (#1615). Old addresses in emails,
// push notifications, bookmarks and installed apps forward here. Temporary
// (307) until the names are confirmed; Next keeps the query string, so
// ?release= and ?scene= survive. Order matters: the named pages first, then
// what is left under /dashboard is an artist's page.
const RENAMED = {
  home: '/home', artists: '/artistes', releases: '/drops', pitching: '/push', distribute: '/distro', tasks: '/moves',
  directory: '/plug', team: '/team', audience: '/fans', credits: '/funds', chappi: '/chappi', urgans: '/chappi',
  notes: '/notes', settings: '/settings', account: '/account', activities: '/activities', cancel: '/cancel',
  'front-desk': '/front-desk', opportunities: '/opportunities', relationships: '/relationships', sessions: '/sessions',
  trash: '/trash',
};
// Oyin's booking page (#1691): urganize.co/call opens his 15 minute Google
// Calendar page. Temporary (307), so a new page can take over without phones
// remembering the old one.
const CALL_BOOKING_URL =
  'https://calendar.google.com/calendar/appointments/schedules/AcZssZ0aBEHVdtlzhBx_q65e-sWKprOA121C_0CBJ9Zhhp-J-fPTX7bz6zvqK7ob7k7DKbea4AmXD_OS';
const pathRedirects = [
  { source: '/call', destination: CALL_BOOKING_URL, permanent: false },
  { source: '/dashboard', destination: '/home', permanent: false },
  // Shows were deleted (Oct 17, 2026) and the standalone press kit is hidden:
  // the lists go Home, an artist's kit to that artist.
  { source: '/dashboard/shows', destination: '/home', permanent: false },
  { source: '/dashboard/shows/:path*', destination: '/home', permanent: false },
  { source: '/dashboard/press-kits', destination: '/home', permanent: false },
  // Names on the approved map (#1615) with no page of their own yet: the bare
  // address goes Home. /epk/<token> is the public press kit and is untouched.
  { source: '/epk', destination: '/home', permanent: false },
  { source: '/shows', destination: '/home', permanent: false },
  { source: '/dashboard/press-kits/:artistId', destination: '/artistes/:artistId', permanent: false },
  ...Object.entries(RENAMED).flatMap(([from, to]) => [
    { source: `/dashboard/${from}`, destination: to, permanent: false },
    { source: `/dashboard/${from}/:path+`, destination: `${to}/:path+`, permanent: false },
  ]),
  { source: '/dashboard/:path+', destination: '/artistes/:path+', permanent: false },
  { source: '/auth', destination: '/login', permanent: false },
  { source: '/auth/:path+', destination: '/login/:path+', permanent: false },
  { source: '/onboarding', destination: '/signup', permanent: false },
  { source: '/onboarding/:path+', destination: '/signup/:path+', permanent: false },
  // Older short links.
  { source: '/urgans', destination: '/chappi', permanent: false },
  { source: '/urgans/s/:id', destination: '/chappi?s=:id', permanent: false },
  { source: '/urgans/m/:id', destination: '/chappi?m=:id', permanent: false },
  { source: '/artists', destination: '/artistes', permanent: false },
  { source: '/artists/:path+', destination: '/artistes/:path+', permanent: false },
];
const GO_HOST = 'go.urganize.co';
const goSlugAlternation = SOURCE_LINK_SLUGS.join('|');

const hostRedirects = [
  {
    source: '/',
    has: [{ type: 'host', value: GO_HOST }, { type: 'cookie', key: LOGIN_HINT_COOKIE }],
    destination: `${APP_ORIGIN}/home`,
    permanent: false,
  },
  {
    source: '/',
    has: [{ type: 'host', value: GO_HOST }],
    destination: `${APP_ORIGIN}/login`,
    permanent: false,
  },
  {
    // Everything except a source-link slug, which the rewrite below answers.
    source: `/:path((?!(?:${goSlugAlternation})$).+)`,
    has: [{ type: 'host', value: GO_HOST }],
    destination: `${APP_ORIGIN}/:path`,
    permanent: true,
  },
  ...LEGACY_APP_HOSTS.map((host) => ({
    source: '/:path((?!api(?:/|$)|_next/).*)',
    has: [{ type: 'host', value: host }],
    missing: [{ type: 'cookie', key: LOGIN_HINT_COOKIE }],
    destination: `${APP_ORIGIN}/:path`,
    // Temporary on purpose: a cached 308 would stop a browser that later
    // gains a session here from ever reaching the handoff.
    permanent: false,
  })),
];

// Sentry (URG-372). The app version becomes the Sentry release, and the
// Vercel environment (production / preview) its environment. VERCEL_ENV is
// server-only, so it is stamped for the browser here. package.json mirrors
// the changelog's top entry (CLAUDE.md, Versioning).
const APP_VERSION = require('./package.json').version;
const SENTRY_ENVIRONMENT = process.env.VERCEL_ENV || 'development';

const nextConfig = {
  transpilePackages: ['@urganize/ui', '@urganize/stageshow'],
  // Required by the PostHog proxy below: their ingest API is sensitive to the
  // trailing slash, and Next would otherwise 308 it away before the rewrite
  // runs. App-wide cost, measured rather than assumed: a URL typed with a
  // trailing slash no longer 308s to the canonical form — but it still SERVES
  // (checked against `next start`: /settings/ returns 200, not 404). So the
  // only real effect is a duplicate URL shape with no redirect, which no link
  // in this app emits and nothing depends on.
  skipTrailingSlashRedirect: true,
  // Version skew (2026-08-16). A tab opened before a deploy holds that build's
  // chunk URLs; once the new deployment takes the production alias those 404,
  // and the next client-side navigation — browser Back included — leaves the
  // page painted but inert (see lib/chunk-recovery.ts). Stamping the build's
  // deployment id onto asset requests is what lets Vercel Skew Protection
  // route an old client back to the deployment that owns its chunks.
  //
  // REQUIRES Skew Protection to be switched on for the project in the Vercel
  // dashboard — this line alone does nothing. Undefined outside Vercel (local,
  // CI), where Next simply omits the stamp, so it is safe everywhere.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
  // Keep a warmed page for an hour, not Next's 5 minutes (2026-10-14).
  // AppShell warms every nav destination once per load; after 5 minutes the
  // warmed copy expired, so a later tap on Home went back to the network, and
  // on 3g (PostHog: ~300ms round trips) that was the 1.5-7s "stuck" tap.
  // Safe: every page payload is a static client shell with no server data, and
  // deploymentId above routes an old tab's requests to its own build.
  experimental: {
    staleTimes: { static: 3600 },
  },
  // Stamped at BUILD time and read at request time by /api/version, so the
  // deployed app can say when it was built. Evaluated once per build, which
  // is the point: a request-time `new Date()` would just report now.
  env: {
    // Feature cuts (Oct 16, 2026 brief, URG-319). These features are switched
    // off HERE rather than in Vercel so the cut is one reviewed list in git and
    // cannot be undone by an env edit. Next gives `env` precedence over the
    // process environment, so every literal process.env read of these flags,
    // client and server, sees 'false'. Data is kept; each gate's own flag-off
    // path (404s, bounces, hidden rows) does the hiding. To bring one back,
    // delete its line here (and check lib/cut-features.test.ts).
    ...CUT_FEATURE_FLAGS,
    BUILD_TIME: new Date().toISOString(),
    // The service worker's cache version (2026-10-15, URG-314): one value per
    // deployment, so each deploy registers a new worker that purges the last
    // build's caches. See public/sw-offline.js and lib/offline/register.ts.
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
    NEXT_PUBLIC_APP_VERSION: APP_VERSION,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: SENTRY_ENVIRONMENT,
  },
  // Every response names the build that produced it, so the service worker
  // only ever serves a cached page from its own build (public/sw-offline.js).
  async headers() {
    return [
      { source: '/:path*', headers: [{ key: 'x-urg-build', value: BUILD_ID }] },
      // DM Sans for our emails (#1491). Fonts load across sites only with this.
      { source: '/email/fonts/:path*', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },
    ];
  },
  // Shows were deleted (Oct 17, 2026; the rows stay in the database). An old
  // link to the Shows page or a show lands on the Catalogue, as it did while
  // the feature was only hidden.
  async redirects() {
    return [
      ...hostRedirects,
      ...pathRedirects,
    ];
  },
  // The recap card renderer reads static font binaries off disk at request
  // time (satori cannot use next/font). Output tracing only follows imports, so
  // a bare fs.readFile would leave the .ttf files out of the deployed lambda
  // and every generate would fail with ENOENT. Declare them explicitly.
  outputFileTracingIncludes: {
    '/api/releases/[releaseId]/recap': ['./assets/fonts/*.ttf'],
    // The share posters (2026-09-23) load the same four cuts through the same
    // loader, and the same rule applies: a route missing from this map ships
    // without its fonts and fails every image with ENOENT.
    '/api/releases/[releaseId]/share-card': ['./assets/fonts/*.ttf'],
    // The person share card (URG-305), same loader, same rule.
    '/p/[slug]/card': ['./assets/fonts/*.ttf'],
    // The pictures shared song links show (#1845): same fonts, and the logo.
    '/m/[artist]/[release]/card': ['./assets/fonts/*.ttf', './public/images/urganize-logo.png'],
    '/buy/[token]/card': ['./assets/fonts/*.ttf', './public/images/urganize-logo.png'],
  },
  // /.well-known/* CANNOT be an app/ directory: Next's router ignores
  // dot-prefixed path segments, so app/.well-known/oauth-.../route.ts never
  // resolves. There is no middleware.ts in this app either (and adding one has
  // app-wide implications), so a rewrite is the mechanism.
  //
  // Both the bare and the path-suffixed forms are mapped for the
  // protected-resource document, because RFC 9728 has a client try
  // /.well-known/oauth-protected-resource/api/mcp FIRST for a resource that
  // lives at a path, and only then fall back to the root document. Serving one
  // and not the other works with some clients and silently fails with others.
  async rewrites() {
    const afterFiles = [
      // Order matters: /static must be matched before the catch-all, or the
      // recorder bundle is proxied to the ingest host and 404s. Pinned by test.
      {
        source: `${POSTHOG_PROXY_PATH}/static/:path*`,
        destination: `${posthogAssetsHost}/static/:path*`,
      },
      {
        source: `${POSTHOG_PROXY_PATH}/:path*`,
        destination: `${posthogIngestHost}/:path*`,
      },
      {
        source: '/.well-known/oauth-protected-resource',
        destination: '/api/well-known/oauth-protected-resource',
      },
      {
        source: '/.well-known/oauth-protected-resource/:path*',
        destination: '/api/well-known/oauth-protected-resource',
      },
      {
        source: '/.well-known/oauth-authorization-server',
        destination: '/api/well-known/oauth-authorization-server',
      },
      {
        source: '/.well-known/oauth-authorization-server/:path*',
        destination: '/api/well-known/oauth-authorization-server',
      },
      ...SOURCE_LINK_SLUGS.map((slug) => ({ source: `/${slug}`, destination: `/api/go/${slug}` })),
    ];
    if (!MARKETING_ORIGIN) return { beforeFiles: [], afterFiles, fallback: [RELEASE_PAGE_REWRITE] };
    return {
      beforeFiles: [
        // The bare root is the marketing home for a visitor (no sign-in hint
        // cookie) and for a signed-in person who asked to see it (?stay).
        // Everyone else reaches app/page.tsx, which sends them to /home.
        { source: '/', missing: [{ type: 'cookie', key: LOGIN_HINT_COOKIE }], destination: `${MARKETING_ORIGIN}/` },
        { source: '/', has: [{ type: 'query', key: 'stay' }], destination: `${MARKETING_ORIGIN}/` },
        // Both apps have /api/version. This app keeps the name; the site's
        // answers here.
        { source: '/api/site-version', destination: `${MARKETING_ORIGIN}/api/version` },
      ],
      afterFiles,
      // Whatever this app has no page, route or file for is the site's.
      fallback: [RELEASE_PAGE_REWRITE, SITE_PREFETCH_REWRITE, { source: '/:path*', destination: `${MARKETING_ORIGIN}/:path*` }],
    };
  },
  images: {
    remotePatterns: supabaseHostname
      ? [
          {
            protocol: 'https',
            hostname: supabaseHostname,
            pathname: '/storage/v1/object/**',
          },
        ]
      : [],
  },
};

// Sentry's build wrapper (URG-372). Source maps upload only when
// SENTRY_AUTH_TOKEN is set (it is, in Vercel Production); without it uploading
// stays off so the build never depends on the token or on Sentry being
// reachable.
const { withSentryConfig } = require('@sentry/nextjs/config');

module.exports = withSentryConfig(nextConfig, {
  org: 'theurganization',
  project: 'urganize-web',
  sentryUrl: 'https://de.sentry.io/',
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  release: { create: Boolean(process.env.SENTRY_AUTH_TOKEN), name: `urganize-web@${APP_VERSION}` },
  // The route manifest names browser transactions by route pattern. Leaving it
  // on inlines every route pattern into the shared client bundle; browser
  // traces are a 10% sample, so raw paths as names are fine.
  routeManifestInjection: false,
  // Strip the SDK's debug logging and the replay code paths from the client
  // bundle. Tracing stays in: /api/urgans and a sample of page loads are traced
  // (lib/monitoring/sentry-options.ts). The browser SDK is a lazy chunk, so
  // this does not touch the shared first-load bundle.
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: false,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
  },
});
