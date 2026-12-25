import { describe, expect, it } from 'vitest';
import { createPageMoveTracker } from './page-move';

function setup() {
  const at = { href: 'https://x.test/artistes/1', now: 0 };
  return { at, move: createPageMoveTracker({ href: () => at.href, now: () => at.now }) };
}

describe('page move tracker', () => {
  it('is pending from the start of a move until the address changes', () => {
    const { at, move } = setup();
    expect(move.isPending()).toBe(false);
    move.start('/home?release=2', 'push');
    expect(move.isPending()).toBe(true);
    at.href = 'https://x.test/home?release=2';
    expect(move.isPending()).toBe(false);
  });

  it('a move to the page you are on is not one', () => {
    const { move } = setup();
    move.start('/artistes/1', 'push');
    expect(move.isPending()).toBe(false);
  });

  it('Back cancels it', () => {
    const { move } = setup();
    move.start('/home', 'push');
    move.start('/artistes/1', 'traverse');
    expect(move.isPending()).toBe(false);
  });

  it('is over once it is cancelled', () => {
    const { move } = setup();
    move.start('/home', 'push');
    move.cancel();
    expect(move.isPending()).toBe(false);
  });

  it('a move that never lands is forgotten', () => {
    const { at, move } = setup();
    move.start('/home', 'push');
    at.now = 10_000;
    expect(move.isPending()).toBe(false);
  });
});
