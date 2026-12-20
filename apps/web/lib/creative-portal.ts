// The creative portal (issue #1507): the pure half. Client-safe, no I/O.
//
// Marketing service providers apply and are approved like playlist curators.
// Teams post paid requests for a release, the first approved creative to pick
// one gets it, the team pays to start, and the creative's share goes straight
// to their bank. Founder decisions on #1507: pay at once like curator pitches,
// a 20% Urganize share, six kinds of work, first to pick gets it.
//
// Every rule that decides money or who gets a job lives here, so it is tested
// and the routes stay thin.

import { formatNaira, nairaToKobo } from './money';
import { PITCH_PLATFORM_FEE_BPS, isPitchPaymentsEnabled, splitPitchPrice } from './pitch-payments';
import { detectContactKind, type ContactKind } from './curator-applications';

// ─── kinds of work ───────────────────────────────────────────────────────────

export const CREATIVE_KINDS = ['cover_art', 'content', 'pr', 'video', 'ads', 'influencer'] as const;
export type CreativeKind = (typeof CREATIVE_KINDS)[number];

export const CREATIVE_KIND_LABELS: Record<CreativeKind, string> = {
  cover_art: 'Cover art',
  content: 'Content',
  pr: 'PR',
  video: 'Video',
  ads: 'Ads',
  influencer: 'Influencer',
};

export const isCreativeKind = (value: unknown): value is CreativeKind =>
  typeof value === 'string' && (CREATIVE_KINDS as readonly string[]).includes(value);

/** Known kinds only, each once, in the canonical order. */
export function normalizeKinds(value: unknown): CreativeKind[] {
  const list = Array.isArray(value) ? value : [];
  return CREATIVE_KINDS.filter((kind) => list.includes(kind));
}

// ─── money ───────────────────────────────────────────────────────────────────

/** Urganize's share of every job: the same 20% curators pay on a pitch. */
export const CREATIVE_PLATFORM_FEE_BPS = PITCH_PLATFORM_FEE_BPS;

/**
 * Creative jobs have their own switch (Oyin, 4 Dec 2026). They were first tied
 * to paid pitches, but paid pitches were cut on 16 Oct (URG-319) and that cut
 * is forced in next.config.js, so jobs could never go live. Now they are on
 * wherever pitching is on, and NEXT_PUBLIC_FEATURE_CREATIVE_JOBS=false turns
 * them off. Literal process.env reads so Next inlines them at build time.
 */
export function isCreativeJobsEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_FEATURE_PITCHING === 'true' &&
    process.env.NEXT_PUBLIC_FEATURE_CREATIVE_JOBS !== 'false'
  );
}

/**
 * The bank account routes serve both sides that pay out through Paystack: a
 * curator taking paid pitches and a creative taking jobs. Open when either is.
 */
export function isPayoutSetupEnabled(): boolean {
  return isPitchPaymentsEnabled() || isCreativeJobsEnabled();
}

/** The smallest and largest job a team can post. */
export const CREATIVE_BUDGET_MIN_KOBO = 500_000; // ₦5,000
export const CREATIVE_BUDGET_MAX_KOBO = 500_000_000; // ₦5,000,000

/** The creative's share and the Urganize fee. The share rounds down, so the
 *  two always add up to the budget exactly (the table checks it). */
export function splitCreativeBudget(budgetKobo: number): { creativeShareKobo: number; platformFeeKobo: number } {
  const { curatorShareKobo, platformFeeKobo } = splitPitchPrice(budgetKobo, CREATIVE_PLATFORM_FEE_BPS);
  return { creativeShareKobo: curatorShareKobo, platformFeeKobo };
}

/**
 * What goes to the creative's subaccount on this charge, after taking back what
 * they owe from a missed job. Never negative, and never more than the share.
 */
export function applyRecovery(
  shareKobo: number,
  owedKobo: number
): { recoveryKobo: number; splitShareKobo: number } {
  const share = Math.max(0, Math.round(shareKobo));
  const owed = Math.max(0, Math.round(owedKobo));
  const recoveryKobo = Math.min(share, owed);
  return { recoveryKobo, splitShareKobo: share - recoveryKobo };
}

/**
 * Spread a recovered amount over open recoveries, oldest first. Returns the new
 * recovered total for each row it touched.
 */
