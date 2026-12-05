import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/feedback/server';
import { normalizeFanEmail } from '@/lib/song-sales';
import { appBaseUrl, startCheckout } from '@/lib/song-sales-server';

/**
 * A fan starts paying for a song (#1544). PUBLIC: the buy token is the key and
 * no account is needed. The browser sends only an email; the price is read
 * from the sale here.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createServiceClient();
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const email = normalizeFanEmail(body.email);
  if (!email) return NextResponse.json({ error: 'Enter your email so we can send you the song.' }, { status: 400 });
  const result = await startCheckout(admin, { token, email, base: appBaseUrl(new URL(request.url).origin) });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ authorizationUrl: result.authorizationUrl });
}
