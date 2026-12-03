import { describe, expect, it } from 'vitest';
import { buildCrmPlan, cleanPlanItems, findCandidates, peopleNamed, type KnownPerson } from './plan';
import { readCrmInput } from './read';
import { parseCrmSort, type SortedPerson } from './sort';

function person(over: Partial<KnownPerson> & { id: string; name: string }): KnownPerson {
  return { company: null, kind: 'lead', stage: 'talking', email: null, phone: null, ...over };
}

function proposed(over: Partial<SortedPerson>): SortedPerson {
  return {
    match: null,
    name: null,
    company: null,
    kind: null,
    leadType: null,
    source: null,
    introducedBy: null,
    role: null,
    email: null,
    phone: null,
    city: null,
    metAt: null,
    stage: null,
    amountUsd: null,
    note: null,
    followup: null,
    ...over,
  };
}

const people = [
  person({ id: 'tb', name: 'Tunde Bakare', company: 'Bright Lane Records' }),
  person({ id: 'to', name: 'Tunde Ojo', stage: 'new' }),
  person({ id: 'sm', name: 'Seyi Martins', email: 'seyi@northside.ng', stage: 'demo_booked' }),
  person({ id: 'ad', name: 'Ada Nwosu', phone: '+2348021234567' }),
];
const team = [
  { userId: 'me', name: 'Oyin Wenapere' },
  { userId: 'tobi', name: 'Tobi Ade' },
];

function plan(text: string, sorted: SortedPerson[]) {
  const reading = readCrmInput(text);
  const candidates = findCandidates(reading, people);
  return buildCrmPlan({ reading, sort: { people: sorted }, candidates, people, authorUserId: 'me', team });
}

describe('peopleNamed', () => {
  it('matches whole names, then first names for a one-word name', () => {
    expect(peopleNamed('tunde bakare', people).map((p) => p.id)).toEqual(['tb']);
    expect(peopleNamed('Tunde', people).map((p) => p.id)).toEqual(['tb', 'to']);
    expect(peopleNamed('Tunde B.', people).map((p) => p.id)).toEqual(['tb']);
    expect(peopleNamed('Kola', people)).toEqual([]);
  });
});

describe('buildCrmPlan', () => {
  it('keeps a type for a lead and drops it for an investor', () => {
    const lead = plan('Met Halima Yusuf, runs a label', [proposed({ name: 'Halima Yusuf', leadType: 'label' })]);
    if (lead.status === 'check') throw new Error('expected items');
    expect(lead.items[0].leadType).toBe('label');
    const investor = plan('Met Femi Lawal, an angel', [proposed({ name: 'Femi Lawal', kind: 'investor', leadType: 'label' })]);
    if (investor.status === 'check') throw new Error('expected items');
    expect(investor.items[0].leadType).toBeNull();
  });

  it('keeps where they came from and who introduced them, but never the person themselves', () => {
    const result = plan('Seyi introduced me to Halima Yusuf', [proposed({ name: 'Halima Yusuf', source: 'introduction', introducedBy: 'Seyi Martins' })]);
    if (result.status === 'check') throw new Error('expected items');
    expect(result.items[0]).toMatchObject({ source: 'introduction', introducedBy: 'Seyi Martins' });
    const self = plan('Met Halima Yusuf', [proposed({ name: 'Halima Yusuf', introducedBy: 'halima yusuf' })]);
    if (self.status === 'check') throw new Error('expected items');
    expect(self.items[0].introducedBy).toBeNull();
  });

  it('updates the person whose email is in the note, even under another name', () => {
    const result = plan('Seyi M. demo went well. seyi@northside.ng', [proposed({ name: 'Seyi M.', stage: 'trial' })]);
    expect(result.status).toBe('save');
    if (result.status === 'check') return;
    expect(result.items[0].target).toEqual({ type: 'existing', personId: 'sm', why: 'email' });
    expect(result.items[0].stage).toBe('trial');
  });

  it('updates by phone', () => {
    const result = plan('Ada called from 0802 123 4567', [proposed({ name: 'Ada' })]);
    if (result.status === 'check') throw new Error('expected items');
    expect(result.items[0].target).toEqual({ type: 'existing', personId: 'ad', why: 'phone' });
  });

  it('asks which one when two people share the name', () => {
    const result = plan('Tunde said yes to the trial', [proposed({ match: 'c1', name: 'Tunde', stage: 'trial' })]);
    expect(result.status).toBe('review');
    if (result.status === 'check') return;
    expect(result.items[0].target.type).toBe('ask');
    if (result.items[0].target.type === 'ask') expect(result.items[0].target.options.sort()).toEqual(['tb', 'to']);
  });

  it('updates a unique name and drops a stage that does not fit the kind', () => {
    const result = plan('Ada Nwosu committed', [proposed({ name: 'Ada Nwosu', stage: 'committed' })]);
    if (result.status === 'check') throw new Error('expected items');
    expect(result.items[0].target).toEqual({ type: 'existing', personId: 'ad', why: 'name' });
    expect(result.items[0].stage).toBeNull();
  });

  it('makes a new person for a new name, as a New lead, keeping the typed words', () => {
    const text = 'Met Kola Adeyemi at the showcase. Demo Tuesday.';
    const result = plan(text, [
      proposed({ name: 'Kola Adeyemi', followup: { title: 'Demo', dueOn: '2026-12-08', dueTime: '11:00' } }),
    ]);
    expect(result.status).toBe('save');
    if (result.status === 'check') return;
    expect(result.items[0]).toMatchObject({ target: { type: 'new' }, kind: 'lead', stage: 'new', note: text });
    expect(result.items[0].followup?.assigneeUserId).toBe('me');
  });

  it('hands the follow-up to the @mentioned teammate', () => {
    const result = plan('@Tobi call Seyi Martins on Thursday', [
      proposed({ name: 'Seyi Martins', followup: { title: 'Call Seyi', dueOn: '2026-12-10', dueTime: null } }),
    ]);
    if (result.status === 'check') throw new Error('expected items');
    expect(result.items[0].followup?.assigneeUserId).toBe('tobi');
  });

  it('sends a note with no name to To check', () => {
    expect(plan('Call the guy from the radio station', [])).toEqual({ status: 'check', reason: 'no_name' });
  });

  it('always shows a pasted chat as a tick list first', () => {
    const chat = [
      '[01/12/2026, 14:02:00] Femi Lawal: Good to meet you',
      '[01/12/2026, 14:05:00] Femi Lawal: Past 50 paying teams I would like a call',
    ].join('\n');
    const result = plan(chat, [proposed({ name: 'Femi Lawal', kind: 'investor', stage: 'talking', note: 'Wants a call after 50 paying teams.' })]);
    expect(result.status).toBe('review');
    if (result.status === 'check') return;
    expect(result.items[0]).toMatchObject({ kind: 'investor', stage: 'talking', note: 'Wants a call after 50 paying teams.' });
  });
});

