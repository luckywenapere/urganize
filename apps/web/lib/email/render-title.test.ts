import { describe, expect, it } from 'vitest';
import { renderEmail, withHtmlTitle } from './render';
import { AnnouncementEmail } from './templates/AnnouncementEmail';

describe('withHtmlTitle', () => {
  it('puts the subject in the head', () => {
    expect(withHtmlTitle('<html><head><meta charset="utf-8"></head><body>Hi</body></html>', 'Your plan')).toBe(
      '<html><head><title>Your plan</title><meta charset="utf-8"></head><body>Hi</body></html>',
    );
  });

  it('escapes the subject', () => {
    expect(withHtmlTitle('<head></head>', 'A & B <c> "d"')).toBe('<head><title>A &amp; B &lt;c&gt; &quot;d&quot;</title></head>');
  });

  it('replaces a title that is not the subject', () => {
    expect(withHtmlTitle('<head><title>Preview line</title></head><body><svg><title>Icon</title></svg></body>', 'Subject')).toBe(
      '<head><title>Subject</title></head><body><svg><title>Icon</title></svg></body>',
    );
  });

  it('leaves the html alone with no subject or no head', () => {
    expect(withHtmlTitle('<head></head>', '  ')).toBe('<head></head>');
    expect(withHtmlTitle('<body>Hi</body>', 'New')).toBe('<body>Hi</body>');
  });
});

describe('renderEmail title', () => {
  const element = AnnouncementEmail({
    recipientName: 'Ada',
    subject: 'A quick update from Urganize',
    body: 'A short note.',
    includeGreeting: true,
    signOff: true,
  });

  it('carries the subject as the title, and keeps it out of the plain text', async () => {
    const { html, text } = await renderEmail(element, { title: 'A quick update from Urganize' });
    expect(html).toContain('<title>A quick update from Urganize</title>');
    expect(text).not.toContain('A quick update from Urganize');
  });

  it('keeps react-email\'s own title when no subject is given', async () => {
    const { html } = await renderEmail(element);
    expect(html).not.toContain('<title>A quick update from Urganize</title>');
  });
});
