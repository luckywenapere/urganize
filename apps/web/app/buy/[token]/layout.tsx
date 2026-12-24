import type { Viewport } from 'next';
import { FanGround } from '@/components/fans/FanGround';
import { loadCoverTint } from '@/lib/cover-tint-server';
import { load } from './load';

type Params = { params: Promise<{ token: string }> };

async function readTint(params: Params['params']): Promise<string | null> {
  const { token } = await params;
  const page = await load(token);
  return page.state === 'missing' ? null : loadCoverTint(page.cover);
}

/** Older Safari and Chrome on Android colour the status bar from this tag. */
export async function generateViewport({ params }: Params): Promise<Viewport> {
  const tint = await readTint(params);
  return tint ? { themeColor: tint } : {};
}

export default async function Layout({ params, children }: Params & { children: React.ReactNode }) {
  return (
    <>
      <FanGround tint={await readTint(params)} />
      {children}
    </>
  );
}
