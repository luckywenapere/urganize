import { describe, expect, it } from 'vitest';
import { buildAnswerMessages, fallbackAnswer, parseAnswer, parseSummary } from './ask';

const note = { ref: 'n1', person: 'Seyi Martins', date: '8 Dec', author: 'Tobi', text: 'Liked the plan builder.' };

describe('answers', () => {
  it('keeps only refs we sent and takes out em dashes', () => {
    const parsed = parseAnswer(JSON.stringify({ found: true, answer: 'He liked it — a lot.', usedRefs: ['n1', 'n9'] }), new Set(['n1']));
    expect(parsed).toEqual({ found: true, answer: 'He liked it, a lot.', usedRefs: ['n1'] });
  });

  it('refuses a wrong shape', () => {
    expect(parseAnswer('{"answer":1}', new Set())).toBeNull();
  });

  it('tells the model to answer from notes only', () => {
    const [system] = buildAnswerMessages('What did Seyi say?', [note], '2026-12-03');
    expect(system.content).toContain('ONLY from the notes');
  });

  it('falls back to the latest notes, or says there is nothing', () => {
    expect(fallbackAnswer([]).found).toBe(false);
    expect(fallbackAnswer([note]).answer).toContain('Tobi');
  });

  it('reads a summary', () => {
    expect(parseSummary('{"summary":"Keen — but worried."}')).toBe('Keen, but worried.');
    expect(parseSummary('{"summary":""}')).toBeNull();
  });
});
