import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserBackEnv, createBackManager, type BackEnv } from './back-to-close';
import { pageMove } from './page-move';

function makeEnv(initialHref = 'https://x.test/home') {
  let href = initialHref;
  let now = 0;
  let moving = false;
  let handler: (() => void) | null = null;
  const log: string[] = [];
  const timers: Array<() => void> = [];
  const env: BackEnv = {
    push: () => log.push('push'),
    back: (n) => log.push(`back${n}`),
    href: () => href,
    moving: () => moving,
    schedule: (fn) => timers.push(fn),
    now: () => now,
    listen: (h) => {
      handler = h;
      log.push('listen');
      return () => {
        handler = null;
        log.push('unlisten');
      };
    },
  };
  return {
    env,
    log,
    setHref: (h: string) => (href = h),
    setMoving: (m: boolean) => (moving = m),
    advance: (ms: number) => (now += ms),
    popstate: () => handler?.(),
    hasListener: () => handler !== null,
    runTimers: () => timers.splice(0).forEach((t) => t()),
  };
}

describe('back-to-close', () => {
  it('pushes one entry per open overlay', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    m.register(() => {});
    expect(t.log.filter((l) => l === 'push')).toHaveLength(1);
    expect(m.depth()).toBe(1);
  });

  it('Back closes the overlay and leaves no extra entry behind', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    let closed = 0;
    const h = m.register(() => closed++, () => false);
    t.popstate();
    expect(closed).toBe(1);
    expect(t.log).not.toContain('back1');
    h.release(); // the component cleanup after it closed
    expect(t.log.filter((l) => l.startsWith('back'))).toHaveLength(0);
    expect(m.depth()).toBe(0);
    expect(t.hasListener()).toBe(false);
  });

  it('closing programmatically pops its entry exactly once, and its popstate is ignored', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    let closed = 0;
    const h = m.register(() => closed++);
    h.release();
    expect(t.log.filter((l) => l === 'back1')).toHaveLength(1);
    // the popstate our own go() causes must not close anything
    const other = m.register(() => closed++);
    t.popstate();
    expect(closed).toBe(0);
    expect(m.depth()).toBe(1);
    other.release();
  });

  it('stacks: Back closes the newest first, one per swipe', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const order: string[] = [];
    m.register(() => order.push('a'), () => false);
    m.register(() => order.push('b'), () => false);
    t.popstate();
    expect(order).toEqual(['b']);
    t.popstate();
    expect(order).toEqual(['b', 'a']);
    expect(m.depth()).toBe(0);
  });

  it('an overlay that closes out of order leaves its entry to be drained, not stranded', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const a = m.register(() => {});
    const order: string[] = [];
    m.register(() => order.push('b'), () => false);
    a.release(); // lower one closes first
    expect(t.log.filter((l) => l.startsWith('back'))).toHaveLength(0);
    t.popstate(); // Back closes b, and steps over a's stale entry
    expect(order).toEqual(['b']);
    expect(t.log).toContain('back1');
    expect(m.depth()).toBe(0);
  });

  it('both closing in the same tick unwind both entries in one go', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const a = m.register(() => {});
    const b = m.register(() => {});
    a.release();
    b.release();
    expect(t.log.filter((l) => l.startsWith('back'))).toEqual(['back2']);
  });

  it('never walks history if the page moved on (a link inside the overlay)', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const h = m.register(() => {});
    t.setHref('https://x.test/locked');
    h.release();
    expect(t.log.filter((l) => l.startsWith('back'))).toHaveLength(0);
  });

  it('never walks history while a page move is loading: that would cancel it (#1791)', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const h = m.register(() => {});
    t.setMoving(true);
    h.release();
    expect(t.log.filter((l) => l.startsWith('back'))).toHaveLength(0);
    expect(m.depth()).toBe(0);
  });

  it('a dialog that refuses to close gets its entry back', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    m.register(() => {} /* confirm cancelled: stays open */, () => true);
    t.popstate();
    expect(m.depth()).toBe(0);
    t.runTimers();
    expect(m.depth()).toBe(1);
    expect(t.log.filter((l) => l === 'push')).toHaveLength(2);
  });

  it('does not re-push when it did close', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    m.register(() => {}, () => false);
    t.popstate();
    t.runTimers();
    expect(m.depth()).toBe(0);
  });

  it('a popstate with nothing open is ignored (forward navigation)', () => {
    const t = makeEnv();
    createBackManager(t.env);
    t.popstate();
    expect(t.log).toEqual([]);
  });

  it('an expected popstate that never came does not swallow a real Back later', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    let closed = 0;
    const first = m.register(() => {});
    first.release(); // go(-1) with no event (e.g. no entry to go to)
    t.advance(5000);
    m.register(() => closed++, () => false);
    t.popstate();
    expect(closed).toBe(1);
  });

  it('releasing twice is harmless', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    const h = m.register(() => {});
    h.release();
    h.release();
    expect(t.log.filter((l) => l === 'back1')).toHaveLength(1);
  });

  // #1791: New song, Start. The sheet closed and asked for the song's page in
  // the same moment, and giving the entry back cancelled the page move.
  describe('leave: close, then go to another page', () => {
    it('goes only after the overlay has given its entry back', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      const h = m.register(() => {});
      m.leave(
        () => t.log.push('close'),
        () => t.log.push('go')
      );
      expect(t.log).not.toContain('go');
      h.release(); // React takes the closed overlay off the page a moment later
      expect(t.log).toContain('back1');
      expect(t.log).not.toContain('go');
      t.popstate();
      t.runTimers();
      expect(t.log.filter((l) => ['close', 'back1', 'go'].includes(l))).toEqual(['close', 'back1', 'go']);
    });

    it('goes once, though the fallback timer also fires', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      const h = m.register(() => {});
      let gone = 0;
      m.leave(() => {}, () => gone++);
      h.release();
      t.popstate();
      t.runTimers();
      t.runTimers();
      expect(gone).toBe(1);
    });

    it('still goes when the overlay never gives way', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      m.register(() => {});
      let gone = 0;
      m.leave(() => {}, () => gone++);
      t.runTimers(); // the fallback
      t.runTimers();
      expect(gone).toBe(1);
    });

    it('on a slow phone, waits for a Back that is still on its way', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      const h = m.register(() => {});
      let gone = 0;
      m.leave(() => {}, () => gone++);
      t.advance(990); // the screen was busy: the sheet only now closes
      h.release();
      t.advance(20);
      t.runTimers(); // the fallback comes due before our Back arrives
      t.runTimers();
      expect(gone).toBe(0);
      t.popstate();
      t.runTimers();
      expect(gone).toBe(1);
    });

    it('is not held up by an earlier Back that never came', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      m.register(() => {}).release(); // no popstate follows
      t.advance(5000);
      const h = m.register(() => {});
      let gone = 0;
      m.leave(() => {}, () => gone++);
      h.release();
      t.popstate();
      expect(gone).toBe(0); // queued behind the router's own listener
      t.runTimers();
      expect(gone).toBe(1);
    });

    it('goes straight away when nothing is open', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      const order: string[] = [];
      m.leave(() => order.push('close'), () => order.push('go'));
      expect(order).toEqual(['close', 'go']);
    });

    it('waits for its own overlay only: one that opens as it closes does not hold it', () => {
      const t = makeEnv();
      const m = createBackManager(t.env);
      const h = m.register(() => {});
      let gone = 0;
      m.leave(() => {}, () => gone++);
      h.release();
      m.register(() => {});
      t.popstate();
      t.runTimers();
      expect(gone).toBe(1);
      expect(m.depth()).toBe(1);
    });
  });

  it('a real Back soon after a close is not mistaken for our own', () => {
    const t = makeEnv();
    const m = createBackManager(t.env);
    let closed = 0;
    const first = m.register(() => {});
    first.release();
    t.popstate(); // our own go() arrives with nothing open
    expect(t.hasListener()).toBe(false);
    m.register(() => closed++, () => false);
    t.popstate(); // the person's Back
    expect(closed).toBe(1);
  });
});

describe('the browser side', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opening an overlay ends a page move that was loading, as the router drops it', () => {
    const pushState = vi.fn();
    vi.stubGlobal('window', { location: { href: 'https://x.test/home' }, history: { pushState } });
    const env = browserBackEnv();
    pageMove.start('/opportunities', 'push');
    expect(env.moving()).toBe(true);
    env.push();
    expect(pushState).toHaveBeenCalledTimes(1);
    expect(env.moving()).toBe(false);
  });
});
