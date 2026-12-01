/** Pure helpers for sharing feedback links (#1460), kept apart from the network code so they can be tested. */

/** The link a listener opens. Built on the public share host, never localhost-looking paths. */
export function listenUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}/listen/${token}`;
}

/** What the team sends with a personal link, ready to paste into WhatsApp. */
export function inviteMessage(input: { name: string; artistName: string; title: string; url: string }): string {
  const first = input.name.trim().split(/\s+/)[0] || 'there';
  const by = input.artistName ? ` by ${input.artistName}` : '';
  return `Hi ${first}, here's ${input.title}${by}. It's not out yet. Have a listen and tell me what you honestly think: ${input.url}`;
}

/** How many feedback events are newer than the last time this person looked. */
export function countNewSince(times: string[], lastSeen: string | null): number {
  if (!lastSeen) return times.length;
  return times.filter((t) => t > lastSeen).length;
}
