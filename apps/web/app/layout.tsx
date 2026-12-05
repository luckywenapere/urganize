import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { DM_Sans, DM_Mono } from 'next/font/google';
import { AppShell } from '@/components/app/AppShell';
import { CursorRefresher } from '@/components/app/CursorRefresher';
import { EntrySplash } from '@/components/app/EntrySplash';
import { HydrationBeacon } from '@/components/app/HydrationBeacon';
import { LegacyHostHandoff } from '@/components/app/LegacyHostHandoff';
import { APP_ORIGIN } from '@/lib/app-hosts';
import { LEGACY_HOST_EARLY_SCRIPT } from '@/lib/legacy-host-handoff';
import { APPEARANCE_BOOT_SCRIPT } from '@/lib/appearance';
import { COLD_LOAD_BOOT_SCRIPT } from '@/lib/cold-load';
import { NavPendingBar } from '@/components/app/NavPendingBar';
import { PostHogProvider } from '@/components/providers/PostHogProvider';
import { BRAND_LINE, META_DESCRIPTION, SHARE_DESCRIPTION, SHARE_HEADLINE, SHARE_TITLE } from '@/lib/positioning';
import './globals.css';

// Self-hosted via next/font (preloaded, no third-party request chain). The app
// uses the Urganize logo's family since 2026-11-15 (founder approved, #1307):
// DM Sans is the body/UI face (--font-sans) and, in bold with slightly tight
// tracking, the display face for headlines and big numbers (--font-display);
// DM Mono carries the "catalog" metadata voice: dates, statuses, counts, IDs
// (--font-mono). Instrument Sans, Young Serif and Space Mono are retired;
// globals.css binds all three variables below.
//
// DM Sans is a variable font, so one file covers 400 to 700.
const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
});
const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  // Not preloaded (2026-10-11): the mono face only dresses dates, counts and
  // statuses inside the workspace. /auth never uses it, but a preload hint
  // made every first visit fetch both weights before sign-in. It still loads
  // on demand (display: swap) wherever --font-mono is used.
  preload: false,
  variable: '--font-dm-mono',
});

const appName = 'Urganize';
// The founder's long description, verbatim (artist-managers-first since
// 2026-10-18; first written 2026-09-24).
// Imported rather than typed out so the app, the marketing site and the share
// card cannot describe a different product; see lib/positioning.
const appDescription = META_DESCRIPTION;

// The share card (#939). Versioned like the marketing site's (URG-156): chat
// apps cache the bytes per URL, and the unversioned PNG kept WhatsApp showing
// a months-old card. Bump with SHARE_IMAGE_VERSION in apps/homepage/lib/seo.ts
// whenever scripts/generate-og-image.mjs is re-run.
const SHARE_IMAGE_VERSION = '2026-11-26-operating-system';
const shareImage = {
  url: `/opengraph-image.jpg?v=${SHARE_IMAGE_VERSION}`,
  width: 1200,
  height: 630,
  // Describes the picture (2026-11-15, #1299); same alt as
  // apps/homepage/lib/seo.ts.
  alt: `Urganize. ${SHARE_HEADLINE} Plan steps for releases, shows, pitching and press curve around a pill that reads one plan, one owner per task.`,
};

function getMetadataBase() {
  // Production fallback is the CANONICAL domain, never the *.vercel.app
  // deployment host: Vercel Deployment Protection walls that host behind an
  // SSO login, so absolute og:image / twitter:image URLs minted from it are
  // unfetchable by social crawlers — the share card silently stays stale
  // (found 2026-07-23; same root cause as the invite-link fix in
  // lib/tasks-server.ts resolveAppBaseUrl). NEXT_PUBLIC_APP_URL still wins.
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_ENV === 'production' ? APP_ORIGIN : '') ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();

  if (!configuredUrl) {
    return new URL('http://localhost:3000');
  }

  const normalizedUrl = configuredUrl.startsWith('http') ? configuredUrl : `https://${configuredUrl}`;

  try {
    return new URL(normalizedUrl);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    // "Urganize: Every release, on plan" since 2026-10-18 (founder approved):
    // a bare "Urganize" told a search result or a browser tab nothing.
    default: BRAND_LINE,
    template: `%s | ${appName}`,
  },
  description: appDescription,
  applicationName: appName,
  openGraph: {
    type: 'website',
    siteName: appName,
    // Link previews say the share card's line (#939); the tab and search
    // keep BRAND_LINE and the long description above.
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    images: [shareImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    images: [shareImage.url],
  },
};

