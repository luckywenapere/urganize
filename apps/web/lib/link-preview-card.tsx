import { LINK_PREVIEW_SIZE, titleSize, type LinkPreviewSong } from './link-preview';

// The picture a shared song link shows (#1845, mock docs/mocks/link-previews).
// Drawn by satori, so inline styles only and every multi-child div is flex.

const { width: W, height: H } = LINK_PREVIEW_SIZE;

export type LinkPreviewArt = {
  /** The cover, square. */
  cover: string;
  /** The same cover blurred to fill the card. */
  backdrop: string;
};

export function renderLinkPreview(input: { song: LinkPreviewSong; art: LinkPreviewArt | null; logo: string }) {
  const { song, art, logo } = input;
  const width = art ? 520 : W - 144;
  const size = titleSize(song.title, width, art ? [116, 84, 64] : [200, 148, 108]);
  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        position: 'relative',
        color: '#fff',
        fontFamily: 'DM Sans',
        backgroundColor: '#0c2a1c',
        ...(art ? {} : { backgroundImage: 'linear-gradient(135deg, #0a1f15 10%, #14482f 60%, #3c8a5e 115%)' }),
      }}
    >
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art.backdrop} alt="" width={W} height={H} style={{ position: 'absolute', top: 0, left: 0 }} />
      ) : null}
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art.cover}
          alt=""
          width={502}
          height={502}
          style={{ position: 'absolute', left: 64, top: 64, borderRadius: 22, boxShadow: '0 24px 60px rgba(0,0,0,0.5)' }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: art ? 624 : 72,
          top: 0,
          width,
          height: H,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'flex-start',
        }}
      >
        <div
          style={{
            display: 'block',
            maxWidth: width,
            fontWeight: 700,
            fontSize: size,
            lineHeight: 1.04,
            letterSpacing: -size * 0.03,
            lineClamp: art ? 3 : 2,
            wordBreak: 'break-word',
          }}
        >
          {song.title}
        </div>
        {song.artistName ? (
          <div
            style={{ display: 'block', maxWidth: width, marginTop: 16, fontWeight: 500, fontSize: 48, lineHeight: 1.2, lineClamp: 1 }}
          >
            {song.artistName}
          </div>
        ) : null}
        {song.action ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              height: 84,
              marginTop: 34,
              paddingLeft: 34,
              paddingRight: 40,
              borderRadius: 42,
              backgroundColor: '#fff',
              color: '#000',
              fontWeight: 600,
              fontSize: 36,
            }}
          >
            {song.action === 'Play' ? (
              <svg width="34" height="34" viewBox="0 0 24 24" style={{ marginRight: 10 }}>
                <path
                  d="M8 5.6v12.8a.9.9 0 0 0 1.37.77l10.2-6.4a.9.9 0 0 0 0-1.54L9.37 4.83A.9.9 0 0 0 8 5.6Z"
                  fill="#000"
                />
              </svg>
            ) : null}
            {song.action}
          </div>
        ) : null}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="" height={34} style={{ position: 'absolute', right: 48, bottom: 36, height: 34 }} />
    </div>
  );
}
