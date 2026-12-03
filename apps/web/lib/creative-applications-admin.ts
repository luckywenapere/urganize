// The admin's view of a creative application (issue #1507). Pure and
// client-safe: the admin page and the two admin routes share it.

import { CREATIVE_KIND_LABELS, normalizeKinds } from './creative-portal';

export const CREATIVE_APPLICATION_COLUMNS =
  'id,name,kinds,work_url,min_price_kobo,contact,contact_kind,note,status,invite_id,reviewed_at,created_at';

export type CreativeApplicationStatus = 'new' | 'approved' | 'declined';

export type CreativeApplication = {
  id: string;
  name: string;
  kinds: string[];
  workUrl: string;
  minPriceKobo: number;
  contact: string;
  contactKind: 'email' | 'whatsapp';
  note: string | null;
  status: CreativeApplicationStatus;
  inviteUrl: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export function toCreativeApplication(
  row: Record<string, unknown>,
  inviteUrls: Map<string, string> = new Map()
): CreativeApplication {
  const status = row.status === 'approved' || row.status === 'declined' ? row.status : 'new';
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    kinds: normalizeKinds(row.kinds).map((kind) => CREATIVE_KIND_LABELS[kind]),
    workUrl: String(row.work_url || ''),
    minPriceKobo: Number(row.min_price_kobo) || 0,
    contact: String(row.contact || ''),
    contactKind: row.contact_kind === 'email' ? 'email' : 'whatsapp',
    note: typeof row.note === 'string' && row.note ? row.note : null,
    status,
    inviteUrl: row.invite_id ? inviteUrls.get(String(row.invite_id)) ?? null : null,
    reviewedAt: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
    createdAt: String(row.created_at || ''),
  };
}
