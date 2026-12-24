// Adding a show by hand (#1787). New show asks "Where is the show?" in the
// name box, so the answer is the show's name and its venue, as it is when
// Chappi adds one (showDetailsFromChat).

/** The venue field's own limit (lib/projects/details.ts). */
const VENUE_MAX = 120;

/** A typed place as a venue: tidied, and cut to fit, never through an emoji. */
function venueFrom(place: string): string {
  return place
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, VENUE_MAX)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trim();
}

/** The details a show added from the form is saved with. A place too long for
 *  the venue is cut, because a refused venue would take the day with it. */
export function showDetailsFromForm(place: string, showDate: string): Record<string, string> {
  const venue = venueFrom(place);
  return { show_date: showDate, ...(venue ? { venue } : {}) };
}

/** What renaming a show saves. While its name is its venue the two change
 *  together, or a corrected name would leave the old venue on Home and in the
 *  reminders. A venue of its own is left alone. */
export function showRenamePatch(
  show: { title: string; details: Record<string, string | number> },
  title: string
): { title: string; details?: { venue: string } } {
  const venue = venueFrom(title);
  const follows = typeof show.details.venue === 'string' && show.details.venue === venueFrom(show.title);
  return { title, ...(follows && venue ? { details: { venue } } : {}) };
}
