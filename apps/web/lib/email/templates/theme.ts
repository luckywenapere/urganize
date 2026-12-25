// Shared colours and fonts for every email body. Plain literals, not theme
// tokens, and a system font stack, for the reasons lib/email-templates.ts spelled
// out and this module inherits:
//
//  - INLINE STYLES / LITERAL COLOURS ONLY. Outlook and several webmail clients
//    strip <style> blocks and none of them resolve var(). react-email inlines
//    everything, which is exactly what mail clients need — but the values still
//    have to be literals here, never CSS custom properties.
//  - ONE WEB FONT, DM Sans, the logo's (founder call, 2026-12-25, #1491). Apple
//    Mail and a few others load it; Gmail and Outlook drop it, so the plain
//    system fonts after it in FONT_STACK are what many people see. Never let
//    anything else depend on <style>. Outlook on Windows turns an unknown first
//    font into Times, so FONT_HEAD gives it Arial instead.
//  - A LIGHT GROUND. Gmail and Outlook apply their own dark-mode inversion to
//    mail, which mangles a dark-designed message far worse than a light one. The
//    brand shows up as the ink/spring accent pair, which survives inversion.

export const INK = '#0d120e';
export const SPRING = '#7fd99a';
export const BODY_TEXT = '#33403a';
export const MUTED_TEXT = '#6b7a72';
export const HAIRLINE = '#e4e9e5';
export const PAGE_BG = '#f6f8f6';
export const CARD_BG = '#ffffff';

export const FONT_STACK =
  "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const FONT_URL = 'https://urganize.co/email/fonts';

/** renderEmail puts this at the end of <head>; React cannot write the Outlook
 *  comments itself. Self-hosted, so opening a mail calls nobody but us. */
export const FONT_HEAD =
  '<!--[if mso]><style>body,table,td,p,a,h1,h2{font-family:Arial,sans-serif !important}</style><![endif]-->' +
  '<!--[if !mso]><!--><style>' +
  [
    [400, 'dm-sans-regular'],
    [700, 'dm-sans-bold'],
  ]
    .map(
      ([weight, file]) =>
        `@font-face{font-family:'DM Sans';font-style:normal;font-weight:${weight};src:url('${FONT_URL}/${file}.woff2') format('woff2')}`
    )
    .join('') +
  '</style><!--<![endif]-->';
