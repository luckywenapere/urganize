import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shouldRevealField } from '@/lib/keyboard-viewport';

// Sheets and pop-ups stay above the phone keyboard (#1662).
//
// One rule in app/globals.css does the work for every sheet: while the
// keyboard is up, the fixed frame holding the dialog being typed in shrinks to
// the part of the screen still visible, and the panel scrolls. That rule finds
// a sheet by ONE marker, aria-modal="true" (DialogPanel sets it). A sheet that
// has a field and no marker is the one that would put its field behind the
// keyboard again, so that is what this test refuses.
//
// If this failed on your change: wrap the panel in DialogPanel (or give it
// role="dialog" aria-modal="true"), directly inside its fixed frame or one
// level down.

const APP_ROOT = join(__dirname, '..');

function collectTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectTsx(full, out);
    else if (entry.name.endsWith('.tsx') && !/\.test\./.test(entry.name)) out.push(full);
  }
  return out;
}

/** A box (not a tap-to-close backdrop button) pinned over the whole screen. */
const FULL_SCREEN_FRAME = /<div\b[^>]*?className=[^>]*?\bfixed\b[^>]*?(\binset-0\b|\binset-y-0\b|\binset-x-0\b[^>]*?\btop-0\b|\btop-0\b[^>]*?\binset-x-0\b)/;
/** Something that raises the keyboard. */
const TYPING_FIELD = /<input\b(?![^>]*type=["'](checkbox|radio|file|range|hidden|submit|button)["'])|<textarea\b|<Input\b|<Textarea\b|contentEditable/;
const DIALOG_MARKER = /aria-modal=["{]?["']?true|<DialogPanel\b/;

describe('sheets with a field are marked as dialogs', () => {
  it('positive control: the patterns still match a real sheet', () => {
    const known = readFileSync(join(APP_ROOT, 'components/between-releases/StartNextSheet.tsx'), 'utf8');
    expect(FULL_SCREEN_FRAME.test(known)).toBe(true);
    expect(TYPING_FIELD.test(known)).toBe(true);
    expect(DIALOG_MARKER.test(known)).toBe(true);
  });

  it('every full-screen sheet with a typing field carries aria-modal', () => {
    const files = [...collectTsx(join(APP_ROOT, 'components')), ...collectTsx(join(APP_ROOT, 'app'))];
    const unmarked = files
      .filter((file) => {
        const source = readFileSync(file, 'utf8');
        return FULL_SCREEN_FRAME.test(source) && TYPING_FIELD.test(source) && !DIALOG_MARKER.test(source);
      })
      .map((file) => relative(APP_ROOT, file).split('\\').join('/'));
    expect(unmarked).toEqual([]);
  });

  it('globals.css still carries the rule, for all three frame shapes', () => {
    const css = readFileSync(join(APP_ROOT, 'app/globals.css'), 'utf8');
    expect(css).toContain(":root[data-keyboard-open='true'] .fixed[aria-modal='true']:focus-within");
    expect(css).toContain(".fixed:has(> [aria-modal='true']:focus-within)");
    expect(css).toContain(".fixed:has(> * > [aria-modal='true']:focus-within)");
    expect(css).toContain('bottom: var(--app-keyboard-inset, 0px);');
    expect(css).toContain('top: var(--app-visual-top, 0px);');
    expect(css).toContain('max-height: var(--app-viewport-height, 100dvh);');
  });
});

describe('shouldRevealField', () => {
  const base = { open: true, editable: true, inDialog: true, sameField: false, sameHeight: false };

  it('reveals a newly focused field in a sheet while the keyboard is up', () => {
    expect(shouldRevealField(base)).toBe(true);
  });

  it('reveals the same field again when the visible height changes', () => {
    expect(shouldRevealField({ ...base, sameField: true })).toBe(true);
  });

  it('leaves the sheet alone once that field and height are handled', () => {
    expect(shouldRevealField({ ...base, sameField: true, sameHeight: true })).toBe(false);
  });

  it('does nothing with the keyboard down, off a field, or outside a sheet', () => {
    expect(shouldRevealField({ ...base, open: false })).toBe(false);
    expect(shouldRevealField({ ...base, editable: false })).toBe(false);
    expect(shouldRevealField({ ...base, inDialog: false })).toBe(false);
  });
});
