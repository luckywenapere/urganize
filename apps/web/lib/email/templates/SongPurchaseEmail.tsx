import { EmailLayout } from './Layout';
import { Paragraph } from './components';
import { MUTED_TEXT } from './theme';
import { Text } from 'react-email';
import { SONG_DOWNLOAD_DAYS, SONG_DOWNLOAD_LIMIT } from '../../song-sales';

export type SongPurchaseEmailProps = {
  songTitle: string;
  artistName: string;
  /** /api/buy/download/<token>: counts each use, five over 30 days. */
  downloadUrl: string;
};

// Sent to a fan the moment their payment for a song clears (#1544). The same
// link as the thank-you screen, so they can get the song again later. Plain:
// what they bought, one link, how long it works.
export function SongPurchaseEmail({ songTitle, artistName, downloadUrl }: SongPurchaseEmailProps) {
  const by = artistName.trim() ? ` by ${artistName.trim()}` : '';
  return (
    <EmailLayout preview={`${songTitle} is yours`}>
      <Paragraph>Thanks for buying {songTitle}{by}. Your money went straight to the artist.</Paragraph>
      <Paragraph>
        <a href={downloadUrl} style={{ color: '#1a1611', fontWeight: 600 }}>
          Download the song
        </a>
      </Paragraph>
      <Text style={{ margin: 0, color: MUTED_TEXT, fontSize: '13px', lineHeight: '1.6' }}>
        The link works {SONG_DOWNLOAD_LIMIT} times over {SONG_DOWNLOAD_DAYS} days. If it stops working, reply to this email.
      </Text>
    </EmailLayout>
  );
}

export function songPurchaseSubject(props: { songTitle: string }): string {
  return `${props.songTitle} is yours`;
}
