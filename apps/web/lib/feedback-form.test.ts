import { describe, expect, it } from 'vitest';
import {
  FEEDBACK_LIMITS,
  feedbackAlert,
  feedbackCsv,
  parseFeedbackInput,
  summarizeFeedback,
  type FeedbackRow,
} from './feedback-form';

function row(over: Partial<FeedbackRow> & { id: string }): FeedbackRow {
  return {
    feel: 'very',
    mainUse: '',
    bestFor: '',
    better: '',
    help: [],
    contact: '',
    name: '',
    userId: null,
    accountEmail: null,
    createdAt: '2026-12-02T10:00:00.000Z',
    ...over,
  };
}

describe('parseFeedbackInput', () => {
  it('needs question 1', () => {
    const result = parseFeedbackInput({}, { signedIn: false });
    expect(result).toEqual({ ok: false, field: 'feel', error: 'Pick one to send your answers.' });
  });

  it('rejects a feel it does not know', () => {
    expect(parseFeedbackInput({ feel: 'furious' }, { signedIn: false }).ok).toBe(false);
  });

  it('takes question 1 alone', () => {
    const result = parseFeedbackInput({ feel: 'somewhat' }, { signedIn: false });
    expect(result).toEqual({
      ok: true,
      spam: false,
      value: { feel: 'somewhat', mainUse: '', bestFor: '', better: '', help: [], contact: '', name: '' },
    });
  });

  it('trims and caps the written answers', () => {
    const long = 'a'.repeat(FEEDBACK_LIMITS.answer + 50);
    const result = parseFeedbackInput(
      { feel: 'very', mainUse: `  ${long}  `, name: ` ${'n'.repeat(500)} ` },
      { signedIn: false }
    );
    if (!result.ok) throw new Error('expected ok');
    expect(result.value.mainUse).toHaveLength(FEEDBACK_LIMITS.answer);
    expect(result.value.name).toHaveLength(FEEDBACK_LIMITS.name);
  });

  it('keeps only known help choices, once each, in a fixed order', () => {
    const result = parseFeedbackInput(
      { feel: 'very', help: ['new_screens', 'hack', 'call', 'call'], contact: 'kemi@example.com' },
      { signedIn: false }
    );
    if (!result.ok) throw new Error('expected ok');
    expect(result.value.help).toEqual(['call', 'new_screens']);
  });

  it('asks how to reach someone who ticked a way to help and is not signed in', () => {
    const result = parseFeedbackInput({ feel: 'very', help: ['call'] }, { signedIn: false });
    expect(result).toMatchObject({ ok: false, field: 'contact' });
  });

  it('does not ask a signed-in person, whose account email we have', () => {
    expect(parseFeedbackInput({ feel: 'very', help: ['call'] }, { signedIn: true }).ok).toBe(true);
  });

  it('accepts an email or a phone number, and rejects junk', () => {
    const ok = (contact: string) =>
      parseFeedbackInput({ feel: 'very', help: ['call'], contact }, { signedIn: false }).ok;
    expect(ok('kemi@example.com')).toBe(true);
    expect(ok('+234 803 555 0142')).toBe(true);
    expect(ok('08035550142')).toBe(true);
    expect(ok('call me')).toBe(false);
    expect(ok('123')).toBe(false);
  });

  it('drops a contact nobody asked for', () => {
    const result = parseFeedbackInput({ feel: 'not', contact: 'kemi@example.com' }, { signedIn: false });
    if (!result.ok) throw new Error('expected ok');
    expect(result.value.contact).toBe('');
  });

  it('marks a filled hidden field as spam without telling the sender', () => {
    const result = parseFeedbackInput({ feel: 'very', website: 'http://spam.example' }, { signedIn: false });
    expect(result).toMatchObject({ ok: true, spam: true });
  });
});

describe('summarizeFeedback', () => {
  it('is empty with no answers', () => {
    expect(summarizeFeedback([])).toEqual({
      total: 0,
      veryCount: 0,
      veryShare: null,
      helpers: 0,
      helpCounts: { call: 0, plan_release: 0, new_screens: 0 },
    });
  });

  it('counts the very disappointed share, rounded, and the people who will help', () => {
    const rows = [
      row({ id: '1', feel: 'very', help: ['call', 'new_screens'] }),
      row({ id: '2', feel: 'somewhat' }),
      row({ id: '3', feel: 'very', help: ['plan_release'] }),
    ];
    expect(summarizeFeedback(rows)).toEqual({
      total: 3,
      veryCount: 2,
      veryShare: 67,
      helpers: 2,
      helpCounts: { call: 1, plan_release: 1, new_screens: 1 },
    });
  });
});

describe('feedbackAlert', () => {
  it('names the person and puts the reach-me line first when they will help', () => {
    const alert = feedbackAlert(
      row({ id: '1', name: 'Kemi, Rainfall Music', help: ['call'], contact: '+234 803 555 0142', better: 'Cheaper seats' })
    );
    expect(alert.subject).toBe('Feedback: Kemi, Rainfall Music (very disappointed)');
    expect(alert.facts[0]).toEqual(['If Urganize went away', 'Very disappointed']);
    expect(alert.facts).toContainEqual(['Will help with', 'A short call about your last release']);
    expect(alert.facts).toContainEqual(['Reach on', '+234 803 555 0142']);
    expect(alert.facts).toContainEqual(['Better if', 'Cheaper seats']);
  });

  it('falls back to the account email, then to "Someone"', () => {
    expect(feedbackAlert(row({ id: '1', accountEmail: 'tolu@example.com' })).subject).toBe(
      'Feedback: tolu@example.com (very disappointed)'
    );
    expect(feedbackAlert(row({ id: '2', feel: 'not' })).subject).toBe('Feedback: Someone (not disappointed)');
  });

  it('leaves out questions nobody answered', () => {
    const labels = feedbackAlert(row({ id: '1' })).facts.map(([label]) => label);
    expect(labels).not.toContain('Better if');
    expect(labels).not.toContain('Will help with');
  });
});

describe('feedbackCsv', () => {
  it('writes a header and quotes cells with commas, quotes and new lines', () => {
    const csv = feedbackCsv([
      row({ id: '1', name: 'Kemi, Rainfall', better: 'Say "hi"\nplease', help: ['call', 'new_screens'] }),
    ]);
    const [header, line] = csv.split('\r\n');
    expect(header).toBe(
      'When,Name or team,Account email,If Urganize went away,Main thing it helps with,Who gets the most out of it,Better if,Will help with,Reach on'
    );
    expect(line).toBe(
      '2026-12-02T10:00:00.000Z,"Kemi, Rainfall",,Very disappointed,,,"Say ""hi""\nplease",A short call about your last release; Give feedback on new screens,'
    );
  });

  it('stops a spreadsheet from running a formula someone typed', () => {
    const csv = feedbackCsv([row({ id: '1', name: '=HYPERLINK("x")' })]);
    expect(csv.split('\r\n')[1]).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
