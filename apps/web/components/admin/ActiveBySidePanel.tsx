import Link from 'next/link';
import { InfoTip } from '@/components/shared/HelpTip';
import { Card, CardContent, CardHeader, Separator, SectionLabel, Skeleton, buttonVariants, cn } from '@/components/admin/ui';
import {
  CAME_BACK_WEEKS,
  CURATOR_LIST_DAYS,
  SIDE_LABEL,
  lastActiveLabel,
  trendLine,
  type ActiveBySide,
  type ActivitySide,
} from '@/lib/admin-active-by-side';

// "Who is active, by side" on the admin Overview (#1545; mock approved
// 2026-12-05, docs/mocks/active-by-side). Display only: the numbers come from
// lib/admin-active-by-side.ts through GET /api/admin/overview. Behind
// NEXT_PUBLIC_FEATURE_ADMIN_ACTIVE_BY_SIDE (on unless "false").
//
// Order: the weekly chart (two sides stacked, the total on top, this week
// against last beside it), then Came back beside the curators to reach.

const number = new Intl.NumberFormat('en');
const fmt = (value: number) => number.format(value);

const DOT: Record<ActivitySide, string> = {
  team: 'bg-brand',
  curators: 'bg-status-warning',
};

function Dot({ side }: { side: ActivitySide }) {
  return <span aria-hidden="true" className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', DOT[side])} />;
}

function Change({ now, before }: { now: number; before: number }) {
  const diff = now - before;
  if (diff === 0) return <span className="font-mono text-xs text-content-tertiary">same</span>;
  return (
    <span className={cn('font-mono text-xs tabular-nums', diff < 0 ? 'text-status-warning' : 'text-brand')}>
      {diff < 0 ? `${diff}` : `+${diff}`}
    </span>
  );
}

