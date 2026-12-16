# Database types from the migrations (2026-12-16, #1589)

`apps/web/types/database.ts` is generated from `supabase/migrations`, never from production.

- **Regenerate** after any migration: start local Supabase (`pnpm db:local:reset` or see the local test note), then `pnpm db:types`. It writes the file with a `migrations-hash` line.
- **Drift check:** `lib/database-types.test.ts` hashes the migration files (skipping `DO_NOT_APPLY`) and fails, naming the command, when the hash in the generated file is stale. So a migration without regenerated types cannot be pushed.
- **Typed clients:** `createAdminClient` returns `Db` (`SupabaseClient<Database>`, from `lib/supabase/database.ts`). Helpers there: `TableRow/TableInsert/TableUpdate<'table'>`, `DbEnum<'enum'>`, `isDbEnum(name, value)` for checking user input, `asJson(value)` for writing an object to a jsonb column.
- **What the types catch** (proven by `typedClientRejectsMistakes` with `@ts-expect-error`): unknown tables, misspelled columns in `.update()` and filters, reading a column that was not selected, bad enum values. **Not caught:** a misspelled extra column in `.insert()` (a supabase-js overload limit).
- **Ratchet:** `lib/typed-db-client-guard.test.ts` counts bare `SupabaseClient` annotations; the ceiling only goes down. The second step converts the rest.
- Generated files are skipped by source-scanning guards (`lib/generated-files.ts`).
- Bugs the typed client found on day one: curator join without an email broke `profiles.email NOT NULL`; collaborator role was not validated (500 on a bad role); the directory request count compared against a null workspace id.
