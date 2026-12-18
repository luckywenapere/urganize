// Runs before every test file. On a build machine it removes the project's
// production settings from the environment, so the suite starts from the same
// state a laptop has. The rule and its reasons are in lib/test-env-scrub.ts.
import { scrubTestEnv } from './lib/test-env-scrub';

scrubTestEnv(process.env);
