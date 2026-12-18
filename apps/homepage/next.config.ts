import type { NextConfig } from "next";
import { WAITLIST_URL } from "./lib/app-urls";

const nextConfig: NextConfig = {
  // One address (#1615): the app's Vercel project answers urganize.co and
  // passes this site's pages through. Both apps would serve /_next, so this
  // site's built files and image optimiser live under /site-assets instead.
  // Next serves /site-assets/_next/* itself; no rewrite is needed here.
  assetPrefix: "/site-assets",
  images: { path: "/site-assets/_next/image" },
  async headers() {
    return [
      {
        // The Android app is served as a plain static file (see /download).
        // Without an explicit type, Next serves it as application/octet-stream,
        // which some Android browsers won't hand to the package installer —
        // the download appears to work and then nothing opens it.
        source: "/downloads/urganize.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="urganize.apk"' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // /login, /signup, /pitch/<slug>, /curator and /feedback are the app's own
      // pages now that both share urganize.co (#1615): the app's project answers
      // the domain first, so this site no longer redirects them.
      // Old short login link. Needs urganize.co added as a domain on this
      // Vercel project to take effect.
      {
        source: "/:path*",
        has: [{ type: "host", value: "urganize.co" }],
        destination: "https://urganize.co/login",
        permanent: false,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "community.urganize.co" }],
        destination: "https://urganize.co/community",
        permanent: false,
      },
      // The /for-labels persona page was removed on 2026-09-11 (founder call:
      // the product is for artists and managers). It sat in the sitemap at 0.8
      // for weeks, so inbound links exist; /pricing is where the Label plan it
      // sold still lives. Temporary on purpose: a 308 is cached by the reader's
      // browser forever, and a copy decision is the kind that can be reversed.
      {
        source: "/for-labels",
        // The record labels page exists again (/for-executives), so a label
        // following an old link lands on the page written for them (#1220).
        destination: "/for-executives",
        permanent: false,
      },
      // Short link printed on the end card of the team walkthrough video (#908),
      // so it must keep working for as long as the video circulates. The app
      // has /pitch/<slug> but no bare /pitch, so this one still reaches the site.
      {
        source: "/pitch",
        destination: WAITLIST_URL,
        permanent: false,
      },
    ];
  },
  // Stamped at BUILD time and read at request time by /api/version, so the
  // deployed site can say when it was built. Evaluated once per build, which
  // is the point: a request-time `new Date()` would just report now.
  env: {
    BUILD_TIME: new Date().toISOString(),
  },
  serverExternalPackages: ["@libsql/client", "libsql"],
  // @urganize/ui ships TypeScript source (its exports map points at
  // src/index.ts), so it must be transpiled here exactly as apps/web does.
  // The homepage imports only the Chappi mascot from it.
  transpilePackages: ["@urganize/ui", "@urganize/stageshow"],
  turbopack: {
    // Empty config to silence the warning
  },
};

export default nextConfig;
