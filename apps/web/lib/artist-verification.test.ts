import { describe, expect, it } from 'vitest';
import {
  ARTIST_VERIFICATION_STATUSES,
  applyVerificationAction,
  bannerFor,
  canGoPublic,
  canPlan,
  otherTeamsWith,
  statusAfterRename,
  sellLockCopy,
  isHiddenStatus,
  nextStatusAfterSubmit,
  parseSender,
  parseVerificationStatus,
  senderFromRole,
  statusLabel,
} from './artist-verification';

describe('parseVerificationStatus', () => {
  it('reads every real status as itself', () => {
    for (const status of ARTIST_VERIFICATION_STATUSES) expect(parseVerificationStatus(status)).toBe(status);
  });

  it('treats anything else as not verified, never as verified', () => {
    for (const bad of [null, undefined, '', 'approved', 'VERIFIED', 42, {}]) {
      expect(parseVerificationStatus(bad)).toBe('unverified');
    }
  });
});

describe('statusLabel and banners', () => {
  it('has a plain label for each status', () => {
    expect(statusLabel('unverified')).toBe('Pending verification');
    expect(statusLabel('verified')).toBe('Verified artist');
    expect(statusLabel('taken_down')).toBe('Taken down');
  });

  it('shows no banner once verified', () => {
    expect(bannerFor('verified', 'Dorian', null)).toBeNull();
  });

  it('asks an unverified artist to verify, with a button', () => {
    const banner = bannerFor('unverified', 'Dorian', null);
    expect(banner?.button).toBe('Send proof');
    expect(banner?.body).toContain('Dorian');
  });

  it('shows the admin reason on a needs-a-fix banner', () => {
    const banner = bannerFor('needs_fix', 'Dorian', 'The name is cut off.');
    expect(banner?.body).toBe('The name is cut off.');
    expect(banner?.button).toBe('Send new proof');
  });

  it('falls back to a plain line when there is no reason', () => {
    expect(bannerFor('needs_fix', 'Dorian', '  ')?.body).toMatch(/new one/);
  });

  it('gives a checking banner no button, there is nothing to do', () => {
    expect(bannerFor('checking', 'Dorian', null)?.button).toBeNull();
  });

  it('never uses an em dash or a gendered pronoun in the copy', () => {
    for (const status of ARTIST_VERIFICATION_STATUSES) {
      const banner = bannerFor(status, 'Dorian', null);
      if (!banner) continue;
      const text = `${banner.title} ${banner.body} ${banner.button ?? ''}`;
      expect(text).not.toMatch(/—/);
      expect(text).not.toMatch(/\b(he|him|his|she|her)\b/i);
    }
  });
});

describe('nextStatusAfterSubmit', () => {
  it('moves a not-verified or needs-a-fix artist to checking', () => {
    expect(nextStatusAfterSubmit('unverified')).toBe('checking');
    expect(nextStatusAfterSubmit('needs_fix')).toBe('checking');
  });

  it('keeps a taken-down artist taken down until an admin decides', () => {
    expect(nextStatusAfterSubmit('taken_down')).toBe('taken_down');
  });

  it('refuses a second screenshot while one is being checked, and when verified', () => {
    expect(nextStatusAfterSubmit('checking')).toBeNull();
    expect(nextStatusAfterSubmit('verified')).toBeNull();
  });
});

describe('applyVerificationAction', () => {
  it('approves a screenshot that is being checked, or a taken-down artist who sent one', () => {
    expect(applyVerificationAction('checking', 'approve', null)).toEqual({ ok: true, status: 'verified', email: 'approved' });
    expect(applyVerificationAction('taken_down', 'approve', null)).toEqual({ ok: true, status: 'verified', email: 'approved' });
  });

  it('approves with no screenshot, because proof can come by email, but not twice', () => {
    expect(applyVerificationAction('unverified', 'approve', null)).toEqual({ ok: true, status: 'verified', email: 'approved' });
    expect(applyVerificationAction('needs_fix', 'approve', null).ok).toBe(true);
    expect(applyVerificationAction('verified', 'approve', null).ok).toBe(false);
  });

  it('asks again with a reason, and refuses without one', () => {
    expect(applyVerificationAction('checking', 'ask_again', 'Name is cut off.')).toEqual({
      ok: true,
      status: 'needs_fix',
      email: 'needs_fix',
    });
    expect(applyVerificationAction('checking', 'ask_again', '   ').ok).toBe(false);
  });

  it('removes a badge only from a verified artist', () => {
    expect(applyVerificationAction('verified', 'remove_badge', null)).toEqual({
      ok: true,
      status: 'unverified',
      email: 'badge_removed',
    });
    expect(applyVerificationAction('unverified', 'remove_badge', null).ok).toBe(false);
  });

  it('takes down only with a reason, and not twice', () => {
    expect(applyVerificationAction('unverified', 'take_down', 'Could not verify.')).toEqual({
      ok: true,
      status: 'taken_down',
      email: 'taken_down',
    });
    expect(applyVerificationAction('verified', 'take_down', '').ok).toBe(false);
    expect(applyVerificationAction('taken_down', 'take_down', 'Again').ok).toBe(false);
  });

  it('brings back a taken-down artist as not verified', () => {
    expect(applyVerificationAction('taken_down', 'bring_back', null)).toEqual({
      ok: true,
      status: 'unverified',
      email: 'brought_back',
    });
    expect(applyVerificationAction('verified', 'bring_back', null).ok).toBe(false);
  });
});

