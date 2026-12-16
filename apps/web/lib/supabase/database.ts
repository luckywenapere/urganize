// The database's shape, for every Supabase client in the app (#1589).
//
// `Database` is generated from supabase/migrations by `pnpm db:types`; never
// edit types/database.ts by hand. Type a client parameter as `Db`, not as a
// bare `SupabaseClient`: a bare one is `SupabaseClient<any>`, so a misspelled
// table or column compiles and only fails in production.
import type { SupabaseClient } from '@supabase/supabase-js';
import { Constants, type Database, type Json } from '@/types/database';

export type { Database, Json } from '@/types/database';

/** A Supabase client that knows every table and column. */
export type Db = SupabaseClient<Database>;

/** One table's row, insert or update shape. */
export type Tables = Database['public']['Tables'];
export type TableName = keyof Tables;
export type TableRow<T extends TableName> = Tables[T]['Row'];
export type TableInsert<T extends TableName> = Tables[T]['Insert'];
export type TableUpdate<T extends TableName> = Tables[T]['Update'];


/** A database enum's values, e.g. DbEnum<'release_status'>. */
export type EnumName = keyof Database['public']['Enums'];
export type DbEnum<E extends EnumName> = Database['public']['Enums'][E];

/**
 * True when `value` is one of the enum's values in the database, so a value
 * from a request can be checked before it is written (a bad one would
 * otherwise come back from Postgres as a 500).
 */
export function isDbEnum<E extends EnumName>(name: E, value: unknown): value is DbEnum<E> {
  return typeof value === 'string' && (Constants.public.Enums[name] as readonly string[]).includes(value);
}

/**
 * For a jsonb column: an app object built from plain data (strings, numbers,
 * booleans, null, arrays and plain objects). TypeScript cannot see that an
 * interface without an index signature is JSON-safe, so this is the one
 * place that says so; use it instead of `as unknown as Json` at each write.
 */
export function asJson(value: object): NonNullable<Json> {
  return value as NonNullable<Json>;
}

/** Every table or view a client can read from. */
export type RelationName = TableName | keyof Database['public']['Views'];

/**
 * For the few helpers that take the table name as data (the account export,
 * row counts across child tables, generic readers). The name is still checked
 * against the schema; the columns are not, because one call cannot know which
 * table it will get. A query with a fixed table uses `db.from(...)` instead.
 */
export function fromTable(db: Db, table: RelationName) {
  return (db as unknown as SupabaseClient).from(table);
}

/**
 * A Postgres function argument that may be null. Postgres passes null to any
 * argument, but the type generator writes every argument as not-null, so a
 * deliberate null needs saying once, here.
 */
export function nullableArg<T>(value: T | null): T {
  return value as T;
}

/**
 * For a jsonb column fed a value whose type is open (an AI action's output, a
 * webhook body): it is JSON by the time it reaches here. Undefined becomes
 * null, the way the column stores "nothing".
 */
export function jsonValue(value: unknown): Json {
  return value === undefined ? null : (value as Json);
}

/** The value when it is one of the enum's values, else undefined (an unknown
 *  filter is dropped rather than sent to Postgres, which would reject it). */
export function enumOrUndefined<E extends EnumName>(name: E, value: unknown): DbEnum<E> | undefined {
  return isDbEnum(name, value) ? value : undefined;
}

/** A jsonb value read as an object: the object itself, or {} when the stored
 *  value is null, an array or a scalar. A runtime check, not a cast. */
export function jsonObject(value: Json | undefined): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
