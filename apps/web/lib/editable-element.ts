const NON_TEXT_INPUT_TYPES = new Set([
  'button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit',
]);

/**
 * True for an element that raises the on-screen keyboard when focused. A
 * keyboard cannot be up with none focused, which is the check that stops a
 * missed iOS resize event (Safari sometimes skips the last one when the
 * keyboard goes down) from leaving the page stuck in its "keyboard open"
 * layout, shifted down with a blank band above it (Nov 2, 2026 report).
 * Takes a plain element shape so it is testable without a DOM.
 */
export function isEditableElement(
  element: { tagName?: string; type?: string; isContentEditable?: boolean } | null | undefined
): boolean {
  if (!element) return false;
  const tag = String(element.tagName ?? '').toUpperCase();
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') return !NON_TEXT_INPUT_TYPES.has(String(element.type ?? 'text').toLowerCase());
  return element.isContentEditable === true;
}