describe('what hides, and what never does', () => {
  it('hides an artist only when taken down', () => {
    for (const status of ARTIST_VERIFICATION_STATUSES) {
      expect(isHiddenStatus(status)).toBe(status === 'taken_down');
    }
  });

  it('lets every artist plan except a taken-down one', () => {
    expect(canPlan('unverified')).toBe(true);
    expect(canPlan('checking')).toBe(true);
    expect(canPlan('needs_fix')).toBe(true);
    expect(canPlan('verified')).toBe(true);
    expect(canPlan('taken_down')).toBe(false);
  });
});

describe('who sent it', () => {
  it('counts a person signed in as an artist as the artist, everyone else as a manager', () => {
    expect(senderFromRole('artist')).toBe('artist');
    expect(senderFromRole('manager')).toBe('manager');
    expect(senderFromRole(null)).toBe('manager');
  });

  it('only accepts the two senders', () => {
    expect(parseSender('artist')).toBe('artist');
    expect(parseSender('team')).toBe('manager');
  });
});

describe('selling and public pages wait for a verified artist (#1853)', () => {
  it('opens something new only for a verified artist', () => {
    for (const status of ARTIST_VERIFICATION_STATUSES) {
      expect(canGoPublic(status, false)).toBe(status === 'verified');
    }
  });

  it('keeps what is already open, until the artist is taken down', () => {
    for (const status of ARTIST_VERIFICATION_STATUSES) {
      expect(canGoPublic(status, true)).toBe(status !== 'taken_down');
    }
  });

  it('offers proof unless we are already checking it', () => {
    const lock = { artistId: 'a1', artistName: 'Dorian' };
    expect(sellLockCopy({ ...lock, status: 'unverified' }, 'Honest')).toMatchObject({
      title: 'Sell Honest once Dorian is verified',
      canSendProof: true,
    });
    expect(sellLockCopy({ ...lock, status: 'checking' }, 'Honest').canSendProof).toBe(false);
    expect(sellLockCopy({ ...lock, status: 'taken_down' }, 'Honest').title).toBe('We took Dorian down');
  });
});

describe('renaming (#1853)', () => {
  it('checks a verified artist again when the name is really new', () => {
    expect(statusAfterRename('verified', 'My Artist', 'Somebody Famous')).toBe('unverified');
    expect(statusAfterRename('verified', 'My Artist', '???')).toBe('unverified');
  });

  it('keeps the badge for case, spaces and accents, and never lifts a take down', () => {
    expect(statusAfterRename('verified', 'Ade Bayo', 'ADÉ  Bayo')).toBe('verified');
    expect(statusAfterRename('taken_down', 'My Artist', 'Another')).toBe('taken_down');
  });
});

describe('the same artist on two teams', () => {
  const none = { spotify: null, apple: null, deezer: null };
  const entry = (artistId: string, artistName: string, workspaceId: string, extra = {}) => ({
    artistId,
    artistName,
    workspaceId,
    teamName: `Team ${workspaceId}`,
    status: 'unverified' as const,
    linked: none,
    ...extra,
  });

  it('matches on name whatever the case, spaces or accents, and on a shared profile', () => {
    const mine = entry('1', 'Adé Bayo', 'w1', { linked: { ...none, spotify: 'sp1' } });
    const all = [
      mine,
      entry('2', 'ADE  BAYO', 'w2', { status: 'verified' }),
      entry('3', 'Another Name', 'w3', { linked: { ...none, spotify: 'sp1' } }),
      entry('4', 'Somebody Else', 'w4'),
    ];
    expect(otherTeamsWith(mine, all)).toEqual([
      { teamName: 'Team w2', verified: true },
      { teamName: 'Team w3', verified: false },
    ]);
  });

  it('ignores its own team, artists taken down, and names with no letters', () => {
    const mine = entry('1', 'Dorian', 'w1');
    expect(otherTeamsWith(mine, [mine, entry('2', 'Dorian', 'w1'), entry('3', 'Dorian', 'w2', { status: 'taken_down' })])).toEqual([]);
    expect(otherTeamsWith(entry('4', '!!!', 'w1'), [entry('5', '???', 'w2')])).toEqual([]);
  });
});
