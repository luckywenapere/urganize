import type { Db } from '@/lib/supabase/database';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createAdminClient, requireActiveAuthenticatedUser } from '@/app/api/_shared/auth';
import { ensureProjectAccess, type ProjectRow } from '@/lib/feedback/server';

export type TeamAuth = { error: NextResponse } | { user: User; admin: Db };

/** A signed-in team member and the service client, or the error to return. */
export async function teamAuth(request: NextRequest): Promise<TeamAuth> {
  const auth = await requireActiveAuthenticatedUser(request);
  if ('error' in auth) return { error: auth.error as NextResponse };
  const admin = createAdminClient(auth.supabaseUrl);
  if (!admin) return { error: NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 }) };
  return { user: auth.user, admin };
}

export type ProjectGate = { error: NextResponse } | { user: User; admin: Db; project: ProjectRow };

/** teamAuth plus the project, checked for read or write. */
export async function projectGate(request: NextRequest, projectId: string, write: boolean): Promise<ProjectGate> {
  const auth = await teamAuth(request);
  if ('error' in auth) return auth;
  const access = await ensureProjectAccess(auth.admin, projectId, auth.user, write);
  if ('error' in access) return access;
  return { ...auth, project: access.project };
}

export function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null);
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}
