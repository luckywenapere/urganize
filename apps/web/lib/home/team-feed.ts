// What your team did (#1613, Oyin approved the mock docs/mocks/home-activity-feed;
// step 4 of docs/notes/2026-12-18-phone-three-tabs-plan.md, #1621).
//
// Pure. Turns what the team did into one line per person, per rollout, per
// day (reviews and playlist adds get a line each): "Tolu finished “Cover art” and 2 more", under it "Lagos Nights · Ayo
// Lane · 2:10 pm". Only today and yesterday, newest first. Your own work is
// left out, and so is anything on a rollout the viewer cannot open (the
// server sends only tasks the viewer can see; a rollout missing from
// `releases` is dropped here too). Days are Lagos days (UTC+1, no DST).

export type TeamFeedRating = 'went_well' | 'went_okay' | 'not_to_plan';

export type TeamFeedEvent =
  | {
      kind: 'finished' | 'commented';
      actorId: string;
      taskId: string;
      /** ISO time. */
      at: string;
    }
  | {
      /** How an activity went (task_outcomes). */
      kind: 'reviewed';
      actorId: string;
      taskId: string;
      rating: TeamFeedRating;
      at: string;
    }
  | {
      /** A curator added the drop's song to a playlist (playlist_pitches). */
      kind: 'playlisted';
      /** Who sent the pitch. */
      actorId: string;
      releaseId: string;
      playlistName: string;
      at: string;
    };

const RATING_WORDS: Record<TeamFeedRating, string> = {
  went_well: 'went well',
  went_okay: 'went okay',
  not_to_plan: 'did not go to plan',
};

export type TeamFeedInput = {
  viewerId: string;
  /** Lagos day, YYYY-MM-DD. */
  today: string;
  events: TeamFeedEvent[];
  tasks: Record<string, { title: string; releaseId: string | null }>;
  releases: { id: string; title: string; artistName: string; releaseDate: string | null }[];
  /** Full names by user id. */
  people: Record<string, string>;
};

export type TeamFeedLine = {
  id: string;
  personId: string | null;
  person: string | null;
  text: string;
  sub: string;
  /** The newest activity in the line, to open it. */
  taskId: string | null;
  releaseId: string;
};

export type TeamFeedDay = { day: 'Today' | 'Yesterday'; lines: TeamFeedLine[] };

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

