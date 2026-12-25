import { NextResponse } from 'next/server';
import { buyPreview } from '@/lib/link-preview-pages';
import { linkPreviewResponse } from '@/lib/link-preview-server';
import { load } from '../load';

// The picture a shared buy link shows (#1845). Public, like the page.
export const maxDuration = 30;

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const page = await load(token);
  if (page.state === 'missing') return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return linkPreviewResponse(buyPreview(page), new URL(request.url).searchParams.get('v'));
}