function Chart({ data }: { data: ActiveBySide }) {
  const max = Math.max(1, ...data.weeks.map((week) => week.total));
  const height = 160;
  return (
    <div>
      <div className="flex items-end gap-1" role="img" aria-label={chartLabel(data)}>
        {data.weeks.map((week, index) => {
          const last = index === data.weeks.length - 1;
          // The phone shows the last 8 weeks; the computer all 12.
          const hideOnPhone = index < data.weeks.length - 8;
          return (
            <div key={week.weekStart} className={cn('min-w-0 flex-1 flex-col items-center gap-1', hideOnPhone ? 'hidden md:flex' : 'flex')}>
              <span className={cn('font-mono text-[10.5px] tabular-nums', last ? 'font-medium text-content-primary' : 'text-content-tertiary')}>
                {fmt(week.total)}
              </span>
              <div className="flex w-full flex-col justify-end" style={{ height }}>
                <div className={cn('mx-auto flex w-full max-w-[18px] flex-col overflow-hidden rounded-[4px] md:max-w-[34px]', last && 'opacity-60')}>
                  <div className={DOT.curators} style={{ height: (week.curators / max) * height }} />
                  <div className={DOT.team} style={{ height: (week.team / max) * height }} />
                </div>
              </div>
              <span className="whitespace-nowrap font-mono text-[10px] text-content-tertiary">{last ? 'Now' : week.label}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-content-secondary">
        <span className="flex items-center gap-1.5"><Dot side="team" />{SIDE_LABEL.team}</span>
        <span className="flex items-center gap-1.5"><Dot side="curators" />{SIDE_LABEL.curators}</span>
        <span>Total on top</span>
      </div>
    </div>
  );
}

function chartLabel(data: ActiveBySide): string {
  return data.weeks
    .map((week, index) =>
      `${index === data.weeks.length - 1 ? 'This week so far' : `Week of ${week.label}`}: ${week.team} ${SIDE_LABEL.team.toLowerCase()}, ${week.curators} curators, ${week.total} in all`
    )
    .join('. ');
}

function SideRow({ side, now, before }: { side: ActivitySide; now: number; before: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="flex items-center gap-2 text-sm text-content-primary"><Dot side={side} />{SIDE_LABEL[side]}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-lg tabular-nums text-content-primary">{fmt(now)}</span>
        <Change now={now} before={before} />
      </span>
    </div>
  );
}

function CameBackCard({ data }: { data: ActiveBySide }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-semibold text-content-primary">Came back</h3>
          <InfoTip
            label="Came back"
            text={`People active ${CAME_BACK_WEEKS} or more Monday-to-Sunday weeks in a row, on a run that ends this week or last week.`}
          />
        </div>
        <p className="text-xs text-content-secondary">Active {CAME_BACK_WEEKS} or more weeks in a row, up to this week or last week.</p>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {(['team', 'curators'] as const).map((side) => (
          <div key={side} className="rounded-xl border border-stroke-subtle p-3">
            <div className="flex items-start gap-1.5 text-xs text-content-secondary"><span className="mt-0.5"><Dot side={side} /></span>{SIDE_LABEL[side]}</div>
            <div className="mt-1.5 font-mono text-2xl tabular-nums text-content-primary">{fmt(data.cameBack[side])}</div>
            <div className="mt-1 text-xs text-content-tertiary">of {fmt(data.thisWeek[side])} active this week</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function CuratorList({ data, now }: { data: ActiveBySide; now: Date }) {
  const weeks = data.weeks.length;
  return (
    <Card>
      <CardHeader className="pb-2">
        <h3 className="text-sm font-semibold text-content-primary">Curators active in the last {CURATOR_LIST_DAYS / 7} weeks</h3>
        {data.curators.length > 0 ? (
          <p className="text-xs text-content-secondary">
            {fmt(data.curators.length)} {data.curators.length === 1 ? 'person' : 'people'}, newest first. Draft email opens the email page. Nothing is sent until you press Send.
          </p>
        ) : null}
      </CardHeader>
      <CardContent className="pb-2">
        {data.curators.length === 0 ? (
          <div className="pb-3 pt-1 text-center">
            <p className="text-sm font-medium text-content-primary">No curator has been active in {CURATOR_LIST_DAYS / 7} weeks</p>
            <p className="mt-0.5 text-xs text-content-secondary">They show here as soon as one opens the app.</p>
          </div>
        ) : (
          <ul>
            {data.curators.map((curator, index) => (
              <li key={curator.userId}>
                {index > 0 ? <Separator /> : null}
                <div className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-content-primary">{curator.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-xs text-content-secondary">
                      <span className="hidden gap-[2px] sm:flex" aria-hidden="true">
                        {curator.weekPattern.map((on, week) => (
                          <span key={week} className={cn('h-3 w-[5px] rounded-[1px]', on ? DOT.curators : 'bg-stroke-default')} />
                        ))}
                      </span>
                      <span>{curator.weeksActive} of {weeks} weeks</span>
                      <span aria-hidden="true">·</span>
                      <span>{lastActiveLabel(curator.lastActiveAt, now)}</span>
                    </div>
                  </div>
                  {curator.draftHref ? (
                    <Link
                      href={curator.draftHref}
                      className={buttonVariants({ variant: 'outline', size: 'sm', className: 'h-11 sm:h-8' })}
                      aria-label={`Draft email to ${curator.name}`}
                    >
                      Draft email
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function ActiveBySidePanel({ data, now }: { data: ActiveBySide | null; now: Date }) {
  const info =
    'Active means did something, opened the app, signed in, or had it on screen: the same as the Metrics weekly chart. Weeks run Monday to Sunday, Lagos time. Curators are curator-only accounts; everyone else, including invited teammates and people who never said who they are, is on the other side. Our own accounts are left out.' +
    (data && data.dualActive !== null && data.dualActive > 0
      ? ` ${fmt(data.dualActive)} ${data.dualActive === 1 ? 'curator who also runs' : 'curators who also run'} releases ${data.dualActive === 1 ? 'is' : 'are'} counted with ${SIDE_LABEL.team.toLowerCase()}.`
      : '');
  const trend = data ? trendLine(data.trend) : null;

  return (
    <section aria-labelledby="overview-by-side">
      <SectionLabel id="overview-by-side" info={<InfoTip label="Who is active, by side" text={info} />}>
        Who is active, by side
      </SectionLabel>
      {!data ? (
        <Card className="border-status-warning/30 bg-status-warning/10 p-4 text-sm text-content-primary">
          Couldn&apos;t work out the split. The rest of the Overview still loaded. It tries again in a minute.
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-semibold text-content-primary">Weekly active people, by side</h3>
              <p className="text-xs text-content-secondary">Monday to Sunday, Lagos time. This week is not over yet, so its bar is lighter.</p>
            </CardHeader>
            <CardContent>
              {trend ? (
                <p
                  className={cn(
                    'mb-3 rounded-lg border px-3 py-2 text-sm text-content-primary',
                    trend.warn ? 'border-status-warning/30 bg-status-warning/10' : 'border-stroke-subtle'
                  )}
                >
                  {trend.text}
                </p>
              ) : null}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_240px] lg:gap-6">
                <Chart data={data} />
                <div className="border-t border-stroke-subtle pt-2 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                  <div className="pb-1 text-xs font-medium text-content-secondary">This week so far, against last week</div>
                  <SideRow side="team" now={data.thisWeek.team} before={data.lastWeek.team} />
                  <Separator />
                  <SideRow side="curators" now={data.thisWeek.curators} before={data.lastWeek.curators} />
                  <Separator />
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium text-content-primary">Total</span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-lg tabular-nums text-content-primary">{fmt(data.thisWeek.total)}</span>
                      <Change now={data.thisWeek.total} before={data.lastWeek.total} />
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_1fr]">
            <CameBackCard data={data} />
            <CuratorList data={data} now={now} />
          </div>
        </div>
      )}
    </section>
  );
}

/** The loading shape: a chart card, then two cards side by side. */
export function ActiveBySideSkeleton() {
  return (
    <div>
      <Skeleton className="mb-3 h-4 w-40" />
      <Card className="p-4">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-2 h-3 w-72 max-w-full" />
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_240px] lg:gap-6">
          <Skeleton className="h-[200px] w-full" />
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-5 w-10" />
              </div>
            ))}
          </div>
        </div>
      </Card>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <Card className="p-4">
          <Skeleton className="h-4 w-24" />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </Card>
        <Card className="p-4">
          <Skeleton className="h-4 w-56" />
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center justify-between py-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-24" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
