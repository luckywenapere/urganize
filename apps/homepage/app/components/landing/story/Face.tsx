/** The app's face for a person with no photo. */
export function Face({ name, className = '' }: { name: string; className?: string }) {
  return <span className={`urg-face ${className}`.trim()}>{name.split(' ').map((w) => w[0]).join('')}</span>
}
