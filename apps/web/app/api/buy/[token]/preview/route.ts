import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/feedback/server';
import { previewUrl } from '@/lib/song-sales-server';

/**
 * The audio behind the buy page's preview (#1544). PUBLIC, a redirect to a
 * five-minute signed link. The page stops playing at 30 seconds; this does not
 * cut the file, so it is a taste, not protection.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createServiceClient();
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  const url = await previewUrl(admin, token);
  if (!url) return NextResponse.json({ error: 'This song is not on sale right now.' }, { status: 404 });
  const response = NextResponse.redirect(url, 302);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
