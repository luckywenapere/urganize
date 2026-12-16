import { type Database } from '@/lib/supabase/database';
import { DEFAULT_PROFILE_ROLE, isProfileRole } from '@/lib/profile-roles';
import { NextRequest, NextResponse } from 'next/server';
import { HEARD_FROM_METADATA_KEY, isHeardFromSource } from '@/lib/heard-from';
import { createClient } from '@supabase/supabase-js';
import {
  PROFILE_ONBOARDING_SQL,
  deriveOnboardingRoleFromPersona,
  isOnboardingBiggestHeadache,
  nextProfileRoleForPersona,
  isOnboardingPersona,
  isOnboardingPlanningPreference,
  isOnboardingReleaseProcess,
  isOnboardingProfileStage,
  isOnboardingWhereStuckList,
  isUserRole,
  normalizeOnboardingState,
  type OnboardingApiError,
  type UpdateOnboardingBody,
} from '@/lib/onboarding';
import { isEmailConfigured, sendEmail } from '@/lib/email';
import { notApprovedResponse } from '@/app/api/_shared/paywall';
import { isAppAccessAllowed } from '@/lib/access-gate-server';
import { isOnboardingSequenceEnabled } from '@/lib/email/onboarding-sequence';
import { startOnboardingSequence } from '@/lib/email/sequence-server';

type ProfileOnboardingRecord = {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  onboarding_completed: boolean | null;
  onboarding_step: number | null;
  onboarding_completed_at: string | null;
  onboarding_role: string | null;
  onboarding_persona: string | null;
  onboarding_release_process: string | null;
  onboarding_biggest_headache: string | null;
  onboarding_planning_preference: string | null;
  onboarding_where_stuck: string[] | null;
  onboarding_stage: string | null;
  onboarding_release_id: string | null;
  onboarding_task_id: string | null;
};

type SupabaseConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  serviceRoleKey: string;
};

const ONBOARDING_PROFILE_SELECT =
  'id,name,email,role,onboarding_completed,onboarding_step,onboarding_completed_at,onboarding_role,onboarding_persona,onboarding_release_process,onboarding_biggest_headache,onboarding_planning_preference,onboarding_where_stuck,onboarding_stage,onboarding_release_id,onboarding_task_id';
const TASKS_TABLE = 'tasks';

const isProfileOnboardingSchemaMissing = (error: unknown): boolean => {
  const code = String((error as { code?: string } | null)?.code || '').toUpperCase();
  const message = String((error as { message?: string } | null)?.message || '').toLowerCase();

  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    message.includes('onboarding_') ||
    (message.includes('column') && message.includes('does not exist'))
  );
};

const buildMissingOnboardingSchemaResponse = (error = 'Profile onboarding columns are missing.') =>
  NextResponse.json(
    {
      error,
      sql: PROFILE_ONBOARDING_SQL,
    } satisfies OnboardingApiError,
    { status: 501 }
  );

const getSupabaseConfig = (): SupabaseConfig | null => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return null;
  }

  return { supabaseUrl, supabaseAnonKey, serviceRoleKey };
};

const createAdminClient = (config: SupabaseConfig) => createClient<Database>(config.supabaseUrl, config.serviceRoleKey);

type AdminClient = ReturnType<typeof createAdminClient>;

const getAuthenticatedRequestUser = async (request: NextRequest) => {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      error: NextResponse.json(
        { error: 'Server environment is not configured.' } satisfies OnboardingApiError,
        { status: 500 }
      ),
    };
  }

  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) {
    return {
      error: NextResponse.json({ error: 'Unauthorized.' } satisfies OnboardingApiError, { status: 401 }),
    };
  }

  const authClient = createClient<Database>(config.supabaseUrl, config.supabaseAnonKey);
  const {
    data: { user },
    error,
  } = await authClient.auth.getUser(token);

  if (error || !user?.id) {
    return {
      error: NextResponse.json({ error: 'Unauthorized.' } satisfies OnboardingApiError, { status: 401 }),
    };
  }

  return {
    config,
    user,
    adminClient: createAdminClient(config),
  };
};

