import type { Metadata } from 'next';
import { MarketplacePageClient } from './MarketplacePageClient';

// Thin server wrapper so the tab gets a real title through the root layout's
// '%s | Urganize' template. The page itself is a client component.
export const metadata: Metadata = {
  title: 'Marketplace',
};

export default function MarketplacePage() {
  return <MarketplacePageClient />;
}
