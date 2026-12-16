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
