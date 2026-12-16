import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROFILE_ROLES, isProfileRole } from './profile-roles';

describe('profile roles', () => {
  it('match the newest profiles_role_check in the migrations', () => {
    const dir = join(__dirname, '..', '..', '..', 'supabase', 'migrations');
    const newest = readdirSync(dir)
      .filter((name) => name.endsWith('.sql') && !name.includes('DO_NOT_APPLY'))
      .sort()
      .map((name) => readFileSync(join(dir, name), 'utf8'))
      .filter((sql) => /add constraint profiles_role_check/.test(sql))
      .pop();
    const check = newest?.split('add constraint profiles_role_check')[1]?.split(';')[0] ?? '';
    const inSql = [...check.matchAll(/'([a-z-]+)'::text/g)].map((m) => m[1]).sort();
    expect(inSql).toEqual([...PROFILE_ROLES].sort());
  });

  it('accepts only those roles', () => {
    expect(isProfileRole('curator')).toBe(true);
    expect(isProfileRole('label')).toBe(false);
    expect(isProfileRole(undefined)).toBe(false);
  });
});
