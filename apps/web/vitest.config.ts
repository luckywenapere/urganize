import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Deliberately narrow: pure-logic unit tests under lib/. Billing math, plan
// resolution, the paywall allowlist, and the subscription snapshot are the
// highest-consequence code paths in the app and the only ones with regression
// tests for now — components stay on manual testing per CLAUDE.md's v1
// testing posture.
//
// Widened to app/ on 2026-08-14 for ONE route: /api/urgans's confirmed-action
// branch is the only path in the app that executes a confirmation-gated tool,
// and "it must refuse to run anything else" is a security property worth
// pinning rather than re-checking by hand. Route tests still need every
// external seam mocked, so this is not an invitation to test routes broadly.
export default defineConfig({
  // Mirrors the `@/*` path alias in tsconfig.json so a lib module under test
  // can import across directories the same way the app does.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // On Vercel the build's environment carries the production settings, and
    // the tests are written for a machine that has none (#1602).
    setupFiles: ['./vitest.setup.ts'],
    include: ['lib/**/*.test.ts', 'app/**/*.test.ts'],
    // Guard tests that read many source files take more than vitest's 5s
    // default when the pre-push check runs tests, lint and types at once on
    // a laptop, so pushes failed on time, not on a broken assertion. 30s
    // still catches a test that hangs.
    testTimeout: 30_000,
  },
});
