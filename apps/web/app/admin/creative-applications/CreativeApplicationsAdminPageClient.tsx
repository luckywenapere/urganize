'use client';

// /admin/creative-applications (issue #1507). Creatives who applied at
// /curator/apply/creative. Approve mints the same single-use invite curators
// get; the link is shown with a Copy button so it can go out on WhatsApp.
//
// Gate: the page's own GET (verifyAdmin / ADMIN_EMAILS); a 401 or 403 bounces
// to /dashboard, as on every admin page.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Check, Copy, X } from '@/components/icons';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/money';
import { AdminPageSkeleton } from '@/components/loading/AdminPageSkeleton';
import { Card, ToggleGroup, buttonVariants } from '@/components/admin/ui';
import type { CreativeApplication, CreativeApplicationStatus } from '@/lib/creative-applications-admin';

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token || '';
}

const STATUS_LABELS: Record<CreativeApplicationStatus, string> = {
  new: 'New',
  approved: 'Approved',
  declined: 'Declined',
};

function appliedOn(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(at);
}

export default function CreativeApplicationsAdminPageClient() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();
  const [applications, setApplications] = useState<CreativeApplication[]>([]);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<CreativeApplicationStatus>('new');
  const [busyId, setBusyId] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const load = useCallback(
    async (opts?: { asGate?: boolean }) => {
      try {
        const response = await fetch('/api/admin/creative-applications', {
          headers: { Authorization: `Bearer ${await getAccessToken()}` },
          cache: 'no-store',
        });
        if (!response.ok) {
          if (opts?.asGate && (response.status === 401 || response.status === 403)) {
            router.replace('/dashboard');
            return;
          }
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          setError(response.status === 404 ? 'The creative portal is switched off.' : payload.error || 'Could not load the applications.');
          setChecked(true);
          return;
        }
        const payload = (await response.json().catch(() => null)) as { applications?: CreativeApplication[] } | null;
        setApplications(payload?.applications || []);
        setError('');
        setChecked(true);
      } catch {
        if (opts?.asGate) {
          router.replace('/dashboard');
          return;
        }
        setError('Could not load the applications.');
        setChecked(true);
      }
    },
    [router]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load({ asGate: true });
  }, [authLoading, load, router, user]);

  const counts = useMemo(() => {
    const result: Record<CreativeApplicationStatus, number> = { new: 0, approved: 0, declined: 0 };
    for (const item of applications) result[item.status] += 1;
    return result;
  }, [applications]);
  const visible = applications.filter((item) => item.status === tab);

  const answer = async (application: CreativeApplication, action: 'approve' | 'decline') => {
    setBusyId(application.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/creative-applications/${encodeURIComponent(application.id)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await getAccessToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => ({}))) as { application?: CreativeApplication; error?: string };
      if (!response.ok || !payload.application) {
        setError(payload.error || 'Could not save that.');
        await load();
        return;
      }
      const updated = payload.application;
      setApplications((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setBusyId('');
    }
  };

  const copy = async (application: CreativeApplication) => {
    if (!application.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(application.inviteUrl);
      setCopiedId(application.id);
      window.setTimeout(() => setCopiedId(''), 2000);
    } catch {
      setError('Could not copy. Select the link and copy it by hand.');
    }
  };

  if (!checked) return <AdminPageSkeleton titleWidth="w-48" table={{ columns: 2, rows: 4 }} />;

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl text-content-primary">Creative applications</h1>
        <p className="text-sm text-content-secondary">
          Designers, content, PR, video, ads and influencers who want paid jobs. Approve sends them the join link.
        </p>
      </header>

      <ToggleGroup
        className="max-w-md"
        value={tab}
        onValueChange={setTab}
        options={(['new', 'approved', 'declined'] as const).map((value) => ({
          value,
          label: `${STATUS_LABELS[value]} ${counts[value]}`,
        }))}
        label="Which applications"
      />

      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}

      {visible.length ? (
        <ul className="space-y-3">
          {visible.map((application) => (
            <li key={application.id}>
              <Card className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-content-primary">{application.name}</p>
                    <p className="text-sm text-content-secondary">{application.kinds.join(', ')}</p>
                  </div>
                  <p className="text-xs text-content-tertiary">{appliedOn(application.createdAt)}</p>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-content-tertiary">Work</dt>
                    <dd>
                      <a
                        href={application.workUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 text-brand underline-offset-2 hover:underline"
                      >
                        <span className="truncate">{application.workUrl.replace(/^https?:\/\//, '')}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-content-tertiary">Lowest job</dt>
                    <dd className="text-content-primary">{formatNaira(application.minPriceKobo)}</dd>
                  </div>
                  <div>
                    <dt className="text-content-tertiary">{application.contactKind === 'email' ? 'Email' : 'WhatsApp'}</dt>
                    <dd className="truncate text-content-primary">{application.contact}</dd>
                  </div>
                </dl>
                {application.note ? <p className="text-sm text-content-secondary">{application.note}</p> : null}

                {application.status === 'new' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === application.id}
                      onClick={() => void answer(application, 'approve')}
                      className={buttonVariants({ size: 'sm' })}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === application.id}
                      onClick={() => void answer(application, 'decline')}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Decline
                    </button>
                  </div>
                ) : null}

                {application.status === 'approved' && application.inviteUrl ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-bg-elevated px-2.5 py-1.5 text-xs text-content-primary">
                      {application.inviteUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copy(application)}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      {copiedId === application.id ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                      {copiedId === application.id ? 'Copied' : 'Copy link'}
                    </button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-content-secondary">Nothing here.</p>
      )}
    </div>
  );
}
