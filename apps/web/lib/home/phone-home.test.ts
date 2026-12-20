import { describe, expect, it } from 'vitest';
import { briefPreview, homeGreeting, phoneActivities, todaysBrief, PHONE_ACTIVITY_LIMIT } from './phone-home';
import { MORNING_BRIEF_VERSION, type MorningBrief } from '@/lib/chappi/morning-brief';

// The Home tab of the three phone tabs, step 3 (#1621, mock
// docs/mocks/phone-three-tabs): the morning brief, then your activities.

function brief(over: Partial<MorningBrief> = {}): MorningBrief {
  return {
    v: MORNING_BRIEF_VERSION,
    date: '2026-12-20',
    greeting: 'Good morning, Oyin',
    lede: 'Lagos Nights is out in 12 days. 3 things need you today.',
    needs: [],
    changed: [],
    upcoming: [],
    next: null,
    ...over,
  };
}

type Turn = { id: string; role: 'assistant'; content: string; kind?: string; brief?: MorningBrief };
const message = (id: string, extra: Partial<Turn> = {}): Turn => ({ id, role: 'assistant', content: 'x', ...extra });

describe("today's brief", () => {
  it('takes the newest brief written for today', () => {
    const old = message('a', { kind: 'brief', brief: brief({ date: '2026-12-19', lede: 'old' }) });
    const today = message('b', { kind: 'brief', brief: brief({ lede: 'new' }) });
    expect(todaysBrief([old, message('c'), today], '2026-12-20')?.lede).toBe('new');
  });

  it("is nothing when today's brief has not come yet", () => {
    const old = message('a', { kind: 'brief', brief: brief({ date: '2026-12-19' }) });
    expect(todaysBrief([old, message('c')], '2026-12-20')).toBeNull();
    expect(todaysBrief([], '2026-12-20')).toBeNull();
  });
});

describe('the brief card', () => {
  it('names the day and keeps the opening line', () => {
    expect(briefPreview(brief())).toEqual({
      heading: 'Morning brief · Sun 20 Dec',
      line: 'Lagos Nights is out in 12 days. 3 things need you today.',
    });
  });

  it('falls back to the greeting when there is no opening line', () => {
    expect(briefPreview(brief({ lede: '' })).line).toBe('Good morning, Oyin');
  });

  it('greets by the time of day in Lagos, with the first name when known', () => {
    expect(homeGreeting(8, 'Oyin Wenapere')).toBe('Good morning, Oyin');
    expect(homeGreeting(13, 'Oyin')).toBe('Good afternoon, Oyin');
    expect(homeGreeting(19, null)).toBe('Good evening');
    expect(homeGreeting(2, '  ')).toBe('Good evening');
  });
});

describe('your activities on the phone', () => {
  it('shows at most three and keeps the full open count', () => {
    const rows = ['1', '2', '3', '4', '5'].map((id) => ({ id }));
    const pick = phoneActivities({ open: 9, rows });
    expect(PHONE_ACTIVITY_LIMIT).toBe(3);
    expect(pick.open).toBe(9);
    expect(pick.rows.map((row) => row.id)).toEqual(['1', '2', '3']);
  });
});
