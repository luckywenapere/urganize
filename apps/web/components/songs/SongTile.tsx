/** Two letters from a song's name, for the flat tile that stands in for cover art. */
export function songInitials(title: string): string {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '♪';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const TONES = [
  'bg-amber-500/20 text-amber-800 dark:text-amber-200',
  'bg-sky-500/20 text-sky-800 dark:text-sky-200',
  'bg-violet-500/20 text-violet-800 dark:text-violet-200',
  'bg-rose-500/20 text-rose-800 dark:text-rose-200',
];

/** A flat initials tile (never a gradient: no-gradient-placeholders rule). */
export function SongTile({ title, index = 0, size = 44 }: { title: string; index?: number; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`grid shrink-0 place-items-center rounded-lg text-[12px] font-semibold ${TONES[index % TONES.length]}`}
    >
      {songInitials(title)}
    </span>
  );
}
