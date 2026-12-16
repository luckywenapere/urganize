// Types for scripts/verify-lib.mjs, so apps/web tests can import it (#1594).
export type ViewportName = 'phone' | 'desktop';
export const VIEWPORTS: Record<ViewportName, { width: number; height: number; isMobile: boolean; hasTouch: boolean; deviceScaleFactor: number }>;
export type VerifyArgs = { flows: string[]; viewports: ViewportName[]; keep: boolean; list: boolean; base: string; errors: string[] };
export function parseArgs(argv: string[]): VerifyArgs;
export function isLocalBase(base: string): boolean;
export function checkFlows(flows: Record<string, unknown>, accounts: Record<string, string>): string[];
export function isFailedResponse(status: number): boolean;
export function isIgnoredConsole(text: string): boolean;
export type VerifyReport = {
  pageErrors: string[];
  consoleErrors: string[];
  failedRequests: Array<{ url: string; status: number | null; reason?: string }>;
  error: string | null;
};
export function verdict(report: VerifyReport): { ok: boolean; reasons: string[] };
