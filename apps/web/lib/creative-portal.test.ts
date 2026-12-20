import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CREATIVE_BUDGET_MIN_KOBO,
  CREATIVE_KINDS,
  MAX_ACTIVE_JOBS_PER_CREATIVE,
  allocateRecovery,
  creativeJobPath,
  applyRecovery,
  deliveryDeadline,
  generateCreativeReference,
  isCreativeJobsEnabled,
  isCreativeReference,
  isDeliveryMissed,
  isPayWindowOver,
  isPayoutSetupEnabled,
  lagosToday,
  normalizeKinds,
  normalizeLink,
  parseCreativeApplication,
  parseCreativeRequest,
  parseDelivery,
  payByFrom,
  pickRefusal,
  splitCreativeBudget,
  toCreativeRequestView,
  toTeamRequestView,
} from './creative-portal';
import { isPitchPaymentReference } from './pitch-payments';

describe('splitCreativeBudget', () => {
  it('keeps 20% for Urganize and adds back up to the budget', () => {
    expect(splitCreativeBudget(6_000_000)).toEqual({ creativeShareKobo: 4_800_000, platformFeeKobo: 1_200_000 });
  });

  it('rounds the share down so the two always add up', () => {
    const { creativeShareKobo, platformFeeKobo } = splitCreativeBudget(500_001);
    expect(creativeShareKobo + platformFeeKobo).toBe(500_001);
    expect(creativeShareKobo).toBe(400_000);
  });
});

describe('applyRecovery', () => {
  it('takes what is owed off the share', () => {
    expect(applyRecovery(400_000, 150_000)).toEqual({ recoveryKobo: 150_000, splitShareKobo: 250_000 });
  });

  it('never takes more than the share', () => {
    expect(applyRecovery(400_000, 900_000)).toEqual({ recoveryKobo: 400_000, splitShareKobo: 0 });
  });

  it('takes nothing when nothing is owed', () => {
    expect(applyRecovery(400_000, 0)).toEqual({ recoveryKobo: 0, splitShareKobo: 400_000 });
  });
});

describe('allocateRecovery', () => {
  it('clears the oldest debt first', () => {
    const result = allocateRecovery(300, [
      { id: 'a', owedKobo: 200, recoveredKobo: 0 },
      { id: 'b', owedKobo: 500, recoveredKobo: 0 },
    ]);
    expect(result).toEqual([
      { id: 'a', recoveredKobo: 200, cleared: true },
      { id: 'b', recoveredKobo: 100, cleared: false },
    ]);
  });

  it('skips a row already paid off and stops when the money runs out', () => {
    const result = allocateRecovery(50, [
      { id: 'a', owedKobo: 200, recoveredKobo: 200 },
      { id: 'b', owedKobo: 500, recoveredKobo: 100 },
      { id: 'c', owedKobo: 500, recoveredKobo: 0 },
    ]);
    expect(result).toEqual([{ id: 'b', recoveredKobo: 150, cleared: false }]);
  });
});

describe('time', () => {
  it('reads today in Lagos, not UTC', () => {
    expect(lagosToday(new Date('2026-12-03T23:30:00Z'))).toBe('2026-12-04');
    expect(lagosToday(new Date('2026-12-03T22:30:00Z'))).toBe('2026-12-03');
  });

  it('gives the team 24 hours to pay', () => {
    const pickedAt = new Date('2026-12-03T10:00:00Z');
    const payBy = payByFrom(pickedAt);
    expect(payBy).toBe('2026-12-04T10:00:00.000Z');
    expect(isPayWindowOver(payBy, new Date('2026-12-04T09:59:00Z'))).toBe(false);
    expect(isPayWindowOver(payBy, new Date('2026-12-04T10:00:00Z'))).toBe(true);
    expect(isPayWindowOver(null)).toBe(false);
  });

  it('counts a job missed at the end of the Lagos day two days after it was due', () => {
    expect(deliveryDeadline('2026-12-12')).toBe('2026-12-14T23:00:00.000Z');
    expect(isDeliveryMissed('2026-12-12', new Date('2026-12-14T22:59:00Z'))).toBe(false);
    expect(isDeliveryMissed('2026-12-12', new Date('2026-12-14T23:00:00Z'))).toBe(true);
  });
});

describe('references', () => {
  it('are recognised by their own prefix and never as a pitch', () => {
    const reference = generateCreativeReference();
    expect(isCreativeReference(reference)).toBe(true);
    expect(isPitchPaymentReference(reference)).toBe(false);
    expect(isCreativeReference('urgpitch-abc')).toBe(false);
  });
});

