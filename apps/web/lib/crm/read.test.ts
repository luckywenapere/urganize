import { describe, expect, it } from 'vitest';
import { extractEmails, extractMentions, extractPhones, readCrmInput, resolveMention } from './read';

describe('readCrmInput', () => {
  it('reads a typed note, its email and its date without taking the date for a phone', () => {
    const reading = readCrmInput(
      'Met Seyi Martins at the Eko showcase. Wants a demo next Tuesday 11:00. seyi@northsidemusic.ng 0803 123 4567, 12/08/2026'
    );
    expect(reading.mode).toBe('note');
    expect(reading.emails).toEqual(['seyi@northsidemusic.ng']);
    expect(reading.phones).toEqual(['+2348031234567']);
  });

  it('treats a short line ending in ? as a question', () => {
    expect(readCrmInput('What did Seyi say last time?').mode).toBe('question');
    expect(readCrmInput('who is waiting on a demo').mode).toBe('question');
  });

  it('never treats a note with an email as a question', () => {
    expect(readCrmInput('Is this the right one? ada@kora.ng').mode).toBe('note');
  });

  it('spots a pasted WhatsApp chat and counts its messages', () => {
    const chat = [
      '[01/12/2026, 14:02:00] Femi Lawal: Good to meet you at the Lagos event',
      '[01/12/2026, 14:05:00] Femi Lawal: Once you are past 50 paying teams I would like a proper call',
      '[01/12/2026, 14:20:00] Oyin: Will do. I will send numbers in 2 weeks',
    ].join('\n');
    const reading = readCrmInput(chat);
    expect(reading.mode).toBe('chat');
    expect(reading.messageCount).toBe(3);
  });

  it('spots two messages copied out of WhatsApp', () => {
    const reading = readCrmInput('[1/12, 14:02] Femi Lawal: Good to meet you\n[1/12, 14:20] You: Will do');
    expect(reading.mode).toBe('chat');
    expect(reading.messageCount).toBe(2);
  });

  it('spots a pasted email', () => {
    const reading = readCrmInput('From: Seyi <seyi@northside.ng>\nTo: oyin@urganize.app\nSubject: Tuesday\n\nTuesday 11am works.');
    expect(reading.mode).toBe('email');
    expect(reading.emails).toContain('seyi@northside.ng');
  });

  it('flags a newsletter', () => {
    const text = `This week in African music tech: 5 startups to watch. ${'https://x.co/a '.repeat(3)} Unsubscribe here.`;
    expect(readCrmInput(text).newsletter).toBe(true);
  });
});

describe('mentions', () => {
  it('reads @names but not email addresses', () => {
    expect(extractMentions('@Tobi call seyi@northside.ng on Thursday, and (@kemi) too')).toEqual(['Tobi', 'kemi']);
  });

  it('resolves a mention to exactly one teammate', () => {
    const team = [
      { userId: 'u1', name: 'Tobi Ade' },
      { userId: 'u2', name: 'Kemi Obi' },
      { userId: 'u3', name: 'Kemi Lawal' },
    ];
    expect(resolveMention('tobi', team)?.userId).toBe('u1');
    expect(resolveMention('Kemi', team)).toBeNull();
    expect(resolveMention('Kemi Lawal', team)?.userId).toBe('u3');
    expect(resolveMention('Nobody', team)).toBeNull();
  });
});

describe('extractors', () => {
  it('keeps each email and phone once', () => {
    expect(extractEmails('a@b.co A@B.CO')).toEqual(['a@b.co']);
    expect(extractPhones('+234 803 123 4567 or 08031234567')).toEqual(['+2348031234567']);
  });
});
