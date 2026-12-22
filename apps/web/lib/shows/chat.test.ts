import { describe, expect, it } from 'vitest';
import { parseShowFromChat, showCardText, showDetailsFromChat } from './chat';

const TODAY = '2026-12-22';
const ok = (args: Record<string, unknown>) => {
  const r = parseShowFromChat(args, TODAY);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const err = (args: Record<string, unknown>) => {
  const r = parseShowFromChat(args, TODAY);
  return r.ok ? null : r.error;
};

describe('parseShowFromChat', () => {
  it('reads the venue and day, tidying the venue', () => {
    expect(ok({ venue: '  Hard   Rock ', showDate: '2027-01-09' })).toEqual({
      venue: 'Hard Rock',
      showDate: '2027-01-09',
      showTime: null,
      setMinutes: null,
    });
  });

  it('asks for what is missing rather than guessing', () => {
    expect(err({ showDate: '2027-01-09' })).toMatch(/where/);
    expect(err({ venue: 'Hard Rock' })).toMatch(/which day/);
  });

  it('refuses a day that does not exist or has passed, and allows today', () => {
    expect(err({ venue: 'X', showDate: '2027-02-30' })).toMatch(/real day/);
    expect(err({ venue: 'X', showDate: '20/12/2026' })).toMatch(/real day/);
    expect(err({ venue: 'X', showDate: '2026-12-21' })).toMatch(/passed/);
    expect(ok({ venue: 'X', showDate: TODAY }).showDate).toBe(TODAY);
  });

  it('checks the optional time and set length', () => {
    expect(ok({ venue: 'X', showDate: TODAY, showTime: '21:30', setMinutes: 30 })).toMatchObject({ showTime: '21:30', setMinutes: 30 });
    expect(err({ venue: 'X', showDate: TODAY, showTime: '9pm' })).toMatch(/HH:MM/);
    expect(err({ venue: 'X', showDate: TODAY, setMinutes: 2 })).toMatch(/5 to 240/);
    expect(err({ venue: 'X', showDate: TODAY, setMinutes: 30.5 })).toMatch(/whole/);
  });
});

describe('showCardText', () => {
  const show = ok({ venue: 'Hard Rock', showDate: '2026-12-27' });

  it('asks one question with Yes and Not yet', () => {
    expect(showCardText(show, { name: 'Dorian', onlyArtist: true })).toEqual({
      title: 'Add Hard Rock, Sun 27 Dec, to your shows?',
      detail: 'Chappi plans the prep back from the day.',
      confirmLabel: 'Yes',
      cancelLabel: 'Not yet',
    });
  });

  it('names the artist when the team has more than one', () => {
    expect(showCardText(show, { name: 'Dorian', onlyArtist: false }).title).toBe("Add Hard Rock, Sun 27 Dec, to Dorian's shows?");
  });

  it('uses no em dashes', () => {
    expect(Object.values(showCardText(show, { name: 'Dorian', onlyArtist: false })).join(' ')).not.toMatch(/\u2014/);
  });
});

describe('showDetailsFromChat', () => {
  it('writes only what was said', () => {
    expect(showDetailsFromChat(ok({ venue: 'Hard Rock', showDate: '2027-01-09' }))).toEqual({ show_date: '2027-01-09', venue: 'Hard Rock' });
    expect(showDetailsFromChat(ok({ venue: 'Hard Rock', showDate: '2027-01-09', showTime: '21:30', setMinutes: 45 }))).toEqual({
      show_date: '2027-01-09',
      venue: 'Hard Rock',
      show_time: '21:30',
      set_minutes: 45,
    });
  });
});
