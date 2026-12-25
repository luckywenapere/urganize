import { EmailLayout } from './Layout';
import { UnsubscribeFooter } from './components';
import { FounderNoteBody } from './FounderNote';
import { HolidayEmail } from './HolidayEmail';
import { announcementPreview, announcementSubject, type AnnouncementLook } from '../announcement';

export type AnnouncementEmailProps = {
  subject: string;
  /** What the founder typed in the admin composer, as note-text. */
  body: string;
  recipientName: string;
  includeGreeting: boolean;
  signOff: boolean;
  /** Unset on rows queued before looks existed: the plain note. */
  look?: AnnouncementLook;
  /** Added by sendEmail for unsubscribable categories; the footer link. */
  unsubscribeUrl?: string;
};

// An email written and sent from the admin dashboard (/admin/emails/new). The
// validation lives in ../announcement.ts, which the routes use without React.
export function AnnouncementEmail({
  body,
  recipientName,
  includeGreeting,
  signOff,
  look,
  unsubscribeUrl,
}: AnnouncementEmailProps) {
  if (look === 'holiday') {
    return (
      <HolidayEmail
        preview={announcementPreview(body)}
        body={body}
        recipientName={recipientName}
        includeGreeting={includeGreeting}
        signOff={signOff}
        unsubscribeUrl={unsubscribeUrl}
      />
    );
  }
  return (
    <EmailLayout
      preview={announcementPreview(body)}
      footer={unsubscribeUrl ? <UnsubscribeFooter url={unsubscribeUrl} /> : undefined}
    >
      <FounderNoteBody
        recipientName={recipientName}
        body={body}
        includeGreeting={includeGreeting}
        signOff={signOff}
        signature="Oyin"
      />
    </EmailLayout>
  );
}

export { announcementSubject };
