import { describe, expect, it } from 'vitest';
import { mergeProjectDetails, parseProjectDetails, readProjectDetails } from './details';

const UUID = '2f8a6c1e-4b7d-4e2a-9c3b-1d5e7f9a0b2c';

describe('parseProjectDetails', () => {
  it('keeps the fields of its type and drops everything else', () => {
    const r = parseProjectDetails('song', { bpm: 114, music_key: 'F# minor', fee_kobo: 5, hacker: true });
    expect(r).toEqual({ ok: true, details: { bpm: 114, music_key: 'F# minor' } });
  });

  it('gives an idea no fields at all', () => {
    expect(parseProjectDetails('idea', { bpm: 100, brand: 'x' })).toEqual({ ok: true, details: {} });
  });

  it('refuses a value of the wrong kind and names the field', () => {
    const r = parseProjectDetails('song', { bpm: 'fast' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.field).toBe('bpm');
  });

  it('holds tempo to a real range', () => {
    expect(parseProjectDetails('song', { bpm: 39 }).ok).toBe(false);
    expect(parseProjectDetails('song', { bpm: 251 }).ok).toBe(false);
    expect(parseProjectDetails('song', { bpm: 114.5 }).ok).toBe(false);
  });

  it('never lets more people sign a split than are on it', () => {
    expect(parseProjectDetails('song', { split_signed: 3, split_total: 2 }).ok).toBe(false);
    expect(parseProjectDetails('song', { split_signed: 2, split_total: 3 })).toEqual({
      ok: true,
      details: { split_signed: 2, split_total: 3 },
    });
  });

  it('stores money as whole kobo, never negative or fractional', () => {
    expect(parseProjectDetails('deal', { fee_kobo: 400_000_000 })).toEqual({ ok: true, details: { fee_kobo: 400_000_000 } });
    expect(parseProjectDetails('deal', { fee_kobo: -1 }).ok).toBe(false);
    expect(parseProjectDetails('deal', { fee_kobo: 10.5 }).ok).toBe(false);
    expect(parseProjectDetails('video', { budget_kobo: '350000000' }).ok).toBe(false);
  });

  it('accepts only real calendar dates and times', () => {
    expect(parseProjectDetails('video', { shoot_date: '2026-12-14', call_time: '07:00' }).ok).toBe(true);
    expect(parseProjectDetails('video', { shoot_date: '2026-02-30' }).ok).toBe(false);
    expect(parseProjectDetails('video', { shoot_date: '14 Dec' }).ok).toBe(false);
    expect(parseProjectDetails('video', { call_time: '25:00' }).ok).toBe(false);
  });

  it('trims text, drops an empty one and refuses one too long', () => {
    expect(parseProjectDetails('deal', { brand: '  Pulse  ', invoice_note: '   ' })).toEqual({
      ok: true,
      details: { brand: 'Pulse' },
    });
    expect(parseProjectDetails('deal', { brand: 'x'.repeat(81) }).ok).toBe(false);
  });

  it('accepts a contact id only as a real id', () => {
    expect(parseProjectDetails('deal', { contact_person_id: UUID }).ok).toBe(true);
    expect(parseProjectDetails('deal', { contact_person_id: 'abc' }).ok).toBe(false);
  });

  it('treats null as "clear this field"', () => {
    expect(parseProjectDetails('deal', { brand: null })).toEqual({ ok: true, details: { brand: null } });
  });

  it('refuses a body that is not an object', () => {
    expect(parseProjectDetails('song', null).ok).toBe(false);
    expect(parseProjectDetails('song', [1]).ok).toBe(false);
  });
});

describe('mergeProjectDetails', () => {
  it('changes only the fields sent, and null removes one', () => {
    const merged = mergeProjectDetails({ brand: 'Pulse', fee_kobo: 400 }, { fee_kobo: 500, brand: null });
    expect(merged).toEqual({ fee_kobo: 500 });
  });

  it('leaves a field alone when it is not in the change', () => {
    expect(mergeProjectDetails({ bpm: 100 }, {})).toEqual({ bpm: 100 });
  });
});

describe('readProjectDetails', () => {
  it('reads stored details through the same rules, dropping anything bad', () => {
    expect(readProjectDetails('song', { bpm: 114, music_key: 7, junk: 1 })).toEqual({ bpm: 114 });
  });

  it('reads junk as nothing rather than failing the page', () => {
    expect(readProjectDetails('deal', 'nope')).toEqual({});
    expect(readProjectDetails('deal', null)).toEqual({});
  });

  it('keeps a money pair even when paid runs ahead of the fee', () => {
    expect(readProjectDetails('deal', { fee_kobo: 100, paid_kobo: 200 })).toEqual({ fee_kobo: 100, paid_kobo: 200 });
  });
});

describe('video cut links', () => {
  it('keeps an https link and trims it', () => {
    expect(parseProjectDetails('video', { final_url: '  https://frame.io/abc  ' })).toEqual({ ok: true, details: { final_url: 'https://frame.io/abc' } });
  });
  it('refuses a link that is not https', () => {
    for (const bad of ['http://x.com/a', 'javascript:alert(1)', 'frame.io/abc', 'https://']) {
      const r = parseProjectDetails('video', { rough_cut_url: bad });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain('Rough cut link');
    }
  });
  it('clears a link with null', () => {
    expect(parseProjectDetails('video', { vertical_url: null })).toEqual({ ok: true, details: { vertical_url: null } });
  });
});
