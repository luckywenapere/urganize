import { describe, expect, it } from 'vitest';
import { readModelJson } from './model-json';
import { parseCrmSort } from './sort';
import { parseAnswer, parseSummary } from './ask';
import { parseDraft } from './draft';

const person = { match: null, name: 'Ada Obi', note: 'Manages two artists.' };
const today = '2026-12-24';

describe('readModelJson', () => {
  it('reads plain, fenced and chatty JSON', () => {
    expect(readModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(readModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(readModelJson('Here it is:\n{"a":1}\nDone.')).toEqual({ a: 1 });
    expect(readModelJson('nope')).toBeNull();
  });
});

describe('CRM parsers take a model answer that is not bare JSON', () => {
  const names = (raw: string) => parseCrmSort(raw, new Set(), today)?.people.map((p) => p.name) ?? null;
  it('reads a fenced sort', () => {
    expect(names('```json\n' + JSON.stringify({ people: [person] }) + '\n```')).toEqual(['Ada Obi']);
  });
  it('reads a bare list, a single person and an "entries" list', () => {
    expect(names(JSON.stringify([person]))).toEqual(['Ada Obi']);
    expect(names(JSON.stringify(person))).toEqual(['Ada Obi']);
    expect(names(JSON.stringify({ entries: [person] }))).toEqual(['Ada Obi']);
  });
  it('still refuses something else', () => {
    expect(names('{"x":1}')).toBeNull();
  });
  it('reads fenced summaries and drafts', () => {
    const fence = (value: unknown) => '```json\n' + JSON.stringify(value) + '\n```';
    expect(parseSummary(fence({ summary: 'Waiting on a call.' }))).toBe('Waiting on a call.');
    expect(parseDraft(fence({ message: 'Good afternoon Ada.' }))).toBe('Good afternoon Ada.');
    expect(parseAnswer('not json', new Set())).toBeNull();
  });
});