const toProfileSeed = (user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}) => {
  const metadata = user.user_metadata || {};
  const nameCandidate =
    String(metadata.name || metadata.full_name || '').trim() ||
    String(user.email || '').split('@')[0] ||
    'User';
  // profiles_role_check refuses anything else, which used to fail the insert.
  const rawRole = String(metadata.role || '').trim();
  const roleCandidate = isProfileRole(rawRole) ? rawRole : DEFAULT_PROFILE_ROLE;
  // profiles.email is required: with no address there is no row to make.
  const email = String(user.email || '').trim().toLowerCase();
  if (!email) return null;

  return {
    id: user.id,
    name: nameCandidate,
    email,
    role: roleCandidate,
    onboarding_completed: false,
    onboarding_step: 1,
    onboarding_completed_at: null,
    onboarding_role: null,
    onboarding_persona: null,
    onboarding_release_process: null,
    onboarding_biggest_headache: null,
    onboarding_planning_preference: null,
    onboarding_where_stuck: null,
    onboarding_stage: null,
    onboarding_release_id: null,
    onboarding_task_id: null,
    updated_at: new Date().toISOString(),
  };
};

const ensureProfileRecord = async (
  adminClient: AdminClient,
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  }
): Promise<{ profile: ProfileOnboardingRecord } | { error: NextResponse }> => {
  const profileResult = await adminClient
    .from('profiles')
    .select(ONBOARDING_PROFILE_SELECT)
    .eq('id', user.id)
    .maybeSingle();

  if (profileResult.error) {
    if (isProfileOnboardingSchemaMissing(profileResult.error)) {
      return { error: buildMissingOnboardingSchemaResponse() };
    }

    return {
      error: NextResponse.json(
        { error: profileResult.error.message || 'Could not load profile onboarding state.' } satisfies OnboardingApiError,
        { status: 500 }
      ),
    };
  }

  if (profileResult.data) {
    return { profile: profileResult.data as ProfileOnboardingRecord };
  }

  const seed = toProfileSeed(user);
  if (!seed) {
    return {
      error: NextResponse.json(
        { error: 'Your account has no email address, so its profile cannot be set up.' } satisfies OnboardingApiError,
        { status: 400 }
      ),
    };
  }
  const insertResult = await adminClient
    .from('profiles')
    .upsert(seed, { onConflict: 'id' })
    .select(ONBOARDING_PROFILE_SELECT)
    .single();

  if (insertResult.error) {
    if (isProfileOnboardingSchemaMissing(insertResult.error)) {
      return { error: buildMissingOnboardingSchemaResponse() };
    }

    return {
      error: NextResponse.json(
        { error: insertResult.error.message || 'Could not initialize profile onboarding state.' } satisfies OnboardingApiError,
        { status: 500 }
      ),
    };
  }

  return { profile: insertResult.data as ProfileOnboardingRecord };
};

