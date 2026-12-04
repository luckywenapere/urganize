// Known genres and languages for the release details (Linear URG-6).
//
// The values are plain names because that is what the stores take and what
// TRM is sent today ("Afrobeats", "English"). A value already saved that is not
// on these lists (typed before the dropdowns, or filled in by genre
// prediction) is kept and shown first, so opening the form never wipes it.

export const MUSIC_GENRES = [
  'Afrobeats',
  'Afropop',
  'Afro-fusion',
  'Afro House',
  'Alté',
  'Amapiano',
  'Highlife',
  'Fuji',
  'Jùjú',
  'Gqom',
  'Bongo Flava',
  'Hip-Hop/Rap',
  'R&B/Soul',
  'Pop',
  'Dancehall',
  'Reggae',
  'Gospel',
  'Christian & Gospel',
  'Electronic',
  'House',
  'Dance',
  'Drill',
  'Trap',
  'Alternative',
  'Indie',
  'Rock',
  'Metal',
  'Punk',
  'Jazz',
  'Blues',
  'Funk',
  'Soul',
  'Country',
  'Folk',
  'Latin',
  'Reggaeton',
  'K-Pop',
  'World',
  'Classical',
  'Soundtrack',
  'Instrumental',
  'Lo-fi',
  'Ambient',
  'Spoken Word',
  "Children's Music",
] as const;

export const MUSIC_LANGUAGES = [
  'English',
  'Nigerian Pidgin',
  'Yoruba',
  'Igbo',
  'Hausa',
  'Twi',
  'Ewe',
  'Ga',
  'Swahili',
  'Zulu',
  'Xhosa',
  'Afrikaans',
  'Amharic',
  'Lingala',
  'Wolof',
  'Somali',
  'Shona',
  'French',
  'Portuguese',
  'Spanish',
  'Arabic',
  'German',
  'Italian',
  'Dutch',
  'Hindi',
  'Korean',
  'Japanese',
  'Mandarin Chinese',
  'Instrumental (no lyrics)',
] as const;

/**
 * The options a dropdown shows for a stored value, and which one is selected.
 * A value that matches a known option in any letter case selects the known
 * spelling; a value that matches nothing is kept as an extra first option.
 */
export function dropdownChoices(options: readonly string[], value: string): { options: string[]; selected: string } {
  const trimmed = value.trim();
  if (!trimmed) return { options: [...options], selected: '' };
  const known = options.find((o) => o.toLowerCase() === trimmed.toLowerCase());
  if (known) return { options: [...options], selected: known };
  return { options: [trimmed, ...options], selected: trimmed };
}
