import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, flagOffResponse, isPitchingFeatureEnabled } from '@/app/api/curator/_shared';
import {
  MAX_APPLICATIONS_PER_CONTACT_PER_DAY,
  MAX_APPLICATIONS_PER_IP_PER_HOUR,
  looksLikeBot,
} from '@/lib/curator-applications';
import { hashIp, requestIp } from '@/lib/curator-applications-server';
import { CREATIVE_KIND_LABELS, parseCreativeApplication } from '@/lib/creative-portal';
import { CREATIVE_APPLICATIONS_TABLE } from '@/lib/creative-portal-server';

// POST /api/curator/creative/apply — a designer, content creator, PR person,
// video maker, ads person or influencer applies to take jobs (issue #1507).
// No sign-in. The same quiet spam guard as the curator form next door:
//   1. The hidden field is filled, or the form came back too fast: answer as if
//      it worked and save nothing.
//   2. Too many from one network in an hour, or one contact in a day: 429.
//   3. The same contact already waiting: answer with that one, no new row.
// Flag: NEXT_PUBLIC_FEATURE_PITCHING, like every portal route.

export const dynamic = 'force-dynamic';

const HOUR_MS = 60 * 60 * 1000;

type Receipt = { name: string; kinds: string[] };

async function countSince(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  try {
    const { count, error } = await query;
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}

export async function POST(request: NextRequest) {
  if (!isPitchingFeatureEnabled()) return flagOffResponse();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Something went wrong. Please send it again.' }, { status: 400 });
  }

  const parsed = parseCreativeApplication(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });
  const application = parsed.application;
  const receipt: Receipt = {
    name: application.name,
    kinds: application.kinds.map((kind) => CREATIVE_KIND_LABELS[kind]),
  };

  if (looksLikeBot(body)) return NextResponse.json({ application: receipt }, { status: 201 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const client = supabaseUrl ? createAdminClient(supabaseUrl) : null;
  if (!client) {
    return NextResponse.json({ error: 'We could not take applications right now. Please try later.' }, { status: 500 });
  }

  const ipHash = hashIp(requestIp(request.headers));
  const head = { count: 'exact' as const, head: true };
  const [fromNetwork, fromContact] = await Promise.all([
    ipHash
      ? countSince(
          client
            .from(CREATIVE_APPLICATIONS_TABLE)
            .select('id', head)
            .eq('ip_hash', ipHash)
            .gte('created_at', new Date(Date.now() - HOUR_MS).toISOString())
        )
      : Promise.resolve(0),
    countSince(
      client
        .from(CREATIVE_APPLICATIONS_TABLE)
        .select('id', head)
        .eq('contact', application.contact)
        .gte('created_at', new Date(Date.now() - 24 * HOUR_MS).toISOString())
    ),
  ]);
  if (fromNetwork >= MAX_APPLICATIONS_PER_IP_PER_HOUR || fromContact >= MAX_APPLICATIONS_PER_CONTACT_PER_DAY) {
    return NextResponse.json(
      { error: 'We got a lot of applications from you already. Please try again later.' },
      { status: 429 }
    );
  }

  const { data: existing } = await client
    .from(CREATIVE_APPLICATIONS_TABLE)
    .select('id')
    .eq('contact', application.contact)
    .eq('status', 'new')
    .limit(1)
    .maybeSingle();
  if (existing) return NextResponse.json({ application: receipt }, { status: 200 });

  const { error } = await client.from(CREATIVE_APPLICATIONS_TABLE).insert({
    name: application.name,
    kinds: application.kinds,
    work_url: application.workUrl,
    min_price_kobo: application.minPriceKobo,
    contact: application.contact,
    contact_kind: application.contactKind,
    note: application.note,
    status: 'new',
    ip_hash: ipHash,
  });
  if (error) {
    console.error('[creative-apply] insert failed:', error.message);
    return NextResponse.json({ error: 'We could not send that. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ application: receipt }, { status: 201 });
}
