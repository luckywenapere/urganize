import { cache } from 'react';
import { createServiceClient } from '@/lib/feedback/server';
import { loadBuyPage, type BuyPage } from '@/lib/song-sales-server';

/** Read once per visit, shared by the layout (its colour) and the page. */
export const load = cache(async (token: string): Promise<BuyPage> => {
  const admin = createServiceClient();
  if (!admin) return { state: 'missing' };
  return loadBuyPage(admin, token);
});
