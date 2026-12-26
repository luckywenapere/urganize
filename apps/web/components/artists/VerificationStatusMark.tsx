import { statusLabel, type ArtistVerificationStatus } from '@/lib/artist-verification';

// Where an artist stands, in words (#1853): shown until the green badge takes
// over. The clock and the warning are drawn here, in the badge's own line.
export function VerificationStatusMark({
  status,
  className = '',
}: {
  status: ArtistVerificationStatus | undefined;
  className?: string;
}) {
  if (!status || status === 'verified') return null;
  const tone =
    status === 'taken_down'
      ? 'text-status-error'
      : status === 'checking'
        ? 'text-content-secondary'
        : 'text-status-warning';
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 whitespace-nowrap ${tone} ${className}`}>
      <svg
        viewBox="0 0 20 20"
        className="h-[1.15em] w-[1.15em] shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <circle cx="10" cy="10" r="7" />
        <path d={status === 'taken_down' ? 'M10 6.4v4.4M10 13.5h.01' : 'M10 6.2V10l2.6 1.7'} />
      </svg>
      {statusLabel(status)}
    </span>
  );
}