export function allocateRecovery(
  amountKobo: number,
  recoveries: Array<{ id: string; owedKobo: number; recoveredKobo: number }>
): Array<{ id: string; recoveredKobo: number; cleared: boolean }> {
  let left = Math.max(0, Math.round(amountKobo));
  const changes: Array<{ id: string; recoveredKobo: number; cleared: boolean }> = [];
  for (const row of recoveries) {
    if (left <= 0) break;
    const open = Math.max(0, row.owedKobo - row.recoveredKobo);
    if (open <= 0) continue;
    const take = Math.min(open, left);
    left -= take;
    const recoveredKobo = row.recoveredKobo + take;
    changes.push({ id: row.id, recoveredKobo, cleared: recoveredKobo >= row.owedKobo });
  }
  return changes;
}

// ─── time ────────────────────────────────────────────────────────────────────

/** A picked request the team has not paid for goes back on the list after this. */
/** Where a team member lands for a creative job: the release's Hire a creative
 *  panel, which also confirms a Paystack payment from `?reference=` on return.
 *  A job with no release goes to Home. */
export function creativeJobPath(releaseId: string | null | undefined): string {
  const id = String(releaseId || '').trim();
  return id ? `/home?release=${encodeURIComponent(id)}&scene=creatives` : '/home';
}

export const CREATIVE_PAY_WINDOW_HOURS = 24;

/** A paid job not delivered this many days after its due date is refunded. */
export const CREATIVE_DELIVERY_GRACE_DAYS = 2;