describe('parseCrmSort', () => {
  const today = '2026-12-03';
  it('drops invented refs, bad dates and bad kinds', () => {
    const raw = JSON.stringify({
      people: [
        { match: 'c9', name: null, company: null, kind: 'boss', role: null, email: 'x', phone: null, city: null, metAt: null, stage: 'won', amountUsd: -4, note: ' hi ', followup: { title: 'Call', dueOn: '2031-01-01', dueTime: '25:00' } },
        { match: 'c1', name: 'Seyi', company: null, kind: 'lead', role: null, email: 'SEYI@X.NG', phone: null, city: null, metAt: null, stage: 'trial', amountUsd: null, note: null, followup: { title: 'Call', dueOn: '2026-12-08', dueTime: '11:00' } },
      ],
    });
    const result = parseCrmSort(raw, new Set(['c1']), today);
    expect(result?.people).toHaveLength(1);
    expect(result?.people[0]).toMatchObject({ match: 'c1', email: 'seyi@x.ng', stage: 'trial', followup: { dueOn: '2026-12-08', dueTime: '11:00' } });
  });

  it('returns null for something that is not the shape', () => {
    expect(parseCrmSort('nope', new Set(), today)).toBeNull();
    expect(parseCrmSort('{"x":1}', new Set(), today)).toBeNull();
  });
});

describe('cleanPlanItems', () => {
  const known = { personIds: new Set(['sm']), teamIds: new Set(['me', 'tobi']), authorUserId: 'me', today: '2026-12-03' };
  it('refuses an item still asking, or an unknown person', () => {
    expect(cleanPlanItems([{ target: { type: 'ask', options: ['sm'] }, name: 'x', note: 'n' }], known)).toBeNull();
    expect(cleanPlanItems([{ target: { type: 'existing', personId: 'zz' }, name: 'x', note: 'n' }], known)).toBeNull();
  });

  it('skips unticked items and falls back to the writer for an unknown assignee', () => {
    const items = cleanPlanItems(
      [
        { include: false, target: { type: 'new' }, name: 'Skip me', note: 'n' },
        { target: { type: 'new' }, name: 'Femi', kind: 'investor', stage: 'talking', amountUsd: 25000, note: 'Met', followup: { title: 'Send numbers', dueOn: '2026-12-15', assigneeUserId: 'stranger' } },
      ],
      known
    );
    expect(items).toHaveLength(1);
    expect(items?.[0]).toMatchObject({ name: 'Femi', kind: 'investor', amountUsd: 25000, followup: { assigneeUserId: 'me' } });
  });
});
