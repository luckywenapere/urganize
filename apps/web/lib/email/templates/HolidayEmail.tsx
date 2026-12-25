import { Column, Img, Row, Text } from 'react-email';
import { EmailLayout } from './Layout';
import { FounderNoteBody } from './FounderNote';
import { UnsubscribeFooter } from './components';
import { INK, MUTED_TEXT } from './theme';
import { APP_URL } from '../links';

// The holiday card (25 Dec 2026): the picture edge to edge, then a plain note.
// It is a look of the announcement email, picked in the admin composer, so the
// words, the greeting and the unsubscribe link work the way they do there.
//
// The greeting on the picture is also its alt text, because many mail apps
// block pictures until the reader allows them.

const WIDTH = 560;

export type HolidayEmailProps = {
  preview: string;
  body: string;
  recipientName: string;
  includeGreeting: boolean;
  signOff: boolean;
  unsubscribeUrl?: string;
};

export function HolidayEmail({ preview, body, recipientName, includeGreeting, signOff, unsubscribeUrl }: HolidayEmailProps) {
  return (
    <EmailLayout
      preview={preview}
      footer={unsubscribeUrl ? <UnsubscribeFooter url={unsubscribeUrl} /> : undefined}
      cover={
        <Img
          src={`${APP_URL}/images/email/holiday-2026.jpg`}
          alt="Happy holidays from Urganize"
          width={WIDTH}
          style={{ display: 'block', width: '100%', maxWidth: `${WIDTH}px`, height: 'auto', color: INK, fontSize: '22px' }}
        />
      }
    >
      <FounderNoteBody recipientName={recipientName} body={body} includeGreeting={includeGreeting} signOff={false} />
      {signOff ? (
        <Row style={{ marginTop: '26px' }}>
          <Column style={{ width: '59px' }}>
            <Img
              src={`${APP_URL}/email/oyin-wenapere.png`}
              alt=""
              width={46}
              height={46}
              style={{ display: 'block', borderRadius: '23px' }}
            />
          </Column>
          <Column>
            <Text style={{ margin: 0, color: INK, fontSize: '16px', lineHeight: '1.35' }}>
              <strong>Oyin</strong>
              <br />
              <span style={{ color: MUTED_TEXT, fontSize: '14px' }}>and the Urganize team</span>
            </Text>
          </Column>
        </Row>
      ) : null}
    </EmailLayout>
  );
}
