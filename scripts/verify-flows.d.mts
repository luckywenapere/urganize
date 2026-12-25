// Types for scripts/verify-flows.mjs, so apps/web tests can import it (#1594).
export type VerifyFlow = {
  description: string;
  account: string | null;
  path: string | ((ctx: { sql: (query: string) => Promise<string> }) => Promise<string>);
  ready?: string;
  steps?: (page: unknown) => Promise<void>;
};
export const SEED: { password: string; workspaceId: string; artistId: string; releaseId: string; songProjectId: string };
export const SEED_ACCOUNTS: Record<string, string>;
export const FLOWS: Record<string, VerifyFlow>;
