import { FAN_PAGE_GROUND } from '@/lib/cover-tint';

/** The page colour of a fan page, sent with the first bytes from the route's
 *  layout (above its loading screen), so the strips behind the status bar and
 *  Safari's bottom bar are never painted near-black first (#1757). */
export function FanGround({ tint }: { tint: string | null }) {
  const colour = tint ?? FAN_PAGE_GROUND;
  return <style>{`:root { --fan-tint: ${colour}; } html, html body { background: ${colour} !important; }`}</style>;
}
