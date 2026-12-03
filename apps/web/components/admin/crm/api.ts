'use client';

import { supabase } from '@/lib/supabase/client';
import type { CrmAnswer } from '@/lib/crm/ask';
import type { PlanItem } from '@/lib/crm/plan';
import type { CrmKind, CrmSource, CrmStage, LeadType } from '@/lib/crm/stages';
import type { HealthLevel } from '@/lib/crm/health';
import type { RoundSettings } from '@/lib/crm/views';

// The CRM pages' one way to call /api/admin/crm/* (#1485). Carries the session
// token and turns a 401/403 into { forbidden: true } so a page can send a
// non-admin home.

export type CrmResponse<T> = { ok: true; data: T } | { ok: false; forbidden: boolean; error: string };

export async function crmRequest<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown } = {}
): Promise<CrmResponse<T>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, forbidden: true, error: 'Signed out.' };
    const response = await fetch(path, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (response.status === 401 || response.status === 403) return { ok: false, forbidden: true, error: payload.error || 'Not allowed.' };
    if (!response.ok) return { ok: false, forbidden: false, error: payload.error || 'Something went wrong.' };
    return { ok: true, data: payload };
  } catch {
    return { ok: false, forbidden: false, error: 'Could not reach the server.' };
  }
}

/** Downloads a file the API sends back (the export), with the session token. */
export async function crmDownload(path: string, fallbackName: string): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return 'Signed out.';
    const response = await fetch(path, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!response.ok) return 'Could not download it.';
    const blob = await response.blob();
    const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') || '')?.[1] || fallbackName;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return null;
  } catch {
    return 'Could not download it.';
  }
}

export type Teammate = { userId: string; name: string };

export type Person = {
  id: string;
  name: string;
  kind: CrmKind;
  stage: CrmStage;
  leadType: LeadType | null;
  source: CrmSource | null;
  sourceDetail: string | null;
  introducedByPersonId: string | null;
  companyId: string | null;
  company: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  metAt: string | null;
  ownerUserId: string | null;
  amountUsd: number | null;
  closedReason: string | null;
  closedNote: string | null;
  summary: string | null;
  lastNoteAt: string | null;
  linkedWorkspaceId: string | null;
  linkedTeamName: string | null;
  linkedTeamState: string | null;
  createdAt: string;
};

export type Followup = {
  id: string;
  personId: string;
  title: string;
  dueOn: string;
  dueTime: string | null;
  assigneeUserId: string;
  doneAt: string | null;
};

export type Note = { id: string; personId?: string; authorUserId: string | null; source: string; body: string; createdAt: string };

export type RecentSave = {
  id: string;
  authorUserId: string;
  source: string;
  headline: string;
  createdAt: string;
  people: Array<{ id: string; name: string | null }>;
};

export type Overview = {
  me: string;
  team: Teammate[];
  today: string;
  people: Person[];
  followups: Followup[];
  recent: RecentSave[];
  toCheck: number;
  round: RoundSettings;
  ngnPerUsd: number | null;
  rateUpdatedAt: string | null;
};

export type OptionPerson = { id: string; name: string; company: string | null; kind: CrmKind; stage: CrmStage; ownerUserId: string | null; lastNoteAt: string | null };

export type SavedSummary = {
  saveId: string;
  headline: string;
  authorUserId: string;
  people: Array<{
    id: string;
    name: string;
    created: boolean;
    company: string | null;
    kind: CrmKind;
    leadType: LeadType | null;
    source: CrmSource | null;
    introducedBy: string | null;
    stage: CrmStage;
    followup: { title: string; dueOn: string; dueTime: string | null; assigneeUserId: string } | null;
  }>;
};

export type TeamHealthRow = {
  personId: string;
  name: string;
  ownerUserId: string | null;
  teamName: string | null;
  plan: string | null;
  planLabel: string | null;
  monthlyNaira: number | null;
  lastActiveAt: string | null;
  releasesThisMonth: number;
  renewsAt: string | null;
  health: { level: HealthLevel; why: string | null; quietDays: number | null; renewsInDays: number | null };
};

export type WeekMoveRow = { personId: string; name: string; ownerUserId: string | null; from: CrmStage; to: CrmStage; at: string; forward: boolean };

export type WeekView = {
  start: string;
  end: string;
  current: {
    newLeads: number;
    bySource: Array<{ source: CrmSource | null; count: number }>;
    forward: number;
    back: number;
    moves: WeekMoveRow[];
    trialsStarted: number;
    becamePaying: string[];
    lost: Array<{ personId: string; reason: string | null }>;
  };
  previous: { newLeads: number; forward: number; back: number; trialsStarted: number; becamePaying: string[]; lost: Array<{ personId: string; reason: string | null }> };
  quietCount: number;
  quiet: Array<{ personId: string; name: string; stage: CrmStage; days: number; ownerUserId: string | null }>;
  funnel: Array<{ stage: CrmStage; open: number; medianDays: number | null }>;
  drop: { from: CrmStage; to: CrmStage; reached: number; movedOn: number } | null;
  payingBySource: Array<{ source: CrmSource | null; count: number }>;
  becamePayingNaira: number;
  movesSince: string | null;
};

export type AppUserPreview = { add: number; link: number; paying: number; trial: number; stopped: number; neverPaid: number };

export type BoxResult =
  | { status: 'saved'; save: SavedSummary }
  | { status: 'review'; mode: 'note' | 'chat' | 'email' | 'question'; messageCount: number; items: PlanItem[]; options: Record<string, OptionPerson> }
  | { status: 'check'; reason: 'no_name' | 'newsletter' | 'ai_down'; inboxId: string }
  | { status: 'answer'; answer: CrmAnswer; people: OptionPerson[]; byAi: boolean };
