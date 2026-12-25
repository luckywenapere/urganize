'use client';

import { useEffect } from 'react';
import { reportErrorToMonitoring } from '@/lib/monitoring/report';

// The product's one support channel: a WhatsApp deep link to the founder.
// Inlined rather than imported (lib/support-contact.ts was removed along with
// the recurring "Chat with the founder" UI feature) — this page's own rule 2
// below is "only a plain string constant is imported", and this crash-fallback
// escape hatch is deliberately kept: it's the last-resort contact when the
// whole app has failed to start, not the removed feature.
const SUPPORT_WHATSAPP_URL = 'https://wa.me/2347067367057';

// The logo's font, from our own public folder. If it does not load, the system
// fonts named after it below still draw the page.
const FONT_FACES =
  '@font-face{font-family:DM Sans;font-weight:400;src:url(/email/fonts/dm-sans-regular.woff2)}@font-face{font-family:DM Sans;font-weight:700;src:url(/email/fonts/dm-sans-bold.woff2)}';

// The last line of defence: a crash in the root layout itself, which app/error.tsx
// cannot catch because it renders inside that layout. Next replaces the entire
// document with this, so it has to supply its own <html> and <body>.
//
// Two rules govern everything here, and both are the reason it looks cruder than
// the rest of the app:
//
// 1. STYLING CANNOT BE ASSUMED. The root layout is what links the compiled CSS
//    and declares the next/font variables, and the root layout is precisely what
//    failed. A dev-server check on 2026-08-13 showed Next still injecting the
//    stylesheet links here, so Tailwind classes may well work — but "may well"
//    is not a property to hang the last error screen in the app on, and the font
//    variables are genuinely absent. So every colour is an inline literal (the
//    Brand Bible ink/spring values, hardcoded the way .epk-island hardcodes its
//    dark-locked palette) and the type is DM Sans from our own files with a system stack behind it. Correct by
//    construction, in dev and prod and across Next upgrades.
//
// 2. NO MOVING PARTS. No auth store, no analytics, no storage reads. The
//    analytics client dynamically imports PostHog and touches localStorage,
//    either of which could be the thing that brought us here; a boundary that
//    can throw is not a boundary. That is why this page sends nothing to
//    PostHog. The one exception (URG-372) is lib/monitoring/report.ts, which
//    imports nothing, touches no storage and swallows its own failures: it
//    hands the crash to Sentry (queued until the SDK chunk loads). A digest
//    means the server already reported it, so those are skipped.
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (!error.digest) reportErrorToMonitoring(error, { boundary: 'global' });
  }, [error]);

  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: FONT_FACES }} />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          backgroundColor: '#0d120e',
          color: '#f5f0e6',
          fontFamily:
            "'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <div style={{ width: '100%', maxWidth: '420px' }}>
          <p
            style={{
              margin: 0,
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#7fd99a',
            }}
          >
            Urganize
          </p>
          <h1
            style={{
              margin: '6px 0 0',
              fontSize: '22px',
              lineHeight: 1.25,
              fontWeight: 600,
            }}
          >
            The app failed to start
          </h1>
          <p
            style={{
              margin: '12px 0 0',
              fontSize: '14px',
              lineHeight: 1.6,
              color: 'rgba(245, 240, 230, 0.64)',
            }}
          >
            Something went wrong before we could load Urganize. Reloading
            usually clears it. Nothing you have saved is affected.
          </p>

          <div
            style={{
              marginTop: '24px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            {/* A full document reload, not reset(): re-rendering a tree whose
                root layout just threw tends to land in the same place. */}
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: '44px',
                padding: '0 20px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: '#7fd99a',
                color: '#0d120e',
                fontSize: '14px',
                fontWeight: 600,
                fontFamily: 'inherit',
              }}
            >
              Reload the app
            </button>
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0 20px',
                border: '1px solid rgba(245, 240, 230, 0.12)',
                color: 'rgba(245, 240, 230, 0.64)',
                fontSize: '14px',
                textDecoration: 'none',
              }}
            >
              Message the founder
            </a>
          </div>

          {error.digest ? (
            <p
              style={{
                margin: '24px 0 0',
                paddingTop: '16px',
                borderTop: '1px solid rgba(245, 240, 230, 0.12)',
                fontSize: '12px',
                lineHeight: 1.6,
                color: 'rgba(245, 240, 230, 0.4)',
              }}
            >
              Reference{' '}
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {error.digest}
              </span>
            </p>
          ) : null}
        </div>
      </body>
    </html>
  );
}
