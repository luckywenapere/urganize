import { beforeEach, describe, expect, it, vi } from 'vitest';

let consent: Promise<boolean>;
vi.mock('@/lib/consent', () => ({ whenConsentDecided: () => consent }));

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A browser's storage that outlives a "reload" (a fresh copy of the module). */
function browser(over: Partial<Storage> = {}) {
  const saved = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
      ...over,
    },
  });
}

async function load() {
  vi.resetModules();
  return (await import('./rollout-path-viewed')).markPathViewed;
}

beforeEach(() => {
  consent = Promise.resolve(true);
  vi.unstubAllGlobals();
  browser();
});

describe('markPathViewed (#1723)', () => {
  it('counts a drop once, even after looking at another drop in between', async () => {
    const mark = await load();
    expect(mark('me', 'sunday', 'week')).toBe(true);
    expect(mark('me', 'monday', 'week')).toBe(true);
    expect(mark('me', 'sunday', 'week')).toBe(false);
  });

  it('does not count again after a reload', async () => {
    expect((await load())('me', 'sunday', 'week')).toBe(true);
    await settle();
    expect((await load())('me', 'sunday', 'week')).toBe(false);
  });

  it('counts again on the next load when the cookie question was never answered', async () => {
    consent = new Promise(() => undefined);
    const mark = await load();
    expect(mark('me', 'sunday', 'week')).toBe(true);
    expect(mark('me', 'sunday', 'week')).toBe(false);
    await settle();
    expect((await load())('me', 'sunday', 'week')).toBe(true);
  });

  it('saves every view that was waiting when the cookie question is answered yes', async () => {
    let answer: (accepted: boolean) => void = () => undefined;
    consent = new Promise((resolve) => (answer = resolve));
    const mark = await load();
    mark('me', 'sunday', 'week');
    mark('me', 'monday', 'week');
    answer(true);
    await settle();
    const after = await load();
    expect(after('me', 'sunday', 'week')).toBe(false);
    expect(after('me', 'monday', 'week')).toBe(false);
  });

  it('counts each phase of a drop, and each person, on their own', async () => {
    const mark = await load();
    expect(mark('me', 'sunday', 'first_visit')).toBe(true);
    expect(mark('me', 'sunday', 'week')).toBe(true);
    expect(mark('chi', 'sunday', 'week')).toBe(true);
  });

  it('still counts once, and never throws, when the browser will not store', async () => {
    browser({
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    const mark = await load();
    expect(mark('me', 'sunday', 'week')).toBe(true);
    await settle();
    expect(mark('me', 'sunday', 'week')).toBe(false);
  });
});
