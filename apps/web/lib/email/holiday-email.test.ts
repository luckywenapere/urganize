import { describe, expect, it } from 'vitest';
import type { Db } from '@/lib/supabase/database';
import { resolveAudience } from './audience-server';
import { BULK_RESERVE, HOLIDAY_RESERVE, bulkReserveFor, readOutboxTemplate } from './outbox';
import { renderEmailPreview } from './preview';

const props = {
  subject: 'Happy holidays',
  body: 'Eat well.\n\nCall your people.',
  recipientName: 'Tobi Ade',
  includeGreeting: true,
  signOff: true,
};

const html = async (look?: 'note' | 'holiday') => {
  const rendered = await renderEmailPreview('announcement', { ...props, look });
  if ('error' in rendered) throw new Error(rendered.error);
  return rendered.html;
};

describe('the holiday card', () => {
  it('has the picture with alt text, the words and both names', async () => {
    const out = await html('holiday');
    expect(out).toContain('/images/email/holiday-2026.jpg');
    expect(out).toContain('alt="Happy holidays from Urganize"');
    expect(out).toContain('Hey Tobi,');
    expect(out).toContain('and the Urganize team');
  });

  it('leaves an ordinary announcement as it was', async () => {
    expect(await html()).not.toContain('holiday-2026');
    expect(await html('note')).toBe(await html());
  });

  it('keeps its look through the queue, and an old row reads as a note', () => {
    expect(readOutboxTemplate({ template: 'announcement', props: { ...props, look: 'holiday' } })?.props).toMatchObject({ look: 'holiday' });
    expect(readOutboxTemplate({ template: 'announcement', props })?.props).toMatchObject({ look: 'note' });
  });

  it('may use more of the day, but only when every waiting row is a holiday card', () => {
    const card = { props: { look: 'holiday' } };
    const afternoon = new Date('2026-12-25T14:00:00Z');
    expect(bulkReserveFor([card, card], afternoon)).toBe(HOLIDAY_RESERVE);
    expect(bulkReserveFor([card, { props: {} }], afternoon)).toBe(BULK_RESERVE);
    expect(bulkReserveFor([], afternoon)).toBe(BULK_RESERVE);
    // Before the morning cron the onboarding emails still need their share.
    expect(bulkReserveFor([card], new Date('2026-12-26T06:00:00Z'))).toBe(BULK_RESERVE);
  });
});

describe('everyone plus the waitlist', () => {
  it('includes curators, joins the two lists without repeats, and leaves out unsubscribed people', async () => {
    const tables: Record<string, unknown[]> = {
      profiles: [
        { id: '1', email: 'Ada@x.com', name: 'Ada', role: 'manager' },
        { id: '2', email: 'dj@x.com', name: 'DJ', role: 'curator' },
        { id: '3', email: 'gone@x.com', name: 'Gone', role: 'artist' },
      ],
      email_suppressions: [{ email: 'gone@x.com' }],
    };
    const admin = {
      from: (table: string) => {
        const query = {
          select: () => query,
          in: () => query,
          order: () => query,
          range: async () => ({ data: tables[table] ?? [], error: null }),
        };
        return query;
      },
    } as unknown as Db;
    const result = await resolveAudience(admin, { kind: 'all' }, {
      loadWaitlist: async () => [
        { email: 'ada@x.com', name: '' },
        { email: 'new@x.com', name: 'New' },
      ],
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.recipients.map((row) => row.email).sort()).toEqual(['ada@x.com', 'dj@x.com', 'new@x.com']);
    expect(result.recipients.find((row) => row.email === 'ada@x.com')?.userId).toBe('1');
    expect(result.suppressedCount).toBe(1);
  });
});
