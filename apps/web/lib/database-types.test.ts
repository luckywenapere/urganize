// The database types are generated from the migrations and checked (#1589).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HASH_LINE, migrationsHash } from '../../../scripts/migrations-hash.mjs';
import { asJson, enumOrUndefined, isDbEnum, jsonObject, jsonValue, nullableArg, type Db } from './supabase/database';

const WEB = join(__dirname, '..');
const REPO = join(WEB, '..', '..');

describe('types/database.ts matches the migrations', () => {
  it('was generated from the migrations as they are now', () => {
    const types = readFileSync(join(WEB, 'types', 'database.ts'), 'utf8');
    const recorded = types.match(HASH_LINE)?.[1];
    expect(recorded, 'types/database.ts has no migrations-hash line; run pnpm db:types').toBeTruthy();
    expect(
      recorded,
      'A migration changed but the types were not regenerated. Run: pnpm db:local:start && pnpm db:local:reset && pnpm db:types'
    ).toBe(migrationsHash(join(REPO, 'supabase', 'migrations')));
  });
});

describe('isDbEnum', () => {
  it('accepts only the enum values the database has', () => {
    expect(isDbEnum('collaborator_role', 'producer')).toBe(true);
    expect(isDbEnum('collaborator_role', 'Producer')).toBe(false);
    expect(isDbEnum('release_status', 'archived')).toBe(true);
    expect(isDbEnum('release_status', 42)).toBe(false);
  });
});

describe('enumOrUndefined', () => {
  it('keeps a known value and drops anything else', () => {
    expect(enumOrUndefined('task_status', 'done')).toBe('done');
    expect(enumOrUndefined('task_status', 'finished')).toBeUndefined();
    expect(enumOrUndefined('task_priority', '')).toBeUndefined();
  });
});

describe('jsonObject', () => {
  it('reads only a plain object as an object', () => {
    expect(jsonObject({ a: 1 })).toEqual({ a: 1 });
    expect(jsonObject(null)).toEqual({});
    expect(jsonObject(undefined)).toEqual({});
    expect(jsonObject([1, 2])).toEqual({});
    expect(jsonObject('text')).toEqual({});
  });
});

describe('jsonValue and nullableArg', () => {
  it('store undefined as null and pass everything else through', () => {
    expect(jsonValue(undefined)).toBeNull();
    expect(jsonValue({ a: [1] })).toEqual({ a: [1] });
    expect(nullableArg<string>(null)).toBeNull();
  });
});

describe('asJson', () => {
  it('returns the same object', () => {
    const value = { a: 1, b: ['x'] };
    expect(asJson(value)).toBe(value);
  });
});

// Never called: this function exists for the type checker (pnpm check runs
// tsc over test files). Each @ts-expect-error below FAILS type-checking if
// the line after it compiles, so these prove the client rejects mistakes.
//
// Known gap, measured 2026-12-16: an INSERT with a misspelled extra column
// still compiles (supabase-js's insert overloads skip the excess-property
// check). Updates, filters and reads are covered.
export async function typedClientRejectsMistakes(db: Db) {
  // @ts-expect-error a table that does not exist
  db.from('releasez').select('id');
  // @ts-expect-error a misspelled column in an update
  db.from('releases').update({ titel: 'x' });
  // @ts-expect-error a misspelled column in a filter
  db.from('releases').select('id').eq('titel', 'x');
  // @ts-expect-error a value outside the column's enum
  db.from('releases').update({ status: 'finished' });
  const { data } = await db.from('releases').select('id, titel').single();
  // @ts-expect-error reading a misspelled column
  void data?.titel;
  // A correct call compiles.
  db.from('releases').update({ status: 'archived' }).eq('id', 'r');
}
