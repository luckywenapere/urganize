// One fingerprint of supabase/migrations (#1589). apps/web/types/database.ts
// records the fingerprint of the migrations it was generated from, and
// apps/web/lib/database-types.test.ts fails when they differ, so a migration
// that lands without `pnpm db:types` is caught by `pnpm check` with no Docker.
//
// Line endings are normalised so Windows and Linux checkouts agree. Files the
// local reset never applies (DO_NOT_APPLY) are left out, as they are of the
// database the types come from.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SKIP_MIGRATION = /DO_NOT_APPLY/i;

export function migrationsHash(migrationsDir) {
  const hash = createHash('sha256');
  const names = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql') && !SKIP_MIGRATION.test(name))
    .sort();
  for (const name of names) {
    hash.update(name);
    hash.update('\0');
    hash.update(readFileSync(join(migrationsDir, name), 'utf8').replace(/\r\n/g, '\n'));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

export const HASH_LINE = /^\/\/ migrations-hash: ([0-9a-f]{16})$/m;
