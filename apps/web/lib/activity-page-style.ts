// The activity page's card (#1446): the same cream card the rollout list sits
// in (rounded-xl, the default stroke, the surface fill), on the wallpaper.
// Shared by the page and its skeleton so the two cannot drift.

export const ACTIVITY_PAGE_CARD_CLASS =
  'overflow-hidden rounded-xl border border-stroke-default bg-bg-surface shadow-sm';

/** The padding TaskDetailView's phone layout expects (its sticky bar's
 *  negative margins match p-5 / sm:p-6); the computer layout brings its own. */
export const ACTIVITY_PAGE_INNER_CLASS = 'flex min-w-0 flex-col p-5 sm:p-6 lg:p-0';