function lagos(at: string): { day: string; time: string; ms: number } | null {
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) return null;
  const local = new Date(ms + LAGOS_OFFSET_MS);
  const hours = local.getUTCHours();
  const minutes = String(local.getUTCMinutes()).padStart(2, '0');
  const time = `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
  return { day: local.toISOString().slice(0, 10), time, ms };
}

function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

const firstName = (name: string | undefined): string => String(name ?? '').trim().split(/\s+/)[0] || 'Someone';

/** Pretty quotes for a title in a line. */
const quoted = (title: string) => `“${title}”`;

export function buildTeamFeed(input: TeamFeedInput): TeamFeedDay[] {
  const yesterday = dayBefore(input.today);
  const days: Record<string, 'Today' | 'Yesterday'> = { [input.today]: 'Today', [yesterday]: 'Yesterday' };
  const releases = new Map(input.releases.map((release) => [release.id, release]));

  type Group = { key: string; kind: 'finished' | 'commented'; actorId: string; releaseId: string; day: string; items: { taskId: string; ms: number; time: string }[] };
  const groups = new Map<string, Group>();
  // Reviews and playlist adds are news on their own: one line each.
  const single: { day: string; ms: number; line: TeamFeedLine }[] = [];
  for (const event of input.events) {
    if (event.actorId === input.viewerId) continue;
    if (event.kind === 'playlisted' || event.kind === 'reviewed') {
      const releaseId = event.kind === 'playlisted' ? event.releaseId : input.tasks[event.taskId]?.releaseId;
      const release = releaseId ? releases.get(releaseId) : undefined;
      const when = lagos(event.at);
      if (!release || !when || !days[when.day]) continue;
      const person = firstName(input.people[event.actorId]);
      const line: TeamFeedLine =
        event.kind === 'playlisted'
          ? {
              id: `playlisted:${event.actorId}:${release.id}:${event.playlistName}:${event.at}`,
              personId: event.actorId,
              person,
              text: `${person} got ${quoted(release.title)} on a playlist`,
              sub: [`${event.playlistName} playlist`, release.artistName, when.time].filter(Boolean).join(' · '),
              taskId: null,
              releaseId: release.id,
            }
          : {
              id: `reviewed:${event.actorId}:${event.taskId}`,
              personId: event.actorId,
              person,
              text: `${person} said ${quoted(input.tasks[event.taskId].title)} ${RATING_WORDS[event.rating]}`,
              sub: [release.title, release.artistName, when.time].filter(Boolean).join(' · '),
              taskId: event.taskId,
              releaseId: release.id,
            };
      single.push({ day: when.day, ms: when.ms, line });
      continue;
    }
    const task = input.tasks[event.taskId];
    if (!task?.releaseId || !releases.has(task.releaseId)) continue;
    const when = lagos(event.at);
    if (!when || !days[when.day]) continue;
    // Comments group per activity, finishing per rollout.
    const scope = event.kind === 'commented' ? event.taskId : task.releaseId;
    const key = `${event.kind}:${event.actorId}:${scope}:${when.day}`;
    const group = groups.get(key) ?? { key, kind: event.kind, actorId: event.actorId, releaseId: task.releaseId, day: when.day, items: [] };
    if (!group.items.some((item) => item.taskId === event.taskId)) group.items.push({ taskId: event.taskId, ms: when.ms, time: when.time });
    else {
      const item = group.items.find((entry) => entry.taskId === event.taskId)!;
      if (when.ms > item.ms) Object.assign(item, { ms: when.ms, time: when.time });
    }
    groups.set(key, group);
  }

  const byDay = new Map<string, { ms: number; line: TeamFeedLine }[]>();
  for (const entry of single) {
    const list = byDay.get(entry.day) ?? [];
    list.push({ ms: entry.ms, line: entry.line });
    byDay.set(entry.day, list);
  }
  for (const group of groups.values()) {
    group.items.sort((a, b) => b.ms - a.ms);
    const newest = group.items[0];
    const release = releases.get(group.releaseId)!;
    const person = firstName(input.people[group.actorId]);
    const title = quoted(input.tasks[newest.taskId].title);
    const more = group.items.length - 1;
    const text =
      group.kind === 'finished'
        ? `${person} finished ${title}${more > 0 ? ` and ${more} more` : ''}`
        : `${person} commented on ${title}`;
    const sub = [release.title, release.artistName, newest.time].filter(Boolean).join(' · ');
    const list = byDay.get(group.day) ?? [];
    list.push({
      ms: newest.ms,
      line: {
        id: group.key,
        personId: group.actorId,
        person,
        text,
        sub,
        taskId: newest.taskId,
        releaseId: group.releaseId,
      },
    });
    byDay.set(group.day, list);
  }

  const feed: TeamFeedDay[] = [];
  for (const day of [input.today, yesterday]) {
    const lines = (byDay.get(day) ?? []).sort((a, b) => b.ms - a.ms).map((entry) => entry.line);
    // A song that came out that day is news for the whole team.
    for (const release of input.releases) {
      if (release.releaseDate?.slice(0, 10) !== day) continue;
      lines.push({
        id: `out:${release.id}:${day}`,
        personId: null,
        person: null,
        text: `${release.title} came out`,
        sub: release.artistName,
        taskId: null,
        releaseId: release.id,
      });
    }
    if (lines.length) feed.push({ day: days[day], lines });
  }
  return feed;
}

/** The extra the task update log carries so "finished" is exact (#1621):
 *  the new status, only when the update changed it. */
export function finishedStatusOf(updates: Record<string, unknown>): { status?: string } {
  return typeof updates.status === 'string' ? { status: updates.status } : {};
}
