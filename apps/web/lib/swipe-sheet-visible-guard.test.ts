import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// #1795: the Name row in Settings is drawn on a phone and on a computer, but
// its editor asked the sheet to hide from lg up. On a computer the row opened
// an editor nobody could see. A sheet that is open is drawn at every width.
const source = readFileSync(join(process.cwd(), 'components/shell/swipe/SwipeSheet.tsx'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  ''
);

describe('an open SwipeSheet can be seen at every width', () => {
  it('nothing hides its layer or its panel by screen size', () => {
    // The grab handle is for phones only, so it may hide.
    const withoutHandle = source.replace(/<div className="[^"]*sm:hidden" aria-hidden="true" \/>/, '');
    expect(withoutHandle).not.toBe(source);
    expect(withoutHandle).not.toMatch(/\bhidden\b/);
  });
});
