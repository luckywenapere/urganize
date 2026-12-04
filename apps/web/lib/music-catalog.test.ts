import { describe, expect, it } from 'vitest';
import { MUSIC_GENRES, MUSIC_LANGUAGES, dropdownChoices } from './music-catalog';

describe('music catalog lists', () => {
  it('has no duplicates, in any letter case', () => {
    for (const list of [MUSIC_GENRES, MUSIC_LANGUAGES]) {
      const lower = list.map((v) => v.toLowerCase());
      expect(new Set(lower).size).toBe(list.length);
    }
  });

  it('includes the values the TRM tests send', () => {
    expect(MUSIC_GENRES).toContain('Afrobeats');
    expect(MUSIC_GENRES).toContain('Afropop');
    expect(MUSIC_LANGUAGES).toContain('English');
  });
});

describe('dropdownChoices', () => {
  const list = ['Afrobeats', 'Pop'] as const;

  it('selects nothing for an empty value', () => {
    expect(dropdownChoices(list, '  ')).toEqual({ options: ['Afrobeats', 'Pop'], selected: '' });
  });

  it('selects the known spelling for a case-different match', () => {
    expect(dropdownChoices(list, 'afrobeats')).toEqual({ options: ['Afrobeats', 'Pop'], selected: 'Afrobeats' });
  });

  it('keeps an unknown saved value as the first option', () => {
    expect(dropdownChoices(list, 'Street Hop')).toEqual({ options: ['Street Hop', 'Afrobeats', 'Pop'], selected: 'Street Hop' });
  });
});