/** Lagos is UTC+1 all year, so a fixed offset is exact. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** Today's date in Lagos, as YYYY-MM-DD. */
export function lagosToday(now: Date = new Date()): string {
  return new Date(now.getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function payByFrom(pickedAt: Date): string {
  return new Date(pickedAt.getTime() + CREATIVE_PAY_WINDOW_HOURS * 60 * 60 * 1000).toISOString();
}

export function isPayWindowOver(payBy: string | null | undefined, now: Date = new Date()): boolean {
  if (!payBy) return false;
  const at = new Date(payBy).getTime();
  return Number.isFinite(at) && at <= now.getTime();
}

/**
 * The moment a paid job counts as missed: the end of the Lagos day that is
 * CREATIVE_DELIVERY_GRACE_DAYS after the due date.
 */
export function deliveryDeadline(dueOn: string): string {
  const lastDay = addDays(dueOn, CREATIVE_DELIVERY_GRACE_DAYS);
  const [y, m, d] = lastDay.split('-').map(Number);
  // Midnight Lagos at the start of the NEXT day, as a UTC instant.
  return new Date(Date.UTC(y, m - 1, d + 1) - LAGOS_OFFSET_MS).toISOString();
}

export function isDeliveryMissed(dueOn: string, now: Date = new Date()): boolean {
  return new Date(deliveryDeadline(dueOn)).getTime() <= now.getTime();
}

/** "12 Dec", for due dates. */
export function formatDueDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

// ─── references ──────────────────────────────────────────────────────────────

/** Every creative checkout reference starts with this, so the Paystack webhook
 *  routes it on the reference alone, before any other flow reads it. */
export const CREATIVE_REFERENCE_PREFIX = 'urgcreative-';

export function generateCreativeReference(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  const token =
    cryptoApi && typeof cryptoApi.randomUUID === 'function'
      ? cryptoApi.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  return `${CREATIVE_REFERENCE_PREFIX}${token}`;
}

export function isCreativeReference(reference: unknown): reference is string {
  return typeof reference === 'string' && reference.startsWith(CREATIVE_REFERENCE_PREFIX);
}

// ─── links ───────────────────────────────────────────────────────────────────

export const MAX_LINK_LENGTH = 500;

/** https or http only, with a host. Adds https:// when the scheme is missing. */
export function normalizeLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let raw = value.trim();
  if (!raw || raw.length > MAX_LINK_LENGTH) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname || !url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

// ─── the application form ────────────────────────────────────────────────────

export const MAX_CREATIVE_NAME_LENGTH = 80;
export const MAX_CREATIVE_NOTE_LENGTH = 500;
export const MAX_CREATIVE_CONTACT_LENGTH = 120;

export type CreativeApplicationInput = {
  name: string;
  kinds: CreativeKind[];
  workUrl: string;
  minPriceKobo: number;
  contact: string;
  contactKind: ContactKind;
  note: string | null;
};

export type CreativeApplicationField = 'name' | 'kinds' | 'workUrl' | 'minPrice' | 'contact' | 'note';

export type ParsedCreativeApplication =
  | { ok: true; application: CreativeApplicationInput }
  | { ok: false; field: CreativeApplicationField; error: string };

/** Checks the form one field at a time, in the order they show. */
export function parseCreativeApplication(raw: unknown): ParsedCreativeApplication {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (!name) return { ok: false, field: 'name', error: 'Add your name or your brand name.' };
  if (name.length > MAX_CREATIVE_NAME_LENGTH) {
    return { ok: false, field: 'name', error: `Keep your name under ${MAX_CREATIVE_NAME_LENGTH} characters.` };
  }

  const kinds = normalizeKinds(body.kinds);
  if (!kinds.length) return { ok: false, field: 'kinds', error: 'Pick at least one kind of work you do.' };

  const workUrl = normalizeLink(body.workUrl);
  if (!workUrl) return { ok: false, field: 'workUrl', error: 'Paste one link where we can see your work.' };

  const minPriceKobo = nairaToKobo(typeof body.minPrice === 'number' ? body.minPrice : String(body.minPrice ?? ''));
  if (!minPriceKobo || minPriceKobo < CREATIVE_BUDGET_MIN_KOBO || minPriceKobo > CREATIVE_BUDGET_MAX_KOBO) {
    return {
      ok: false,
      field: 'minPrice',
      error: `Add the lowest job you take, between ${formatNaira(CREATIVE_BUDGET_MIN_KOBO)} and ${formatNaira(CREATIVE_BUDGET_MAX_KOBO)}.`,
    };
  }

  const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  const contactKind = detectContactKind(contact);
  if (!contactKind || contact.length > MAX_CREATIVE_CONTACT_LENGTH) {
    return { ok: false, field: 'contact', error: 'Add a WhatsApp number or an email we can reply to.' };
  }

  const noteRaw = typeof body.note === 'string' ? body.note.trim() : '';
  if (noteRaw.length > MAX_CREATIVE_NOTE_LENGTH) {
    return { ok: false, field: 'note', error: `Keep it under ${MAX_CREATIVE_NOTE_LENGTH} characters.` };
  }

  return {
    ok: true,
    application: {
      name,
      kinds,
      workUrl,
      minPriceKobo,
      contact: contactKind === 'email' ? contact.toLowerCase() : contact,
      contactKind,
      note: noteRaw || null,
    },
  };
}

// ─── posting a request ───────────────────────────────────────────────────────

export const MAX_BRIEF_LENGTH = 2000;
export const MIN_BRIEF_LENGTH = 20;
/** How far ahead a due date may be. */
export const MAX_DUE_DAYS_AHEAD = 180;

export type CreativeRequestInput = {
  kind: CreativeKind;
  brief: string;
  budgetKobo: number;
  dueOn: string;
};

export type CreativeRequestField = 'kind' | 'brief' | 'budget' | 'dueOn';

export type ParsedCreativeRequest =
  | { ok: true; request: CreativeRequestInput }
  | { ok: false; field: CreativeRequestField; error: string };

export function parseCreativeRequest(raw: unknown, now: Date = new Date()): ParsedCreativeRequest {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  if (!isCreativeKind(body.kind)) return { ok: false, field: 'kind', error: 'Pick what you need.' };

  const brief = typeof body.brief === 'string' ? body.brief.trim() : '';
  if (brief.length < MIN_BRIEF_LENGTH) {
    return { ok: false, field: 'brief', error: 'Tell them a bit more about what you want.' };
  }
  if (brief.length > MAX_BRIEF_LENGTH) {
    return { ok: false, field: 'brief', error: `Keep the brief under ${MAX_BRIEF_LENGTH} characters.` };
  }

  const budgetKobo = nairaToKobo(typeof body.budget === 'number' ? body.budget : String(body.budget ?? ''));
  if (!budgetKobo || budgetKobo < CREATIVE_BUDGET_MIN_KOBO || budgetKobo > CREATIVE_BUDGET_MAX_KOBO) {
    return {
      ok: false,
      field: 'budget',
      error: `Pick a budget between ${formatNaira(CREATIVE_BUDGET_MIN_KOBO)} and ${formatNaira(CREATIVE_BUDGET_MAX_KOBO)}.`,
    };
  }

  const dueOn = typeof body.dueOn === 'string' ? body.dueOn.trim() : '';
  const today = lagosToday(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(`${dueOn}T00:00:00Z`))) {
    return { ok: false, field: 'dueOn', error: 'Pick the date you need it by.' };
  }
  if (dueOn <= today) {
    return { ok: false, field: 'dueOn', error: 'Pick a date after today.' };
  }
  if (dueOn > addDays(today, MAX_DUE_DAYS_AHEAD)) {
    return { ok: false, field: 'dueOn', error: 'Pick a date in the next 6 months.' };
  }

  return { ok: true, request: { kind: body.kind, brief, budgetKobo, dueOn } };
}

// ─── delivering ──────────────────────────────────────────────────────────────

export const MAX_DELIVERY_LINKS = 10;
export const MAX_DELIVERY_NOTE_LENGTH = 2000;

export type ParsedDelivery =
  | { ok: true; note: string | null; links: string[] }
  | { ok: false; error: string };

export function parseDelivery(raw: unknown): ParsedDelivery {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawLinks = Array.isArray(body.links) ? body.links : [];
  const links: string[] = [];
  for (const item of rawLinks) {
    if (typeof item === 'string' && !item.trim()) continue;
    const link = normalizeLink(item);
    if (!link) return { ok: false, error: 'One of the links does not look right. Check it and try again.' };
    if (!links.includes(link)) links.push(link);
  }
  if (!links.length) return { ok: false, error: 'Add at least one link to the work.' };
  if (links.length > MAX_DELIVERY_LINKS) {
    return { ok: false, error: `Add up to ${MAX_DELIVERY_LINKS} links.` };
  }
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (note.length > MAX_DELIVERY_NOTE_LENGTH) {
    return { ok: false, error: `Keep the note under ${MAX_DELIVERY_NOTE_LENGTH} characters.` };
  }
  return { ok: true, note: note || null, links };
}

export const MAX_CHANGES_NOTE_LENGTH = 1000;

export function parseChangesNote(raw: unknown): { ok: true; note: string } | { ok: false; error: string } {
  const note = typeof raw === 'string' ? raw.trim() : '';
  if (!note) return { ok: false, error: 'Say what you want changed.' };
  if (note.length > MAX_CHANGES_NOTE_LENGTH) {
    return { ok: false, error: `Keep it under ${MAX_CHANGES_NOTE_LENGTH} characters.` };
  }
  return { ok: true, note };
}

// ─── statuses ────────────────────────────────────────────────────────────────

export const CREATIVE_REQUEST_STATUSES = [
  'open',
  'picked',
  'paid',
  'delivered',
  'approved',
  'refunded',
  'cancelled',
] as const;
export type CreativeRequestStatus = (typeof CREATIVE_REQUEST_STATUSES)[number];

export const isCreativeRequestStatus = (value: unknown): value is CreativeRequestStatus =>
  typeof value === 'string' && (CREATIVE_REQUEST_STATUSES as readonly string[]).includes(value);

/** The plain word each side sees for where a request is. */
export const TEAM_STATUS_LABELS: Record<CreativeRequestStatus, string> = {
  open: 'Waiting for a creative',
  picked: 'Picked, pay to start',
  paid: 'Being worked on',
  delivered: 'Delivered',
  approved: 'Approved',
  refunded: 'Refunded',
  cancelled: 'Taken down',
};

export const CREATIVE_STATUS_LABELS: Record<CreativeRequestStatus, string> = {
  open: 'Open',
  picked: 'Waiting for the team to pay',
  paid: 'Paid, start work',
  delivered: 'Delivered',
  approved: 'Approved',
  refunded: 'Refunded to the team',
  cancelled: 'Taken down',
};

/** May the team take this request down? Only before money has moved. */
export const canCancelRequest = (status: CreativeRequestStatus): boolean => status === 'open' || status === 'picked';

/** May the creative deliver? While paid, or again after the team asks for changes. */
export const canDeliver = (status: CreativeRequestStatus): boolean => status === 'paid';

/** May the team approve or ask for changes? Only once it is delivered. */
export const canReview = (status: CreativeRequestStatus): boolean => status === 'delivered';

/** Is a creative still busy with this job (it counts against picking more)? */
export const isActiveJob = (status: CreativeRequestStatus): boolean =>
  status === 'picked' || status === 'paid' || status === 'delivered';

/** A creative can hold this many jobs at once, so one person cannot sweep the list. */
export const MAX_ACTIVE_JOBS_PER_CREATIVE = 5;

/** May a creative pick this request? Checked in the route as well as by the
 *  conditional update, which is what makes first-to-pick real. */
export function pickRefusal(input: {
  requestStatus: CreativeRequestStatus;
  requestKind: CreativeKind;
  creativeKinds: CreativeKind[];
  creativePaused: boolean;
  hasActivePayoutAccount: boolean;
  activeJobs: number;
  isOwnTeam: boolean;
}): string | null {
  if (input.requestStatus !== 'open') return 'Someone picked this first.';
  if (input.creativePaused) return 'Your profile is paused. Ask us to switch it back on.';
  if (!input.creativeKinds.includes(input.requestKind)) return 'This is not a kind of work on your profile.';
  if (input.isOwnTeam) return 'You cannot pick a job your own team posted.';
  if (!input.hasActivePayoutAccount) return 'Add your bank details first, so we can pay you.';
  if (input.activeJobs >= MAX_ACTIVE_JOBS_PER_CREATIVE) {
    return `You have ${MAX_ACTIVE_JOBS_PER_CREATIVE} jobs going. Finish one before you pick another.`;
  }
  return null;
}

// ─── views ───────────────────────────────────────────────────────────────────

/** What a creative sees of a request. Never the release id, the owner or the
 *  workspace: their read path names nothing that leads back into a team. */
export type CreativeRequestView = {
  id: string;
  kind: CreativeKind;
  brief: string;
  budgetKobo: number;
  takeHomeKobo: number;
  dueOn: string;
  status: CreativeRequestStatus;
  releaseTitle: string;
  artistName: string;
  posterName: string;
  createdAt: string;
  isMine: boolean;
  payBy: string | null;
  paidAt: string | null;
  deliveredAt: string | null;
  deliveryNote: string | null;
  deliveryLinks: string[];
  changesNote: string | null;
  approvedAt: string | null;
  refundedAt: string | null;
};

/** What a team sees of its own request. */
export type TeamRequestView = Omit<CreativeRequestView, 'isMine' | 'takeHomeKobo'> & {
  releaseId: string | null;
  creativeName: string;
  creativeWorkUrl: string | null;
  pickedAt: string | null;
};

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const strOrNull = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const links = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

function baseView(row: Record<string, unknown>) {
  const kind = isCreativeKind(row.kind) ? row.kind : 'content';
  const status = isCreativeRequestStatus(row.status) ? row.status : 'open';
  const budgetKobo = Number(row.budget_kobo) || 0;
  return {
    id: str(row.id),
    kind,
    brief: str(row.brief),
    budgetKobo,
    dueOn: str(row.due_on),
    status,
    releaseTitle: str(row.release_title),
    artistName: str(row.artist_name),
    posterName: str(row.poster_name),
    createdAt: str(row.created_at),
    payBy: strOrNull(row.pay_by),
    paidAt: strOrNull(row.paid_at),
    deliveredAt: strOrNull(row.delivered_at),
    deliveryNote: strOrNull(row.delivery_note),
    deliveryLinks: links(row.delivery_links),
    changesNote: strOrNull(row.changes_note),
    approvedAt: strOrNull(row.approved_at),
    refundedAt: strOrNull(row.refunded_at),
  };
}

/** Built field by field: a column added to the table cannot reach a creative. */
export function toCreativeRequestView(row: Record<string, unknown>, viewerUserId: string): CreativeRequestView {
  const base = baseView(row);
  const isMine = Boolean(viewerUserId) && str(row.creative_user_id) === viewerUserId;
  // Somebody else's job shows as taken, never with their delivery or notes.
  if (!isMine && base.status !== 'open') {
    return {
      ...base,
      status: base.status,
      isMine: false,
      takeHomeKobo: splitCreativeBudget(base.budgetKobo).creativeShareKobo,
      payBy: null,
      paidAt: null,
      deliveredAt: null,
      deliveryNote: null,
      deliveryLinks: [],
      changesNote: null,
      approvedAt: null,
      refundedAt: null,
    };
  }
  return { ...base, isMine, takeHomeKobo: splitCreativeBudget(base.budgetKobo).creativeShareKobo };
}

export function toTeamRequestView(
  row: Record<string, unknown>,
  creativeWorkUrl: string | null = null
): TeamRequestView {
  return {
    ...baseView(row),
    releaseId: strOrNull(row.release_id),
    creativeName: str(row.creative_name),
    creativeWorkUrl,
    pickedAt: strOrNull(row.picked_at),
  };
}

/** The columns the two views read. Neither side's route selects more. */
export const CREATIVE_REQUEST_CREATIVE_COLUMNS =
  'id,kind,brief,budget_kobo,due_on,status,release_title,artist_name,poster_name,created_at,creative_user_id,pay_by,paid_at,delivered_at,delivery_note,delivery_links,changes_note,approved_at,refunded_at';

export const CREATIVE_REQUEST_TEAM_COLUMNS = `${CREATIVE_REQUEST_CREATIVE_COLUMNS},release_id,owner_user_id,creative_name,picked_at`;
