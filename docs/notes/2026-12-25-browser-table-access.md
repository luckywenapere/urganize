# What the browser may read and write (2026-12-25)

Migration `20261225020000_browser_table_access.sql`, applied on production on 25 December 2026.

- **The browser uses a short list of tables directly:** `profiles` (read, create, update your own), `curator_profiles`, `subscriptions`, `notifications` and `dayzero_licenses` (read). The public roadmap and the two application forms keep their own tables. Everything else goes through a route, which uses the service role.
- **A screen that reads any other of today's tables straight from the browser gets "permission denied".** Use a route. If it truly must be direct, grant that one table in the migration that needs it, with its policies.
- **A new table writes out its own access**, as principle 9 in `CLAUDE.md` says: row level security on, and for a table only the server uses, `revoke all on public.<table> from anon, authenticated`.
- **Do not run this migration again** after a later one has granted the browser another table. It would remove that grant.
- **On `profiles`**, paid and access fields are set by the server, and the email matches the signed-in account. A trigger holds both.
- **`can_view_release_spend` and `release_spend_by_category`** are called by the server only, and follow `release_scope_ids`.
- **Checked locally:** a full rebuild from the migrations, a new sign-up through to the plan page, and the main screens.
