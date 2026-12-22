// Shows from chat (#1650, mock screen 4). When someone mentions a show,
// Chappi proposes add_show; the card asks "Add Hard Rock, Sun 27 Dec, to your
// shows?" with Yes and Not yet, and nothing is added until they tap Yes.
// Yes creates the show project with its day, which builds the prep plan.

import { projectHref } from '@/lib/artist-page';
import { lagosToday } from '@/lib/next-records';
import { createRecord, isReadOnlyOnTeam, updateRecord } from '@/lib/next-records-server';
import { parseShowFromChat, showCardText, showDetailsFromChat, type ShowFromChat } from '@/lib/shows/chat';
import { showDayLabel } from '@/lib/shows/questions';
import { argString, fail, type ChappiTool, type ChappiToolContext } from './shared';

type Artist = { workspaceId: string; id: string; name: string };
type Prepared = { ok: true; artist: Artist; onlyArtist: boolean; show: ShowFromChat } | { ok: false; error: string };

/** Every artist the caller may add a show for: projects are artist-wide, so a
 *  member limited to chosen rollouts gets none, and an artist-scoped member
 *  gets only their own. */
async function reachableArtists(ctx: ChappiToolContext): Promise<Artist[]> {
  const out: Artist[] = [];
  for (const workspaceId of ctx.workspaceIds) {
    if (ctx.releaseScopeByWorkspaceId[workspaceId]) continue;
    let query = ctx.adminClient.from('artists').select('id,name').eq('workspace_id', workspaceId).order('created_at');
    const scoped = ctx.artistScopeByWorkspaceId[workspaceId];
    if (scoped) query = query.eq('id', scoped);
    const { data } = await query;
    for (const row of (data ?? []) as Array<{ id: string; name: string }>) {
      out.push({ workspaceId, id: String(row.id), name: String(row.name) });
    }
  }
  return out;
}

/** Read-only: the card and the Yes both run it, so they cannot disagree. */
async function prepare(ctx: ChappiToolContext, args: Record<string, unknown>): Promise<Prepared> {
  const parsed = parseShowFromChat(args, lagosToday());
  if (!parsed.ok) return parsed;

  const artists = await reachableArtists(ctx);
  if (artists.length === 0) return { ok: false, error: 'There is no artist to add a show for yet.' };
  const artistId = argString(args, 'artistId');
  let artist: Artist | undefined;
  if (artistId) {
    artist = artists.find((a) => a.id === artistId);
    if (!artist) return { ok: false, error: 'That artist was not found. Call list_artists for the right id.' };
  } else if (artists.length === 1) {
    artist = artists[0];
  } else {
    return {
      ok: false,
      error: `More than one artist: ${artists.map((a) => `${a.name} (artistId ${a.id})`).join('; ')}. Ask whose show it is, then pass artistId.`,
    };
  }

  if (await isReadOnlyOnTeam(ctx.adminClient, artist.workspaceId, ctx.user.id)) {
    return { ok: false, error: 'Your role on this team is view-only, so a show cannot be added.' };
  }

  // The same artist, the same day, already on their shows: say so, never add twice.
  const { data: existing } = await ctx.adminClient
    .from('projects')
    .select('id,title')
    .eq('workspace_id', artist.workspaceId)
    .eq('artist_id', artist.id)
    .eq('type', 'show')
    .in('status', ['idea', 'making'])
    .eq('details->>show_date', parsed.value.showDate)
    .limit(1);
  const twin = (existing ?? [])[0] as { id: string; title: string } | undefined;
  if (twin) {
    return {
      ok: false,
      error: `${artist.name} already has a show on ${showDayLabel(parsed.value.showDate)} (${twin.title}). It is at ${projectHref(artist.id, twin.id)}.`,
    };
  }

  const sameTeam = artists.filter((a) => a.workspaceId === artist.workspaceId);
  return { ok: true, artist, onlyArtist: sameTeam.length === 1, show: parsed.value };
}

export const SHOW_TOOLS: ChappiTool[] = [
  {
    name: 'add_show',
    kind: 'mutate',
    level: 'confirm',
    description:
      'Propose adding a show the user mentioned to the artist\'s shows. Shows a card ("Add Hard Rock, Sun 27 Dec, to your shows?") with Yes and Not yet; nothing is added until they tap Yes. Yes creates the show and Chappi plans the prep back from its day. Needs venue and showDate (YYYY-MM-DD, worked out from what they said and today\'s date); showTime (HH:MM, 24-hour) and setMinutes only if they said them. Pass artistId when the team has more than one artist.',
    inputSchema: {
      type: 'object',
      properties: {
        venue: { type: 'string', description: 'Where the show is, as they said it, for example "Hard Rock, Lagos".' },
        showDate: { type: 'string', description: 'The day, YYYY-MM-DD.' },
        showTime: { type: 'string', description: 'Set time, HH:MM 24-hour. Only if they said it.' },
        setMinutes: { type: 'number', description: 'Set length in minutes. Only if they said it.' },
        artistId: { type: 'string' },
      },
      required: ['venue', 'showDate'],
    },
    confirm: async (ctx, args) => {
      const prepared = await prepare(ctx, args);
      if (!prepared.ok) return { ok: false, summary: prepared.error };
      return {
        ok: true,
        ...showCardText(prepared.show, { name: prepared.artist.name, onlyArtist: prepared.onlyArtist }),
        // The Yes replays these, with the artist the card was about.
        args: { ...args, artistId: prepared.artist.id },
      };
    },
    execute: async (ctx, args) => {
      const prepared = await prepare(ctx, args);
      if (!prepared.ok) return fail(prepared.error);
      const { artist, show } = prepared;
      const created = await createRecord(ctx.adminClient, {
        workspaceId: artist.workspaceId,
        artistId: artist.id,
        userId: ctx.user.id,
        title: show.venue,
        kind: null,
        idea: '',
        status: 'idea',
        type: 'show',
      });
      if (!created.ok) return fail(created.error);
      const href = projectHref(artist.id, created.value.id);
      const saved = await updateRecord(
        ctx.adminClient,
        artist.workspaceId,
        created.value.id,
        { details: showDetailsFromChat(show) },
        ctx.user.id
      );
      if (!saved.ok) {
        return {
          ok: true,
          summary: `Added ${show.venue} to ${artist.name}'s shows, but its day did not save. Open it and set the day: ${href}`,
          data: { projectId: created.value.id, href },
        };
      }
      return {
        ok: true,
        summary: `Added ${show.venue}, ${showDayLabel(show.showDate)}, to ${artist.name}'s shows. The prep plan is on the show: ${href}`,
        data: { projectId: created.value.id, artistId: artist.id, showDate: show.showDate, href },
      };
    },
  },
];
