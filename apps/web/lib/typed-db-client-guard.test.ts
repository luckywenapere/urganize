// Every Supabase client is typed with the database (#1589). A bare
// `SupabaseClient` is SupabaseClient<any>: a misspelled table or column in it
// compiles and only fails in production. Type a client as `Db`
// (lib/supabase/database.ts) instead.
//
// The old code is being converted in batches, so this is a ratchet: the count
// of bare annotations may only go down. When you convert some, lower
// MAX_BARE_CLIENTS to the new count; when it reaches 0 it stays there.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const MAX_BARE_CLIENTS = 1008;

const WEB = join(__dirname, '..');
const BARE = /:\s*SupabaseClient\b(?!<)|=\s*SupabaseClient\s*;/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.next') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

function countBareClients(): { total: number; byFile: Record<string, number> } {
  const byFile: Record<string, number> = {};
  let total = 0;
  for (const dir of ['app', 'lib', 'components', 'stores']) {
    for (const file of walk(join(WEB, dir))) {
      const found = readFileSync(file, 'utf8').match(BARE)?.length ?? 0;
      if (found) {
        byFile[relative(WEB, file).split(sep).join('/')] = found;
        total += found;
      }
    }
  }
  return { total, byFile };
}

describe('Supabase clients are typed with the database', () => {
  it(`has no more than ${MAX_BARE_CLIENTS} bare SupabaseClient annotations, and the count only goes down`, () => {
    const { total } = countBareClients();
    expect(total, 'Type new clients as Db from lib/supabase/database.ts, not SupabaseClient').toBeLessThanOrEqual(
      MAX_BARE_CLIENTS
    );
  });

  it('the server client itself is typed', () => {
    const auth = readFileSync(join(WEB, 'app', 'api', '_shared', 'auth.ts'), 'utf8');
    expect(auth).toMatch(/export function createAdminClient\(supabaseUrl: string\): Db \| null/);
    expect(auth).toMatch(/createClient<Database>\(/);
  });
});
