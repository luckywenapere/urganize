import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The Urganizers speak as "we" on WhatsApp, never "I" (Oyin, 23 Dec 2026, #1708).
// server.ts holds every message a person reads there, so its source is scanned.

const SOURCE = readFileSync(path.join(__dirname, 'server.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

const FIRST_PERSON = /\bI(?:'ll|'m|'ve|'d)?\b|\b(?:me|my|mine)\b/;

/** Text handed to replyTo, plus the two messages built as templates. */
function messages(source: string): string[] {
  const replies = [...source.matchAll(/replyTo\(\s*admin,\s*contact,\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/g)];
  const built = [...source.matchAll(/`Hi \$\{name\}(?:[^`\\]|\\.)*`/g)];
  return [...replies.map((m) => m[1]), ...built.map((m) => m[0])];
}

describe('whatsapp voice', () => {
  it('finds the messages it is meant to check', () => {
    expect(messages(SOURCE).length).toBeGreaterThanOrEqual(12);
  });

  it('never says I, me or my', () => {
    expect(messages(SOURCE).filter((text) => FIRST_PERSON.test(text))).toEqual([]);
  });

  it('would catch an I that came back', () => {
    const bad = messages(`await replyTo(admin, contact, "I couldn't find that post.");`);
    expect(bad.filter((text) => FIRST_PERSON.test(text))).toHaveLength(1);
  });
});
