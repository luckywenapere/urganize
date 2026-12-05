/**
 * NEXT_PUBLIC_FEATURE_ADMIN_ACTIVE_BY_SIDE (#1545). Ships ON: unset reads as
 * on, and only the literal string "false" hides the "Who is active, by side"
 * part of the admin Overview. Admin only, read only.
 *
 * A literal `process.env.NEXT_PUBLIC_…` read, so Next inlines it at build time.
 */
export const ADMIN_ACTIVE_BY_SIDE_ENABLED = process.env.NEXT_PUBLIC_FEATURE_ADMIN_ACTIVE_BY_SIDE !== 'false';