const resolveExistingReleaseId = async (
  adminClient: AdminClient,
  userId: string,
  currentReleaseId: string | null
) => {
  const normalizedReleaseId = typeof currentReleaseId === 'string' ? currentReleaseId.trim() : '';
  if (!normalizedReleaseId) {
    return null;
  }

  const currentReleaseResult = await adminClient
    .from('releases')
    .select('id')
    .eq('id', normalizedReleaseId)
    .eq('owner_user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();

  if (currentReleaseResult.error || !currentReleaseResult.data?.id) {
    return null;
  }

  return String(currentReleaseResult.data.id);
};

const resolveExistingTaskId = async (
  adminClient: AdminClient,
  taskId: string | null,
  releaseId: string | null,
  userId: string
) => {
  const normalizedTaskId = typeof taskId === 'string' ? taskId.trim() : '';
  if (!normalizedTaskId) {
    return null;
  }

  const taskResult = await adminClient
    .from(TASKS_TABLE)
    .select('id,release_id,created_by')
    .eq('id', normalizedTaskId)
    .maybeSingle();

  if (taskResult.error || !taskResult.data?.id) {
    return null;
  }

  const taskReleaseId = typeof taskResult.data.release_id === 'string' ? taskResult.data.release_id : null;
  if (!taskReleaseId || (releaseId && taskReleaseId !== releaseId)) {
    return null;
  }

  if (String(taskResult.data.created_by || '') !== userId) {
    return null;
  }

  return String(taskResult.data.id);
};

const syncResumableOnboardingState = async (
  adminClient: AdminClient,
  userId: string,
  profile: ProfileOnboardingRecord
) => {
  const onboarding = normalizeOnboardingState(profile);
  if (onboarding.onboardingCompleted) {
    return onboarding;
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  let shouldPersist = false;
  let nextState = { ...onboarding };

  if (!nextState.onboardingPersona) {
    if (nextState.onboardingStep !== 1) {
      updates.onboarding_step = 1;
      shouldPersist = true;
    }

    nextState.onboardingStep = 1;
  } else if (!nextState.onboardingReleaseProcess || !nextState.onboardingBiggestHeadache) {
    if (nextState.onboardingStep !== 2) {
      updates.onboarding_step = 2;
      shouldPersist = true;
    }

    nextState.onboardingStep = 2;
  }

  const releaseId =
    nextState.onboardingStep >= 4
      ? await resolveExistingReleaseId(adminClient, userId, nextState.releaseId)
      : nextState.releaseId;

  if (nextState.onboardingStep >= 4 && !releaseId) {
    updates.onboarding_step = 3;
    updates.onboarding_release_id = null;
    updates.onboarding_task_id = null;
    shouldPersist = true;

    nextState = {
      ...nextState,
      onboardingStep: 3,
      releaseId: null,
      taskId: null,
    };
  } else {
    if (nextState.releaseId !== releaseId) {
      updates.onboarding_release_id = releaseId;
      shouldPersist = true;
    }

    nextState.releaseId = releaseId;
  }

  const taskId =
    nextState.onboardingStep >= 4
      ? await resolveExistingTaskId(adminClient, nextState.taskId, nextState.releaseId, userId)
      : nextState.taskId;

  if (nextState.taskId !== taskId) {
    updates.onboarding_task_id = taskId;
    shouldPersist = true;
    nextState.taskId = taskId;
  }

  if (shouldPersist) {
    await adminClient.from('profiles').update(updates).eq('id', userId);
  }

  return nextState;
};

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedRequestUser(request);
  if ('error' in auth) {
    return auth.error;
  }

  const profileResult = await ensureProfileRecord(auth.adminClient, auth.user);
  if ('error' in profileResult) {
    return profileResult.error;
  }

  const onboarding = await syncResumableOnboardingState(auth.adminClient, auth.user.id, profileResult.profile);

  return NextResponse.json({
    onboarding,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await getAuthenticatedRequestUser(request);
  if ('error' in auth) {
    return auth.error;
  }

  // Closed sign-up (2026-10-15): onboarding writes (and the welcome sequence
  // they start) wait until the account is let in. GET stays open: the auth
  // store reads it for every signed-in account, held ones included.
  if (!(await isAppAccessAllowed(auth.user.id, auth.user.email, auth.adminClient))) {
    return notApprovedResponse();
  }

  const profileResult = await ensureProfileRecord(auth.adminClient, auth.user);
  if ('error' in profileResult) {
    return profileResult.error;
  }

  const body = (await request.json().catch(() => ({}))) as UpdateOnboardingBody;
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.onboardingStep !== undefined) {
    const step = Number(body.onboardingStep);
    if (!Number.isFinite(step) || step < 1 || step > 5) {
      return NextResponse.json({ error: 'Onboarding step must be between 1 and 5.' } satisfies OnboardingApiError, {
        status: 400,
      });
    }

    updates.onboarding_step = Math.floor(step);
  }

  if (body.onboardingCompleted !== undefined) {
    updates.onboarding_completed = body.onboardingCompleted;
    updates.onboarding_completed_at = body.onboardingCompleted ? new Date().toISOString() : null;
    if (body.onboardingCompleted && updates.onboarding_step === undefined) {
      updates.onboarding_step = 5;
    }
  }

  if (body.onboardingRole !== undefined) {
    if (body.onboardingRole !== null && !isUserRole(body.onboardingRole)) {
      return NextResponse.json({ error: 'Onboarding role is invalid.' } satisfies OnboardingApiError, {
        status: 400,
      });
    }

    updates.onboarding_role = body.onboardingRole;
  }

  if (body.onboardingPersona !== undefined) {
    if (body.onboardingPersona !== null && !isOnboardingPersona(body.onboardingPersona)) {
      return NextResponse.json({ error: 'Onboarding persona is invalid.' } satisfies OnboardingApiError, {
        status: 400,
      });
    }

    const derivedRole = deriveOnboardingRoleFromPersona(body.onboardingPersona);
    if (
      body.onboardingPersona &&
      body.onboardingRole &&
      derivedRole &&
      body.onboardingRole !== derivedRole
    ) {
      return NextResponse.json(
        { error: 'Onboarding role does not match the selected persona.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_persona = body.onboardingPersona;
    if (body.onboardingRole === undefined) {
      updates.onboarding_role = derivedRole;
    }

    // URG-262: a new account's role comes from its answer, not the
    // 'artist-manager' fallback Google sign-in writes. Only when the signup
    // hand-off asks for it, and never over a role an invite gave (see
    // nextProfileRoleForPersona).
    if (body.applyPersonaToRole === true) {
      const nextRole = nextProfileRoleForPersona(profileResult.profile.role, body.onboardingPersona);
      if (nextRole) {
        updates.role = nextRole;
      }
    }
  }

  if (body.onboardingReleaseProcess !== undefined) {
    if (
      body.onboardingReleaseProcess !== null &&
      !isOnboardingReleaseProcess(body.onboardingReleaseProcess)
    ) {
      return NextResponse.json(
        { error: 'Onboarding rollout process is invalid.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_release_process = body.onboardingReleaseProcess;
  }

  if (body.onboardingBiggestHeadache !== undefined) {
    if (
      body.onboardingBiggestHeadache !== null &&
      !isOnboardingBiggestHeadache(body.onboardingBiggestHeadache)
    ) {
      return NextResponse.json(
        { error: 'Onboarding biggest headache is invalid.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_biggest_headache = body.onboardingBiggestHeadache;
  }

  if (body.onboardingPlanningPreference !== undefined) {
    if (
      body.onboardingPlanningPreference !== null &&
      !isOnboardingPlanningPreference(body.onboardingPlanningPreference)
    ) {
      return NextResponse.json(
        { error: 'Onboarding planning preference is invalid.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_planning_preference = body.onboardingPlanningPreference;
  }

  // URG-192. Null is meaningful (clears back to "never asked"), so only an
  // explicit non-null value gets list-validated.
  if (body.onboardingWhereStuck !== undefined) {
    if (
      body.onboardingWhereStuck !== null &&
      !isOnboardingWhereStuckList(body.onboardingWhereStuck)
    ) {
      return NextResponse.json(
        { error: 'Onboarding where-stuck selection is invalid.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_where_stuck = body.onboardingWhereStuck;
  }

  if (body.onboardingStage !== undefined) {
    // 'nothing_planned' too (2026-10-24): "Nothing planned yet" at sign-up.
    if (body.onboardingStage !== null && !isOnboardingProfileStage(body.onboardingStage)) {
      return NextResponse.json(
        { error: 'Onboarding stage is invalid.' } satisfies OnboardingApiError,
        { status: 400 }
      );
    }

    updates.onboarding_stage = body.onboardingStage;
  }

  if (body.releaseId !== undefined) {
    const normalizedReleaseId = typeof body.releaseId === 'string' ? body.releaseId.trim() : '';
    if (body.releaseId !== null && !normalizedReleaseId) {
      return NextResponse.json({ error: 'Rollout id is invalid.' } satisfies OnboardingApiError, {
        status: 400,
      });
    }

    if (normalizedReleaseId) {
      const releaseResult = await auth.adminClient
        .from('releases')
        .select('id')
        .eq('id', normalizedReleaseId)
        .eq('owner_user_id', auth.user.id)
        .is('deleted_at', null)
        .maybeSingle();

      if (releaseResult.error) {
        return NextResponse.json(
          { error: releaseResult.error.message || 'Could not verify onboarding rollout.' } satisfies OnboardingApiError,
          { status: 500 }
        );
      }

      if (!releaseResult.data?.id) {
        return NextResponse.json({ error: 'Rollout not found.' } satisfies OnboardingApiError, {
          status: 404,
        });
      }
    }

    updates.onboarding_release_id = body.releaseId === null ? null : normalizedReleaseId;
  }

  if (body.taskId !== undefined) {
    const normalizedTaskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
    if (body.taskId !== null && !normalizedTaskId) {
      return NextResponse.json({ error: 'Task id is invalid.' } satisfies OnboardingApiError, {
        status: 400,
      });
    }

    if (normalizedTaskId) {
      const expectedReleaseId =
        typeof updates.onboarding_release_id === 'string'
          ? updates.onboarding_release_id
          : body.releaseId !== undefined
            ? body.releaseId
            : profileResult.profile.onboarding_release_id;

      const taskResult = await auth.adminClient
        .from(TASKS_TABLE)
        .select('id,release_id,created_by')
        .eq('id', normalizedTaskId)
        .maybeSingle();

      if (taskResult.error) {
        return NextResponse.json(
          { error: taskResult.error.message || 'Could not verify onboarding task.' } satisfies OnboardingApiError,
          { status: 500 }
        );
      }

      if (!taskResult.data?.id) {
        return NextResponse.json({ error: 'Task not found.' } satisfies OnboardingApiError, {
          status: 404,
        });
      }

      const taskReleaseId = typeof taskResult.data.release_id === 'string' ? taskResult.data.release_id : null;
      if (!taskReleaseId || !expectedReleaseId || taskReleaseId !== expectedReleaseId) {
        return NextResponse.json({ error: 'Task does not belong to the onboarding rollout.' } satisfies OnboardingApiError, {
          status: 400,
        });
      }

      if (String(taskResult.data.created_by || '') !== auth.user.id) {
        return NextResponse.json({ error: 'Task does not belong to the current user.' } satisfies OnboardingApiError, {
          status: 403,
        });
      }
    }

    updates.onboarding_task_id = body.taskId === null ? null : normalizedTaskId;
  }

  if (Object.keys(updates).length === 1) {
    return NextResponse.json({ error: 'No onboarding changes were provided.' } satisfies OnboardingApiError, {
      status: 400,
    });
  }

  const updateResult = await auth.adminClient
    .from('profiles')
    .update(updates)
    .eq('id', auth.user.id)
    .select(ONBOARDING_PROFILE_SELECT)
    .single();

  if (updateResult.error) {
    if (isProfileOnboardingSchemaMissing(updateResult.error)) {
      return buildMissingOnboardingSchemaResponse();
    }

    return NextResponse.json(
      { error: updateResult.error.message || 'Could not update onboarding state.' } satisfies OnboardingApiError,
      { status: 500 }
    );
  }

  // The founder-note welcome email, sent exactly once: this request flipped
  // onboarding_completed to true AND the pre-update profile had it false, so
  // step re-saves and idempotent completion re-PATCHes never re-send. It runs
  // only after the DB write succeeded (a failed update must not email), and
  // it is awaited-but-tolerated: sendEmail never throws (see lib/email.ts),
  // and an unconfigured or failed send changes nothing about the response —
  // email is a courtesy on top of onboarding, never a gate on it.
  const isFirstCompletion =
    body.onboardingCompleted === true && !profileResult.profile.onboarding_completed;
  if (isFirstCompletion && isEmailConfigured()) {
    const recipient = profileResult.profile.email || auth.user.email || '';
    if (recipient && isOnboardingSequenceEnabled()) {
      // The five-email onboarding sequence (2026-09-30): day 1 now, days 2 to 7
      // queued for the morning cron. Its day 1 replaces the welcome note below.
      const { dayOne, queued } = await startOnboardingSequence(auth.adminClient, {
        userId: auth.user.id,
        email: recipient,
        name: profileResult.profile.name || '',
      });
      if (!dayOne.ok && !dayOne.skipped) {
        console.error(`[onboarding-sequence] day 1 failed for ${recipient}`, dayOne.error);
      } else if (dayOne.ok) {
        console.info(`[onboarding-sequence] day 1 sent to ${recipient}, ${queued ?? 0} queued`);
      }
    } else if (recipient) {
      const result = await sendEmail(auth.adminClient, {
        templateId: 'welcome',
        to: recipient,
        props: { recipientName: profileResult.profile.name || '' },
        trigger: 'onboarding_completed',
        recipientUserId: auth.user.id,
        actorUserId: auth.user.id,
      });
      if (!result.ok && !result.skipped) {
        console.error(`[welcome-email] send failed for ${recipient}`, result.error);
      } else if (result.ok) {
        console.info(`[welcome-email] sent to ${recipient}`);
      }
    }
  }

  // "How did you hear about Urganize?" (2026-10-25): optional, so an unknown
  // or missing value is simply dropped. Saved to auth user metadata (no
  // migration), best-effort: a failed write never fails onboarding.
  if (isHeardFromSource(body.heardFrom)) {
    const { error: metadataError } = await auth.adminClient.auth.admin.updateUserById(auth.user.id, {
      user_metadata: { ...(auth.user.user_metadata || {}), [HEARD_FROM_METADATA_KEY]: body.heardFrom },
    });
    if (metadataError) {
      console.error('[onboarding] could not save heard_from', metadataError.message);
    }
  }

  const onboarding = await syncResumableOnboardingState(
    auth.adminClient,
    auth.user.id,
    updateResult.data as ProfileOnboardingRecord
  );

  return NextResponse.json({
    onboarding,
  });
}
