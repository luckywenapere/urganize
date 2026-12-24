import { SkeletonBlock } from './SkeletonBlock';

const ROWS = [
  ['w-44', 'w-28'],
  ['w-36', 'w-24'],
  ['w-40', 'w-44'],
  ['w-40', 'w-24'],
  ['w-24', 'w-32'],
] as const;

/**
 * The rows of CuratorPickList while they load (#1736): one per curator, face,
 * name and line, then the arrow or tick box. One copy for the phone card, the
 * desktop card and the whole-page skeleton, so all three match the real rows.
 */
export function CuratorPickListSkeleton() {
  return (
    <ul className="divide-y divide-stroke-subtle" aria-hidden="true">
      {ROWS.map(([name, line], index) => (
        <li key={index} className="flex min-h-16 items-center gap-3 px-4 py-3 lg:px-5">
          <SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <SkeletonBlock className={`h-3.5 rounded ${name}`} />
            <SkeletonBlock className={`h-3 rounded ${line}`} />
          </span>
          <SkeletonBlock className="h-5 w-5 shrink-0 rounded-md" />
        </li>
      ))}
    </ul>
  );
}
