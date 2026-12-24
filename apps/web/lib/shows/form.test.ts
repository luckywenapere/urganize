import { describe, expect, it } from 'vitest';
import { parseProjectDetails } from '../projects/details';
import { showDetailsFromForm, showRenamePatch } from './form';

describe('showDetailsFromForm', () => {
  it('saves the place typed in the form as the venue', () => {
    expect(showDetailsFromForm('  Hard   Rock, Lagos ', '2027-01-09')).toEqual({ show_date: '2027-01-09', venue: 'Hard Rock, Lagos' });
  });

  it('leaves the venue out when no place was typed', () => {
    expect(showDetailsFromForm('   ', '2027-01-09')).toEqual({ show_date: '2027-01-09' });
  });

  // The name box takes 140 characters and a venue 120. A venue that is too long
  // is refused together with the day, so the show would lose both.
  it('is never refused for a long place, emoji included', () => {
    for (const place of ['Ọ'.repeat(140), `${'a'.repeat(119)}🎤 stage`]) {
      const details = showDetailsFromForm(place, '2027-01-09');
      expect(parseProjectDetails('show', details)).toEqual({ ok: true, details });
      expect(details.venue).not.toMatch(/[\uD800-\uDBFF]$/);
    }
  });
});

describe('showRenamePatch', () => {
  it('changes the venue with the name while they are the same', () => {
    const show = { title: 'Hard  Rok', details: { show_date: '2027-01-09', venue: 'Hard Rok' } };
    expect(showRenamePatch(show, 'Hard Rock')).toEqual({ title: 'Hard Rock', details: { venue: 'Hard Rock' } });
  });

  it('leaves a different venue, or none, alone', () => {
    expect(showRenamePatch({ title: 'Detty December', details: { venue: 'Eko Hotel' } }, 'Detty Dec')).toEqual({ title: 'Detty Dec' });
    expect(showRenamePatch({ title: 'Untitled', details: {} }, 'Hard Rock')).toEqual({ title: 'Hard Rock' });
  });
});
