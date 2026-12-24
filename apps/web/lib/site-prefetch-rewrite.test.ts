import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { matchHas, prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';

// Link preloads for the marketing pages (#1777). Vercel puts the preload ending
// on the path before the rewrites run and forwards the headers, so the marketing
// project adds the ending again. It must be handed the plain page path.

type Rewrite = { source: string; destination: string; has?: Parameters<typeof matchHas>[2] };

const SITE = 'https://site.example';
const PREFETCH = { rsc: '1', 'next-router-prefetch': '1', 'next-router-segment-prefetch': '/_tree' };
const require_ = createRequire(import.meta.url);
const configPath = join(process.cwd(), 'next.config.js');
let fallback: Rewrite[] = [];

beforeAll(async () => {
  vi.stubEnv('MARKETING_ORIGIN', SITE);
  delete require_.cache[configPath];
  fallback = (await require_(configPath).rewrites()).fallback;
});

afterAll(() => {
  delete require_.cache[configPath];
  vi.unstubAllEnvs();
});

/** Where the first matching fallback sends a path, as Next resolves it. */
function resolve(path: string, headers: Record<string, string>): string | null {
  for (const rule of fallback) {
    const params = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })(path);
    if (!params) continue;
    const has = matchHas({ headers } as unknown as Parameters<typeof matchHas>[0], {}, rule.has ?? []);
    if (!has) continue;
    const { parsedDestination, newUrl } = prepareDestination({
      appendParamsToQuery: true,
      destination: rule.destination,
      params: { ...params, ...has },
      query: {},
    });
    const query = new URLSearchParams(parsedDestination.query as Record<string, string>).toString();
    return `${parsedDestination.hostname ? SITE : ''}${newUrl}${query ? `?${query}` : ''}`;
  }
  return null;
}

describe('marketing page preloads', () => {
  it.each([
    ['/pricing.segments/_tree.segment.rsc', '/pricing'],
    ['/pricing.segments/pricing/__PAGE__.segment.rsc', '/pricing'],
    ['/guides/release-plan.segments/_head.segment.rsc', '/guides/release-plan'],
    ['/pricing.rsc', '/pricing'],
  ])('%s goes to the site as the plain page', (path, page) => {
    expect(resolve(path, PREFETCH)).toBe(`${SITE}${page}`);
  });

  it('leaves a full page request and a direct file request as they were', () => {
    expect(resolve('/pricing', {})).toBe(`${SITE}/pricing`);
    expect(resolve('/pricing.rsc', { rsc: '1' })).toBe(`${SITE}/pricing.rsc`);
    expect(resolve('/pricing.segments/_tree.segment.rsc', {})).toBe(`${SITE}/pricing.segments/_tree.segment.rsc`);
  });

  it('leaves release pages with this app', () => {
    expect(resolve('/ada-lagos/first-light', PREFETCH)).toBe('/m/ada-lagos/first-light');
  });
});
