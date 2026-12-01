/**
 * The team side of feedback links, the browser half (#1460): one place for
 * every call, so the screens never build a URL or a header themselves.
 */

import { supabase } from '@/lib/supabase/client';
import type { FeedbackAccess, FeedbackAudience, TrackReport } from './rules';

export type ProjectSummary = {
  id: string;
  title: string;
  access: FeedbackAccess;
  coverUrl: string | null;
  trackCount: number;
  feedbackTimes: string[];
  createdAt: string;
};

export type ProjectTrack = {
  id: string;
  title: string;
  bpm: number | null;
  musicKey: string | null;
  hookSeconds: number | null;
  version: { id: string; number: number; durationSeconds: number | null; fileName: string | null; createdAt: string } | null;
  versionCount: number;
  listened: number;
  answered: number;
  wouldReplay: number;
  fire: number;
};

export type ProjectInvite = {
  id: string;
  token: string;
  audience: FeedbackAudience;
  name: string;
  createdAt: string;
  firstOpenedAt: string | null;
  revokedAt: string | null;
  listened: boolean;
  responded: boolean;
};

export type ProjectDetail = {
  canWrite: boolean;
  project: {
    id: string;
    title: string;
    artistId: string;
    artistName: string;
    coverUrl: string | null;
    access: FeedbackAccess;
    groupAudience: FeedbackAudience;
    groupToken: string | null;
    groupListeners: number;
  };
  tracks: ProjectTrack[];
  invites: ProjectInvite[];
};

export type SaidEntry = {
  id: string;
  who: string;
  audience: string;
  named: boolean;
  wouldReplay: boolean | null;
  chips: string[];
  comment: string | null;
  voice: { seconds: number | null; atSeconds: number | null; transcript: string | null; status: string | null } | null;
  versionNumber: number | null;
  at: string;
};

export type TrackFeedback = {
  project: { id: string; title: string; artistId: string; artistName: string };
  track: { id: string; title: string; durationSeconds: number | null; hookSeconds: number | null };
  versions: Array<{ id: string; number: number; fileName: string | null; createdAt: string; durationSeconds: number | null }>;
  report: TrackReport;
  said: SaidEntry[];
  summary: string | null;
  summaryStale: boolean;
};

export async function feedbackToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || '';
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await feedbackToken();
  const response = await fetch(`/api/feedback${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

export const feedbackApi = {
  list: (artistId: string) =>
    call<{ projects: ProjectSummary[] }>(`/projects?artistId=${encodeURIComponent(artistId)}`).then((d) => d.projects),
  create: (artistId: string, title: string) =>
    call<{ project: { id: string } }>('/projects', { method: 'POST', body: { artistId, title } }).then((d) => d.project.id),
  detail: (projectId: string) => call<ProjectDetail>(`/projects/${projectId}`),
  update: (projectId: string, body: Partial<{ title: string; access: FeedbackAccess; groupAudience: FeedbackAudience; coverPath: string | null }>) =>
    call<{ ok: true }>(`/projects/${projectId}`, { method: 'PATCH', body }),
  remove: (projectId: string) => call<{ ok: true }>(`/projects/${projectId}`, { method: 'DELETE' }),
  updateTrack: (
    projectId: string,
    trackId: string,
    body: Partial<{ title: string; bpm: number | null; musicKey: string | null; hook: string | null; position: number }>
  ) => call<{ ok: true }>(`/projects/${projectId}/tracks/${trackId}`, { method: 'PATCH', body }),
  removeTrack: (projectId: string, trackId: string) =>
    call<{ ok: true }>(`/projects/${projectId}/tracks/${trackId}`, { method: 'DELETE' }),
  audioUrl: (projectId: string, trackId: string, version?: number) =>
    call<{ url: string }>(`/projects/${projectId}/tracks/${trackId}/audio${version ? `?version=${version}` : ''}`).then((d) => d.url),
  feedback: (projectId: string, trackId: string) => call<TrackFeedback>(`/projects/${projectId}/tracks/${trackId}/report`),
  summarize: (projectId: string, trackId: string) =>
    call<{ summary: string | null }>(`/projects/${projectId}/tracks/${trackId}/report`, { method: 'POST' }).then((d) => d.summary),
  voiceUrl: (projectId: string, responseId: string) =>
    call<{ url: string }>(`/projects/${projectId}/voice/${responseId}`).then((d) => d.url),
  invite: (projectId: string, body: { name: string; audience: FeedbackAudience; contact?: string }) =>
    call<{ invite: { id: string; token: string; name: string; audience: FeedbackAudience } }>(`/projects/${projectId}/invites`, {
      method: 'POST',
      body,
    }).then((d) => d.invite),
  revoke: (projectId: string, inviteId: string) => call<{ ok: true }>(`/projects/${projectId}/invites/${inviteId}`, { method: 'DELETE' }),
  newGroupLink: (projectId: string) => call<{ groupToken: string }>(`/projects/${projectId}/group-link`, { method: 'POST' }).then((d) => d.groupToken),
};

export { countNewSince, inviteMessage, listenUrl } from './share';
