import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/feedback/server';
import { spendDownload } from '@/lib/song-sales-server';

/**
 * A fan downloads the song they bought (#1544). PUBLIC: the download token in
 * the email and on the thank-you screen is the key. Each use counts, five over
 * 30 days. A redirect to a short signed link that saves as "Artist - Song.mp3".
 */
export const dynamic = 'force-dynamic';

function message(text: string, status: number) {
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download</title><style>@font-face{font-family:DM Sans;font-weight:400;src:url(/email/fonts/dm-sans-regular.woff2)}@font-face{font-family:DM Sans;font-weight:700;src:url(/email/fonts/dm-sans-bold.woff2)}</style><body style="font-family:'DM Sans',system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem;color:#1a1611"><p style="font-size:16px;line-height:1.6">${text}</p></body>`;
  return new NextResponse(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createServiceClient();
  if (!admin) return message('Something went wrong on our side. Try again in a minute.', 500);
  const result = await spendDownload(admin, token);
  if (!result.ok) return message(result.message, result.status);
  const response = NextResponse.redirect(result.url, 302);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
