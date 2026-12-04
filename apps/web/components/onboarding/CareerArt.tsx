// Slight line drawings for onboarding (#1516, Oyin's ask on 4 Dec 2026: calm,
// never in the way). One per page, in brand green at half strength, in the
// empty space above the button, so nothing competes with the question. Each
// says the page in a picture. They move slowly and stand still for anyone who
// turns motion off (the .career-art rules in globals.css). Decoration only, so
// screen readers skip them.

export type CareerArtName = 'rings' | 'people' | 'waves' | 'untangle' | 'path' | 'send';

const LINE = {
  fill: 'none',
  stroke: 'rgb(var(--color-brand))',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function Drawing({ name }: { name: CareerArtName }) {
  if (name === 'rings') {
    return (
      <>
        <circle className="career-ring" cx="140" cy="60" r="10" />
        <circle className="career-ring career-ring-2" cx="140" cy="60" r="10" />
        <circle className="career-ring career-ring-3" cx="140" cy="60" r="10" />
        <circle cx="140" cy="60" r="4" fill="rgb(var(--color-brand))" stroke="none" />
      </>
    );
  }
  if (name === 'people') {
    return (
      <>
        <path className="career-draw" d="M60 70 C 100 30, 180 30, 220 70" />
        <circle cx="60" cy="70" r="12" />
        <circle className="career-bob" cx="140" cy="40" r="12" />
        <circle cx="220" cy="70" r="12" />
      </>
    );
  }
  if (name === 'waves') {
    return (
      <>
        <path className="career-wave" d="M20 40 Q 55 25 90 40 T 160 40 T 230 40 T 300 40" />
        <path className="career-wave career-wave-2" d="M20 62 Q 55 47 90 62 T 160 62 T 230 62 T 300 62" />
        <path className="career-wave career-wave-3" d="M20 84 Q 55 69 90 84 T 160 84 T 230 84 T 300 84" />
      </>
    );
  }
  if (name === 'untangle') {
    return (
      <>
        <path className="career-draw" d="M30 60 C 50 20, 70 100, 90 50 S 110 20, 120 70 S 140 90, 150 60 L 250 60" />
        <circle cx="250" cy="60" r="5" fill="rgb(var(--color-brand))" stroke="none" />
      </>
    );
  }
  if (name === 'path') {
    return (
      <>
        <path d="M20 80 C 80 80, 90 40, 140 40 S 210 80, 260 60" strokeDasharray="3 6" />
        <circle cx="60" cy="78" r="5" />
        <circle className="career-bob" cx="140" cy="40" r="5" fill="rgb(var(--color-brand))" />
        <circle cx="230" cy="70" r="5" />
      </>
    );
  }
  return (
    <>
      <path d="M40 90 C 90 20, 190 20, 240 60" strokeDasharray="3 6" />
      <path d="M228 52 L 242 61 L 230 70" />
      <circle cx="40" cy="90" r="5" fill="rgb(var(--color-brand))" stroke="none" />
    </>
  );
}

/** Fills the space it is given, up to 130px tall, and shrinks to nothing when there is none. */
export function CareerArt({ name, className = '' }: { name: CareerArtName; className?: string }) {
  return (
    <div aria-hidden="true" className={`career-art flex min-h-0 flex-1 items-center justify-center overflow-hidden ${className}`}>
      <svg viewBox="0 0 280 120" className="h-full max-h-[130px] w-full max-w-[320px]" {...LINE}>
        <Drawing name={name} />
      </svg>
    </div>
  );
}