// `viewportFit: 'cover'` lets content extend under the notch/home-indicator
// area on iOS so the existing `env(safe-area-inset-*)` CSS in globals.css has
// something to actually inset against — without it, iOS letterboxes the page
// instead of extending it. themeColor matches the dark theme's ground (#0c0c0d
// since 2026-10-18, it was the old ink #0d120e) so
// the native status bar (and the mobile Chrome/Safari UI chrome) doesn't
// flash white before the app's own dark background paints. No effect on the
// existing web deploy beyond that same status-bar-color meta tag.
// `interactiveWidget: 'resizes-content'` makes the layout viewport shrink
// when the on-screen keyboard opens (Android Chrome's default overlays it
// instead), so bottom-pinned inputs — Chappi's chat box — stay visible above
// the keyboard while typing. iOS ignores the property and already resizes.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#0c0c0d',
};

// Textile character layer (NEXT_PUBLIC_FEATURE_TEXTILE). Read at module scope
// because this is a server component and the value is inlined at build time —
// the same reason a flag flip needs a deploy that actually rebuilds apps/web.
//
// It is applied as a class rather than a data attribute so it survives the
// pre-hydration theme script below, which calls
// `classList.remove('dark', 'light')` — it names those two classes explicitly
// and touches nothing else. Verified before relying on it.
const TEXTILE_ENABLED = process.env.NEXT_PUBLIC_FEATURE_TEXTILE === 'true';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme="dark"
      className={`dark ${TEXTILE_ENABLED ? 'urg-textile ' : ''}${dmSans.variable} ${dmMono.variable}`}
    >
      <head>
        {/* First, so a sign-in link that lands on the old host moves to the
            new one before supabase-js can read it (lib/legacy-host-handoff.ts). */}
        <script dangerouslySetInnerHTML={{ __html: LEGACY_HOST_EARLY_SCRIPT }} />
        {/* Second: the first load must never be a blank or endless screen (#1380,
            lib/cold-load.ts). An engine too old for Next gets a notice, a page
            that names chunks a newer deploy removed reloads once (bounded), a
            front door that has not hydrated in 10 seconds gets a Retry bar,
            and a visitor with no sign of a session leaves /dashboard before the
            workspace bundle downloads. HydrationBeacon is its other half. */}
        <script dangerouslySetInnerHTML={{ __html: COLD_LOAD_BOOT_SCRIPT }} />
        {/* The theme and the wallpaper before the first paint (#1320): one
            choice (Light, Dark, Auto, System) gives both, by the rule in
            lib/appearance.ts, which the test runs this script against. */}
        <script dangerouslySetInnerHTML={{ __html: `(function () {${APPEARANCE_BOOT_SCRIPT}})();` }} />
        {/*
          Pre-hydration session probe for /auth, the same shape as the theme
          script above and for the same reason: a decision that has to be made
          before the first paint cannot wait for React.

          /auth server-renders the real login form so it survives a failed or
          slow hydration (bug report, 2026-08-12). The server cannot know
          whether the visitor is already signed in, and the React gate in
          AuthPageClient can only correct that after hydration — which is fine
          in practice but not a guarantee, because React may yield while
          hydrating and let the browser paint the form first. This runs before
          the body exists, so the CSS in globals.css keyed on the attribute is
          applied to the very first frame.

          It is a HINT, not authority: the flag is whatever the auth store last
          persisted, so it can be stale (a session that expired while the app
          was closed). AuthPageClient removes the attribute the moment Supabase
          confirms there is no session, which is what reveals the form again.
          Failing to set it at all — storage blocked, unexpected shape — simply
          falls back to the React gate.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  // #1550: a rollout's first frame. The server cannot see
                  // ?release= on this static page, so it sends the rollout
                  // skeleton hidden and this mark shows it before paint.
                  if (/^\\/dashboard\\/?$/.test(window.location.pathname) && /[?&]release=[^&]/.test(window.location.search)) {
                    document.documentElement.setAttribute('data-dash-release', '1');
                  }
                  if (!/^\\/auth\\/?$/.test(window.location.pathname)) return;
                  var raw = localStorage.getItem('urganize-auth');
                  if (!raw) return;
                  var parsed = JSON.parse(raw);
                  if (parsed && parsed.state && parsed.state.isAuthenticated === true) {
                    document.documentElement.setAttribute('data-auth-session', '1');
                  }
                } catch (_) {}
              })();
            `,
          }}
        />
        {/*
          Phone app boot frame (2026-10-18, "double load screen"). Inside the
          Expo shell the native launch screen is up until this page has
          loaded, and then the page's own LoadingScreen shows. For that handoff
          to be invisible the first frame has to be the launch screen exactly,
          which needs two things only the shell knows, so they are set here,
          before the body paints, as CSS variables the boot frame reads
          (globals.css, .urg-boot-frame):
            --boot-ground  the launch screen's colour. Shells from v1.157.7 say
                           it (splashBackground); older ones use the old ink.
            --boot-shift   the splash centres the mark on the whole screen but
                           the webview sits inside the safe area, so the mark
                           moves up by (top inset - bottom inset) / 2. Newer
                           shells pass the insets; for older ones on an iPhone
                           they are estimated from the screen and the webview
                           heights (the home indicator is 34pt, 20pt on an iPad,
                           none on a phone with a home button).
          The shell's description is injected before content loads on iOS; on
          Android it can land later, so the user agent token is the fallback
          for "is this the app". Cosmetic only: any failure leaves the frame
          as it is in a browser.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var n = window.__URGANIZE_NATIVE__;
                  var ua = navigator.userAgent || '';
                  var hasInfo = !!n && (n.platform === 'ios' || n.platform === 'android');
                  if (!hasInfo && ua.indexOf('UrganizeApp/') === -1) return;
                  var root = document.documentElement;
                  root.setAttribute('data-native-shell', '1');
                  // Older app builds do not say their launch colour; follow
                  // the phone's light or dark setting then (#932).
                  var phoneLight = false;
                  try { phoneLight = window.matchMedia('(prefers-color-scheme: light)').matches; } catch (e) {}
                  var ground = hasInfo && typeof n.splashBackground === 'string' && /^#[0-9a-f]{6}$/i.test(n.splashBackground)
                    ? n.splashBackground
                    : phoneLight ? '#f5f0e6' : '#0d120e';
                  root.style.setProperty('--boot-ground', ground);
                  // A light launch ground (phone set to light) needs the dark mark.
                  var lum = parseInt(ground.slice(1, 3), 16) * 0.299 + parseInt(ground.slice(3, 5), 16) * 0.587 + parseInt(ground.slice(5, 7), 16) * 0.114;
                  if (lum > 140) root.setAttribute('data-boot-light', '1');
                  var top = null;
                  var bottom = null;
                  var ins = hasInfo ? n.safeAreaInsets : null;
                  if (ins && typeof ins.top === 'number' && typeof ins.bottom === 'number') {
                    top = ins.top;
                    bottom = ins.bottom;
                  } else {
                    var ios = hasInfo ? n.platform === 'ios' : /iPhone|iPad|iPod/.test(ua);
                    var total = window.screen.height - window.innerHeight;
                    if (ios && total > 0) {
                      bottom = total >= 40 ? (Math.min(window.screen.width, window.screen.height) >= 744 ? 20 : 34) : 0;
                      top = total - bottom;
                    }
                  }
                  if (top !== null && bottom !== null) {
                    var shift = (top - bottom) / 2;
                    if (isFinite(shift) && shift > 0 && shift < 60) root.style.setProperty('--boot-shift', shift + 'px');
                  }
                } catch (_) {}
              })();
            `,
          }}
        />
        {/*
          The entry splash (#1365, #1375; components/app/EntrySplash.tsx). It
          is hidden unless this sets data-entry-splash="play", so a failure here
          only means no splash. Plays on a full load of an app page, once per
          tab session: in the phone app that is every cold open. Never on a
          public link someone was sent (a press kit, credits, a DJ pack), on a
          machine step (the sign-in callback, payment return), or for anyone who
          turned motion off.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var p = window.location.pathname;
                  if (/^\\/(api|auth\\/callback|auth\\/handoff|oauth|share-target|payment|checkout|add-card|unsubscribe|capture|credits|epk|k|p|pack|pitch|r|claim|brief)(\\/|$)/.test(p)) return;
                  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                  if (sessionStorage.getItem('urganize.entry-splash-seen')) return;
                  sessionStorage.setItem('urganize.entry-splash-seen', '1');
                  var root = document.documentElement;
                  root.setAttribute('data-entry-splash', 'play');
                  // The safety net (#1369). The layer only goes away when its
                  // CSS fade finishes, and a fade can stall (a throttled or
                  // backgrounded tab, a phone browser quirk), which once left
                  // it on top and swallowed taps on the sign-in card. So it is
                  // switched off here too, once it should be over, whether or
                  // not the fade ran. Plain script: no wait on the bundle.
                  setTimeout(function () { root.removeAttribute('data-entry-splash'); }, 2400);
                } catch (_) {}
              })();
            `,
          }}
        />
      </head>
      <body className="app-body bg-bg-base text-content-primary antialiased">
        <HydrationBeacon />
        <EntrySplash />
        <LegacyHostHandoff />
        <CursorRefresher />
        <NavPendingBar />
        <PostHogProvider>
          <AppShell>{children}</AppShell>
        </PostHogProvider>
      </body>
    </html>
  );
}
