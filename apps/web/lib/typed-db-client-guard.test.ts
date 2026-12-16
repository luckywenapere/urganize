// Every Supabase client is typed with the database (#1589). A bare
// `SupabaseClient`, or a `createClient(...)` without `<Database>`, is
// SupabaseClient<any>: a misspelled table or column in it compiles and only
// fails in production. Type a client as `Db` (lib/supabase/database.ts) and
// create one with `createClient<Database>(...)`.
//
// A helper that takes the table name as data uses `fromTable(db, table)`,
// which still checks the name. Nothing else needs an untyped client.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = join(__dirname, '..');
const BARE_ANNOTATION = /:\s*SupabaseClient\b(?!\s*<)|=\s*SupabaseClient\s*;|Promise<SupabaseClient>/;
const UNTYPED_CREATE = /\bcreateClient\((?!\s*\))/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.next') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

/** file:line for every line (comments aside) that matches. */
function findUntypedClients(source: string, file: string): string[] {
  const hits: string[] = [];
  source.split('\n').forEach((line, index) => {
    const code = line.replace(/\/\/.*$/, '');
    if (/^\s*(\*|\/\*)/.test(line)) return;
    if (BARE_ANNOTATION.test(code) || UNTYPED_CREATE.test(code)) hits.push(`${file}:${index + 1}`);
  });
  return hits;
}

describe('Supabase clients are typed with the database', () => {
  it('has no untyped client anywhere in the app', () => {
    const hits: string[] = [];
    for (const dir of ['app', 'lib', 'components', 'stores']) {
      for (const file of walk(join(WEB, dir))) {
        hits.push(...findUntypedClients(readFileSync(file, 'utf8'), relative(WEB, file).split(sep).join('/')));
      }
    }
    expect(hits, 'Type these as Db / createClient<Database> (lib/supabase/database.ts)').toEqual([]);
  });

  it('catches each untyped form, and passes the typed ones', () => {
    expect(findUntypedClients('function f(db: SupabaseClient) {}', 'a.ts')).toEqual(['a.ts:1']);
    expect(findUntypedClients('type A = SupabaseClient;', 'a.ts')).toEqual(['a.ts:1']);
    expect(findUntypedClients('let p: Promise<SupabaseClient> | null;', 'a.ts')).toEqual(['a.ts:1']);
    expect(findUntypedClients('const c = createClient(url, key);', 'a.ts')).toEqual(['a.ts:1']);
    expect(findUntypedClients('function f(db: Db) {}', 'a.ts')).toEqual([]);
    expect(findUntypedClients('const c = createClient<Database>(url, key);', 'a.ts')).toEqual([]);
    expect(findUntypedClients('let p: Promise<SupabaseClient<Database>>;', 'a.ts')).toEqual([]);
    expect(findUntypedClients('// createClient(url, key) in a comment', 'a.ts')).toEqual([]);
  });

  it('the server client itself is typed', () => {
    const auth = readFileSync(join(WEB, 'app', 'api', '_shared', 'auth.ts'), 'utf8');
    expect(auth).toMatch(/export function createAdminClient\(supabaseUrl: string\): Db \| null/);
    expect(auth).toMatch(/createClient<Database>\(/);
  });
});
