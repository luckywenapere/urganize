import { NextResponse } from 'next/server';
import { releasePreview } from '@/lib/link-preview-pages';
import { linkPreviewResponse } from '@/lib/link-preview-server';
import { load } from '../load';

// The picture a shared release link shows (#1845). Public, like the page, and
// the same 404 for anything the page would not show.
export const maxDuration = 30;

export async function GET(request: Request, context: { params: Promise<{ artist: string; release: string }> }) {
  const { artist, release } = await context.params;
  const page = await load(artist, release);
  if (!page) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return linkPreviewResponse(releasePreview(page), new URL(request.url).searchParams.get('v'));
}