describe('normalizeKinds and links', () => {
  it('keeps known kinds once, in order', () => {
    expect(normalizeKinds(['pr', 'cover_art', 'pr', 'nope'])).toEqual(['cover_art', 'pr']);
    expect(normalizeKinds('pr')).toEqual([]);
  });

  it('adds https and refuses other schemes', () => {
    expect(normalizeLink('instagram.com/tolu.makes')).toBe('https://instagram.com/tolu.makes');
    expect(normalizeLink('javascript:alert(1)')).toBeNull();
    expect(normalizeLink('ftp://files.example.com/a')).toBeNull();
    expect(normalizeLink('nothost')).toBeNull();
  });
});

describe('parseCreativeApplication', () => {
  const good = {
    name: 'Tolu Makes',
    kinds: ['cover_art', 'content'],
    workUrl: 'instagram.com/tolu.makes',
    minPrice: '40,000',
    contact: '+234 803 555 0199',
  };

  it('accepts a full form', () => {
    const parsed = parseCreativeApplication(good);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.application.minPriceKobo).toBe(4_000_000);
      expect(parsed.application.contactKind).toBe('whatsapp');
      expect(parsed.application.workUrl).toBe('https://instagram.com/tolu.makes');
    }
  });

  it('names the field that is wrong', () => {
    expect(parseCreativeApplication({ ...good, kinds: [] })).toMatchObject({ ok: false, field: 'kinds' });
    expect(parseCreativeApplication({ ...good, minPrice: '100' })).toMatchObject({ ok: false, field: 'minPrice' });
    expect(parseCreativeApplication({ ...good, contact: 'call me' })).toMatchObject({ ok: false, field: 'contact' });
    expect(parseCreativeApplication({ ...good, name: '  ' })).toMatchObject({ ok: false, field: 'name' });
  });
});

describe('parseCreativeRequest', () => {
  const now = new Date('2026-12-03T10:00:00Z');
  const good = { kind: 'cover_art', brief: 'Rain at night in Lagos, warm colours, Kemi in it.', budget: '60,000', dueOn: '2026-12-12' };

  it('accepts a good request', () => {
    const parsed = parseCreativeRequest(good, now);
    expect(parsed).toEqual({
      ok: true,
      request: { kind: 'cover_art', brief: good.brief, budgetKobo: 6_000_000, dueOn: '2026-12-12' },
    });
  });

  it('refuses today, the past and a short brief', () => {
    expect(parseCreativeRequest({ ...good, dueOn: '2026-12-03' }, now)).toMatchObject({ ok: false, field: 'dueOn' });
    expect(parseCreativeRequest({ ...good, dueOn: '2027-12-03' }, now)).toMatchObject({ ok: false, field: 'dueOn' });
    expect(parseCreativeRequest({ ...good, brief: 'art' }, now)).toMatchObject({ ok: false, field: 'brief' });
    expect(parseCreativeRequest({ ...good, budget: '1000' }, now)).toMatchObject({ ok: false, field: 'budget' });
    expect(parseCreativeRequest({ ...good, kind: 'music' }, now)).toMatchObject({ ok: false, field: 'kind' });
  });

  it('allows the smallest budget', () => {
    const parsed = parseCreativeRequest({ ...good, budget: CREATIVE_BUDGET_MIN_KOBO / 100 }, now);
    expect(parsed.ok).toBe(true);
  });
});

describe('parseDelivery', () => {
  it('needs at least one good link and drops repeats', () => {
    expect(parseDelivery({ links: [] })).toEqual({ ok: false, error: 'Add at least one link to the work.' });
    expect(parseDelivery({ links: ['drive.google.com/x', 'drive.google.com/x', ''], note: ' Two sizes ' })).toEqual({
      ok: true,
      note: 'Two sizes',
      links: ['https://drive.google.com/x'],
    });
    expect(parseDelivery({ links: ['javascript:x'] }).ok).toBe(false);
  });
});

describe('pickRefusal', () => {
  const base = {
    requestStatus: 'open' as const,
    requestKind: 'cover_art' as const,
    creativeKinds: ['cover_art' as const],
    creativePaused: false,
    hasActivePayoutAccount: true,
    activeJobs: 0,
    isOwnTeam: false,
  };

  it('lets a creative pick an open job of their kind', () => {
    expect(pickRefusal(base)).toBeNull();
  });

  it('says plainly when someone picked it first', () => {
    expect(pickRefusal({ ...base, requestStatus: 'picked' })).toBe('Someone picked this first.');
  });

  it('refuses the wrong kind, no bank, too many jobs and their own team', () => {
    expect(pickRefusal({ ...base, creativeKinds: ['pr'] })).toMatch(/kind of work/);
    expect(pickRefusal({ ...base, hasActivePayoutAccount: false })).toMatch(/bank details/);
    expect(pickRefusal({ ...base, activeJobs: MAX_ACTIVE_JOBS_PER_CREATIVE })).toMatch(/jobs going/);
    expect(pickRefusal({ ...base, isOwnTeam: true })).toMatch(/own team/);
    expect(pickRefusal({ ...base, creativePaused: true })).toMatch(/paused/);
  });
});

