import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Oyin, 24 Dec 2026: the opening animation plays on the first open of the day
// on a device, not on every open. This runs the real pre-paint script.
const layout = readFileSync(join(__dirname, '..', 'app/layout.tsx'), 'utf8');
const template = [...layout.matchAll(/__html: `([\s\S]*?)`/g)]
  .map((match) => match[1])
  .find((source) => source.includes('data-entry-splash'));
// Undo the template literal's escaping, so this is the script the browser gets.
const script = new Function(`return \`${template}\`;`)() as string;

function device() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

function open(
  localStorage: ReturnType<typeof device>,
  at: Date,
  { path = '/home', reducedMotion = false } = {}
) {
  const attributes = new Map<string, string>();
  class FakeDate extends Date {
    constructor() {
      super(at.getTime());
    }
  }
  const run = new Function('window', 'document', 'localStorage', 'sessionStorage', 'Date', 'setTimeout', script);
  run(
    { location: { pathname: path }, matchMedia: () => ({ matches: reducedMotion }) },
    { documentElement: { setAttribute: (k: string, v: string) => attributes.set(k, v), removeAttribute: () => undefined } },
    localStorage,
    device(), // a new session every time: a fresh tab, or a new launch of the phone app
    FakeDate,
    () => 0
  );
  return attributes.get('data-entry-splash') === 'play';
}

describe('entry splash', () => {
  it('plays on the first open of the day and not again that day', () => {
    const phone = device();
    expect(open(phone, new Date(2026, 11, 24, 0, 5))).toBe(true);
    expect(open(phone, new Date(2026, 11, 24, 9, 0))).toBe(false);
    expect(open(phone, new Date(2026, 11, 24, 23, 55))).toBe(false);
  });

  it('plays again the next day, even minutes later', () => {
    const phone = device();
    expect(open(phone, new Date(2026, 11, 24, 23, 55))).toBe(true);
    expect(open(phone, new Date(2026, 11, 25, 0, 5))).toBe(true);
  });

  it('a public link neither plays it nor uses up the day', () => {
    const phone = device();
    expect(open(phone, new Date(2026, 11, 24, 9, 0), { path: '/k/some-artist' })).toBe(false);
    expect(open(phone, new Date(2026, 11, 24, 9, 1))).toBe(true);
  });

  it('never plays for someone who turned motion off', () => {
    expect(open(device(), new Date(2026, 11, 24, 9, 0), { reducedMotion: true })).toBe(false);
  });
});
