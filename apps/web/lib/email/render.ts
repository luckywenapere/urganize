import { render, toPlainText } from 'react-email';
import type { ReactElement } from 'react';
import { STILL_LINK_CLASS } from './render-constants';
import { FONT_HEAD } from './templates/theme';

export type RenderedEmail = { html: string; text: string };

// Render an email component to the { html, text } pair Resend needs.
//
// pretty: false on purpose — prettier formatting is a dev nicety that adds
// nothing to a sent message, and calling it is the one thing that would pull
// prettier into this path. A text/plain alternative measurably lowers spam
// scoring, so both parts are always produced from the same component.
//
// THIS MODULE STATICALLY IMPORTS react-email (and so react-dom/server). It must
// only ever be reached through `await import('./render')` from sendEmail — see
// lib/email/index.ts. Reaching it with a static import would drag
// react-dom/server (and prettier) into every one of the ~55 files that pull in
// tasks-server, which imports @/lib/email. That is the cold-start weight the
// hand-rolled transport was built to avoid in the first place.
/** Make the HTML <title> the subject. react-email's <Preview> writes the
 *  preview line into <title>, so it never matched the subject, and spam filters
 *  (SpamAssassin's HTML_TITLE_SUBJ_DIFF) mark that down: it cost a
 *  hello.urganize.co test 2.1 points on mail-tester (2026-12-22). Only the
 *  title inside <head> is touched; an inline SVG icon's own <title> is left
 *  alone. Pure, so it is tested without rendering. */
export function withHtmlTitle(html: string, title: string | undefined): string {
  const clean = (title ?? '').trim();
  if (!clean) return html;
  const headMatch = /<head[^>]*>[\s\S]*?<\/head>/i.exec(html);
  if (!headMatch) return html;
  const escaped = clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const tag = `<title>${escaped}</title>`;
  const head = headMatch[0];
  const nextHead = /<title[^>]*>[\s\S]*?<\/title>/i.test(head)
    ? head.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => tag)
    : head.replace(/<head[^>]*>/i, (m) => m + tag);
  return html.slice(0, headMatch.index) + nextHead + html.slice(headMatch.index + head.length);
}

export async function renderEmail(element: ReactElement, options: { title?: string } = {}): Promise<RenderedEmail> {
  const rendered = withHtmlTitle(await render(element, { pretty: false }), options.title);
  const html = rendered.replace('</head>', () => `${FONT_HEAD}</head>`);
  // A picture's link has no words, so html-to-text would print its bare URL as
  // a stray line. Drop it: the note's own link is right beside it in the text.
  const text = await toPlainText(html, { selectors: [{ selector: `a.${STILL_LINK_CLASS}`, format: 'skip' }] });
  return { html, text };
}