describe('views', () => {
  const row = {
    id: 'r1',
    kind: 'cover_art',
    brief: 'Brief',
    budget_kobo: 6_000_000,
    due_on: '2026-12-12',
    status: 'delivered',
    release_title: 'Lagos Rain',
    artist_name: 'Kemi Olu',
    poster_name: 'Kemi',
    created_at: '2026-12-03T09:10:00Z',
    creative_user_id: 'creative-1',
    delivery_note: 'Here you go',
    delivery_links: ['https://drive.google.com/x'],
    release_id: 'release-1',
    owner_user_id: 'owner-1',
    workspace_id: 'workspace-1',
    creative_name: 'Tolu',
    picked_at: '2026-12-03T11:42:00Z',
  };

  it('shows a creative their own job in full, with their take home', () => {
    const view = toCreativeRequestView(row, 'creative-1');
    expect(view.isMine).toBe(true);
    expect(view.deliveryLinks).toEqual(['https://drive.google.com/x']);
    expect(view.takeHomeKobo).toBe(4_800_000);
  });

  it('hides another creative job details', () => {
    const view = toCreativeRequestView(row, 'creative-2');
    expect(view.isMine).toBe(false);
    expect(view.deliveryLinks).toEqual([]);
    expect(view.deliveryNote).toBeNull();
  });

  it('never gives a creative the release, owner or workspace', () => {
    const keys = Object.keys(toCreativeRequestView(row, 'creative-1'));
    expect(keys).not.toContain('releaseId');
    expect(keys).not.toContain('ownerUserId');
    expect(keys).not.toContain('workspaceId');
    expect(keys).not.toContain('creativeUserId');
  });

  it('gives the team the release and who picked it', () => {
    const view = toTeamRequestView(row, 'https://instagram.com/tolu');
    expect(view.releaseId).toBe('release-1');
    expect(view.creativeName).toBe('Tolu');
    expect(view.creativeWorkUrl).toBe('https://instagram.com/tolu');
  });
});

describe('kinds', () => {
  it('are the six the founder chose', () => {
    expect(CREATIVE_KINDS).toEqual(['cover_art', 'content', 'pr', 'video', 'ads', 'influencer']);
  });
});

describe('the creative jobs switch (own switch, 4 Dec)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is on wherever pitching is on, with nothing else set', () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCHING', 'true');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_CREATIVE_JOBS', '');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCH_PAYMENTS', 'false');
    expect(isCreativeJobsEnabled()).toBe(true);
  });

  it('turns off with its own switch, and with pitching', () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCHING', 'true');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_CREATIVE_JOBS', 'false');
    expect(isCreativeJobsEnabled()).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_FEATURE_CREATIVE_JOBS', 'true');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCHING', 'false');
    expect(isCreativeJobsEnabled()).toBe(false);
  });

  it('opens the bank routes when jobs are on, even with paid pitches cut', () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCHING', 'true');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_PITCH_PAYMENTS', 'false');
    vi.stubEnv('NEXT_PUBLIC_FEATURE_CREATIVE_JOBS', '');
    expect(isPayoutSetupEnabled()).toBe(true);
    vi.stubEnv('NEXT_PUBLIC_FEATURE_CREATIVE_JOBS', 'false');
    expect(isPayoutSetupEnabled()).toBe(false);
  });
});

describe('creative code never reads the cut paid pitch switch', () => {
  // Paid pitches are forced off in next.config.js (URG-319). Tying creative
  // jobs to that switch is what kept them dark at launch, so it must not
  // come back by accident.
  const roots = ['app/api/creatives', 'app/api/curator/creative', 'app/curator/requests', 'app/curator/jobs', 'components/creative'];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(name)) files.push(full);
    }
  };
  for (const root of roots) walk(join(__dirname, '..', root));

  it('finds the creative files', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files)('%s', (file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).not.toMatch(/isPitchPaymentsEnabled|NEXT_PUBLIC_FEATURE_PITCH_PAYMENTS/);
  });
});

describe('creativeJobPath', () => {
  it('opens the release on its Hire a creative panel', () => {
    expect(creativeJobPath('rel-1')).toBe('/home?release=rel-1&scene=creatives');
  });

  it('goes Home when the job has no release', () => {
    expect(creativeJobPath(null)).toBe('/home');
    expect(creativeJobPath('  ')).toBe('/home');
  });

  it('is a page that exists, never the retired creatives address', () => {
    expect(creativeJobPath('x')).not.toMatch(/\/(artistes|dashboard)\/creatives/);
  });
});
