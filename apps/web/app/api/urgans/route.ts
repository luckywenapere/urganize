import { NextRequest, NextResponse } from 'next/server';
import { aiConsentRefusal } from '@/lib/ai-consent-server';
import { requireUrgansAccess } from '@/app/api/_shared/urgans-access';
import { mintPassForUser } from '@/lib/urgans-pass-server';
import { getChappiModelConfig, isChappiEnabled, isChappiModelConfigured } from '@/lib/chappi/config';
import { parseAttachments } from '@/lib/urgans-attachments';
import { executeToolCall, resolveChappiContext } from '@/lib/chappi/dispatch';
import { buildChappiSystemPrompt } from '@/lib/chappi/system-prompt';
import { closeConfirmedAction, runChappiAgent } from '@/lib/chappi/runner';
import {
  isPlaybooksEnabled,
  pickPlaybookCards,
  playbookPromptBlock,
  toPlaybookSource,
  type PlaybookSource,
} from '@/lib/playbooks';
import { loadLivePlaybookCards } from '@/lib/playbooks-server';
import { teamLessonsPromptBlock } from '@/lib/playbook-lessons';
import { loadTeamLessons } from '@/lib/playbook-lessons-server';
import {
  AGENT_ALERT_LOG_LINES,
  completeShadowTrace,
  describeAgentError,
  planChatRouting,
  planCloseoutRouting,
  routingMetadata,
} from '@/lib/chappi/routing';
import { logRoutingTrace } from '@/lib/ai/routing-log';
import {
  URGANS_STREAM_CONTENT_TYPE,
  encodeStreamEvent,
  isUrgansStreamOn,
  requestWantsStream,
  type UrgansStreamEvent,
} from '@/lib/chappi/stream-protocol';
import { getChappiTool } from '@/lib/chappi/tools';
import { parseRecordScope } from '@/lib/chappi/record-scope';
import { recordScopePrompt } from '@/lib/chappi/tool-families/records';
import type {
  ChappiConfirmedAction,
  ChappiMessage,
  ChappiReleaseScope,
  ChappiResponse,
} from '@/lib/chappi/types';
import { getTeamAccessForUser } from '@/lib/team-billing-server';
import { checkUrgansAllowance, recordUrgansAction } from '@/lib/urgans-usage-server';
import { logBillingEvent } from '@/lib/billing-events-server';
import { isCreditsEnabled } from '@/lib/credits/config';
import { creditsStopNotice } from '@/lib/credits/copy';
import { getCreditSnapshot, settleTurn, type CreditSnapshot } from '@/lib/credits/credits-server';
import { canStartTurn, holdCredits, holdOutputTokens, turnCharge } from '@/lib/credits/pricing';
import { randomUUID } from 'node:crypto';
import { usageFromError, type UsageLogContext } from '@/lib/ai/usage-log';
import { recordRequestUsage } from '@/lib/ai/usage-log-server';
import { recordLimitHit } from '@/lib/seats-server';
import { CHAPPI_HISTORY_LIMIT } from '@/lib/chappi/conversation-history';
import { mentionsUrgAns, parseTeamChatRoom, teamChatPrompt, type TeamChatRoom } from '@/lib/team-chat';
import {
  TEAM_CHAT_TABLE,
  insertChangeMessage,
  insertUrgansMessage,
  isTeamChatEnabled,
  loadTeamChatHistory,
  loadTeamChatRow,
  moveChangeStatus,
  pingTeamChat,
  resolveTeamChatRoom,
  storedChangeAction,
  type TeamChatRoomInfo,
} from '@/lib/team-chat-server';
import { chatNameFor } from '@/lib/release-chat-server';
import { loadProfilesByIds } from '@/lib/tasks-server';

// Same budget rationale as the plan routes: the agent's tool rounds +
// model latency must fit inside Vercel's function ceiling, so the loop is
// capped (MAX_ROUNDS in runner.ts) to land a handled response before 60s.
export const maxDuration = 60;

// Cap how much conversation reaches the model, to bound token cost. Shared
// with the client (conversation-history.ts), which trims to the same number
// before sending: a saved chat can run to hundreds of messages, and the model
// never reads past the last twenty either way.
const MAX_MESSAGES = CHAPPI_HISTORY_LIMIT;

// Feature flag — when off, POST 404s so a direct API call can't invoke the
// model either (mirrors the plan routes / generate-status).
function parseMessages(raw: unknown): ChappiMessage[] {
  if (!raw || typeof raw !== 'object') return [];
  const list = (raw as { messages?: unknown }).messages;
  if (!Array.isArray(list)) return [];

  const messages: ChappiMessage[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) {
      const message: ChappiMessage = { id: String((item as { id?: unknown }).id ?? ''), role, content };
      // Attachments belong to the user's own turns only.
      if (role === 'user') {
        const attachments = parseAttachments((item as { attachments?: unknown }).attachments);
        if (attachments.length > 0) message.attachments = attachments;
      }
      messages.push(message);
    }
  }
  return messages;
}

// The optional release scope the client's picker pinned the conversation to.
// Advisory only — every tool re-validates ids against live rows — so shape
// validation (non-empty strings, sane lengths) is all that's needed here.
function parseReleaseScope(raw: unknown): ChappiReleaseScope | null {
  if (!raw || typeof raw !== 'object') return null;
  const scope = (raw as { releaseScope?: unknown }).releaseScope;
  if (!scope || typeof scope !== 'object') return null;
  const id = (scope as { id?: unknown }).id;
  const title = (scope as { title?: unknown }).title;
  if (typeof id !== 'string' || !id.trim() || id.length > 100) return null;
  if (typeof title !== 'string' || !title.trim()) return null;
  return { id: id.trim(), title: title.trim().slice(0, 200) };
}

/**
 * The approve leg of a confirmation. Shape validation only — the tool itself
 * re-validates every id server-side, exactly as it would have on the normal
 * path, so nothing here is trusted beyond "this is the right shape".
 */
function parseConfirmedAction(raw: unknown): ChappiConfirmedAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const action = (raw as { confirmedAction?: unknown }).confirmedAction;
  if (!action || typeof action !== 'object') return null;
  const toolName = (action as { toolName?: unknown }).toolName;
  const args = (action as { args?: unknown }).args;
  if (typeof toolName !== 'string' || !toolName.trim() || toolName.length > 60) return null;
  if (args !== undefined && (typeof args !== 'object' || args === null || Array.isArray(args))) {
    return null;
  }
  return {
    toolName: toolName.trim(),
    args: (args as Record<string, unknown>) ?? {},
  };
}

/**
 * A turn in a team chat (#1483): `room` names the rollout or project chat, and
 * either `messageId` (the asker's saved question, which must tag @UrgAns) or
 * `changeId` (a change card the asker is saying yes to). In a room the
 * conversation is read from the database, never taken from the request.
 */
function parseRoomRequest(raw: unknown): { room: TeamChatRoom; messageId: string | null; changeId: string | null } | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = (raw as { room?: unknown }).room;
  if (!value || typeof value !== 'object') return null;
  const { kind, id, messageId, changeId } = value as Record<string, unknown>;
  const room = parseTeamChatRoom(kind, id);
  if (!room) return null;
  const uuid = (input: unknown) => parseTeamChatRoom('rollout', input)?.id ?? null;
  return { room, messageId: uuid(messageId), changeId: uuid(changeId) };
}

export async function POST(request: NextRequest) {
  if (!isChappiEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }

  const auth = await requireUrgansAccess(request);
  if ('error' in auth) return auth.error;

  // Degraded mode: no capable model configured → tell the client to run the
  // deterministic intent-router. This is what keeps the front door useful
  // before Claude is wired (Phase 4).
  if (!isChappiModelConfigured()) {
    return NextResponse.json({ mode: 'deterministic' } satisfies ChappiResponse);
  }

  // Past this point the person's words go to an AI. Apple's rule 5.1.2(i): they
  // must have agreed first. (The deterministic reply above uses no AI, so it
  // needs no permission.)
  const consentRefusal = await aiConsentRefusal(auth.adminClient, auth.user.id);
  if (consentRefusal) return consentRefusal;

  const body = await request.json().catch(() => null);

  // Team chat mode. Everything that differs from a private chat is decided
  // here: who may ask, what UrgAns reads, and which change may be said yes to.
  const roomRequest = parseRoomRequest(body);
  let roomInfo: TeamChatRoomInfo | null = null;
  let roomChangeAction: ChappiConfirmedAction | null = null;
  let askerName = 'A teammate';
  if (body && typeof body === 'object' && 'room' in body) {
    if (!isTeamChatEnabled() || !roomRequest) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    const resolved = await resolveTeamChatRoom(auth.adminClient, auth.user, roomRequest.room);
    if ('error' in resolved) return resolved.error;
    roomInfo = resolved.info;
    askerName = chatNameFor((await loadProfilesByIds(auth.adminClient, [auth.user.id])).get(auth.user.id)) || askerName;
    if (roomRequest.changeId) {
      const row = await loadTeamChatRow(auth.adminClient, roomInfo.room, roomRequest.changeId);
      const action = row ? storedChangeAction(row) : null;
      if (!row || !action || row.kind !== 'change') return NextResponse.json({ error: 'Not found.' }, { status: 404 });
      if (row.asked_by !== auth.user.id) {
        return NextResponse.json({ error: 'Only the person who asked can say yes to this.' }, { status: 403 });
      }
      roomChangeAction = action;
    } else {
      const row = roomRequest.messageId ? await loadTeamChatRow(auth.adminClient, roomInfo.room, roomRequest.messageId) : null;
      if (!row || row.deleted_at || row.author_kind !== 'person' || row.user_id !== auth.user.id || !mentionsUrgAns(row.content)) {
        return NextResponse.json({ error: 'Tag @AI in your message to ask it.' }, { status: 400 });
      }
    }
  }

  const messages = roomInfo ? await loadTeamChatHistory(auth.adminClient, roomInfo.room).catch(() => []) : parseMessages(body);
  if (messages.length === 0) {
    return NextResponse.json({ error: 'A non-empty messages array is required.' }, { status: 400 });
  }

  // In a room, the action is the one stored on the change card, never one sent.
  const confirmedAction = roomInfo ? roomChangeAction : parseConfirmedAction(body);
  // Only confirmation-gated tools may travel the approve path. Without this,
  // it would be a second, unguarded way to invoke ANY tool by name — the model
  // loop's own validation is bypassed here by design, so the gate has to be
  // re-checked from the registry rather than trusted from the request.
  if (confirmedAction && !getChappiTool(confirmedAction.toolName)?.confirm) {
    return NextResponse.json(
      { error: 'That action does not require confirmation.' },
      { status: 400 }
    );
  }

  const authToken = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const origin = new URL(request.url).origin;

  try {
    const ctx = await resolveChappiContext({
      user: auth.user,
      adminClient: auth.adminClient,
      origin,
      authToken,
      // Only for a credits-only team that holds credits: lets the assistant's own
      // tool calls through the paywall (lib/urgans-pass.ts). Nobody else gets one.
      ...(auth.creditsOnly?.funded ? { urgansPass: mintPassForUser(auth.user.id) } : {}),
    });
    // For the action log: a voice call reaches this route in-process with this
    // header (app/api/urgans/voice/tool); everything else is a typed turn.
    if (request.headers.get('x-urgans-surface') === 'voice') ctx.audit = { source: 'voice' };
    const releaseScope = roomInfo
      ? roomInfo.room.kind === 'rollout'
        ? { id: roomInfo.room.id, title: roomInfo.title }
        : null
      : parseReleaseScope(body);
    // The UrgAns box on a record page files into that record (next record v2).
    // The id is advice from the page's address; recordScopePrompt checks it.
    const recordScopeId = roomInfo ? (roomInfo.room.kind === 'project' ? roomInfo.room.id : null) : parseRecordScope(body);
    const recordLine = recordScopeId ? await recordScopePrompt(ctx, recordScopeId).catch(() => null) : null;
    const built = await buildChappiSystemPrompt(ctx);
    let system = built.prompt;
    if (recordLine) system += `\n\n${recordLine}`;
    // UrgAns playbooks (#1448): the live cards that fit the user's question go
    // into this turn's instructions, and the answer reports which ones. A card
    // read that fails costs the turn nothing: it answers without cards.
    let playbookCards: PlaybookSource[] = [];
    if (isPlaybooksEnabled() && !confirmedAction) {
      const question = [...messages].reverse().find((message) => message.role === 'user')?.content ?? '';
      const picked = pickPlaybookCards(
        question,
        await loadLivePlaybookCards(auth.adminClient).catch(() => [])
      );
      if (picked.length) {
        system += `\n\n${playbookPromptBlock(picked)}`;
        playbookCards = picked.map(toPlaybookSource);
      }
      // Lessons after a release (#1477): what this team saved from its own
      // rollouts. Read by owner, so a lesson never reaches another team.
      const lessons = await loadTeamLessons(auth.adminClient, ctx.releaseOwnerIds ?? [auth.user.id]).catch(() => []);
      const lessonBlock = teamLessonsPromptBlock(lessons);
      if (lessonBlock) system += `\n\n${lessonBlock}`;
    }
    if (releaseScope) {
      system += `\n\nThe user has scoped this conversation to the rollout "${releaseScope.title}" (rollout id: ${releaseScope.id}). Unless they clearly name a different rollout, interpret questions and actions as being about this rollout and pass its id to tools. If the id doesn't resolve, say so instead of guessing.`;
    }
    if (roomInfo) system += `\n\n${teamChatPrompt({ room: roomInfo.room, title: roomInfo.title, askerName })}`;

    if (confirmedAction) {
      // In a room, the card moves from waiting to done first, and only for its
      // asker: zero rows means it was already answered (or another tap got
      // there first), so the change never runs twice.
      if (roomInfo && roomRequest?.changeId) {
        const moved = await moveChangeStatus(auth.adminClient, roomInfo.room, {
          messageId: roomRequest.changeId,
          userId: auth.user.id,
          from: 'pending',
          to: 'confirmed',
        });
        if (!moved) return NextResponse.json({ error: 'This was already answered.' }, { status: 409 });
      }
      // The user clicked Approve. Run exactly this one tool — full per-tool
      // validation (ownership, flags, dependency gates) still applies inside
      // executeToolCall — then let the model write the closing line.
      let result: Awaited<ReturnType<typeof executeToolCall>>;
      try {
        result = await executeToolCall(ctx, confirmedAction.toolName, confirmedAction.args, {
          confirmed: true,
        });
      } catch (error) {
        // A card already marked yes must not read "done" when the change threw.
        if (roomInfo && roomRequest?.changeId) {
          await auth.adminClient
            .from(TEAM_CHAT_TABLE)
            .update({ change_status: 'failed' })
            .eq('id', roomRequest.changeId)
            .eq('change_status', 'confirmed');
          await pingTeamChat(roomInfo.room);
        }
        throw error;
      }
      if (roomInfo && roomRequest?.changeId && !result.ok) {
        await auth.adminClient
          .from(TEAM_CHAT_TABLE)
          .update({ change_status: 'failed' })
          .eq('id', roomRequest.changeId)
          .eq('change_status', 'confirmed');
      }
      const closing = await closeConfirmedAction({
        system,
        messages: messages.slice(-MAX_MESSAGES),
        toolName: confirmedAction.toolName,
        result,
        // Undefined unless the router is live, so this is the call it always was.
        routing: planCloseoutRouting(),
      });
      const closingReply = closing || result.summary;
      let teamChat: { replyId: string | null; changeId: string | null } | undefined;
      if (roomInfo) {
        const replyId = await insertUrgansMessage(auth.adminClient, roomInfo.room, {
          content: closingReply,
          answeringUserId: auth.user.id,
        }).catch(() => null);
        teamChat = { replyId, changeId: roomRequest?.changeId ?? null };
        await pingTeamChat(roomInfo.room);
      }
      return NextResponse.json({
        mode: 'agent',
        // The action already ran; never let a model failure hide its outcome.
        reply: closingReply,
        clientActions: result.ok ? (result.clientAction ? [result.clientAction] : [{ type: 'refresh' }]) : [],
        pendingConfirmation: null,
        briefSections: built.briefSections,
        ...(teamChat ? { teamChat } : {}),
      } satisfies ChappiResponse);
    }

    // Assistant action ceiling. Reached only here, AFTER the confirmedAction
    // branch above has returned, and that placement is the point: the
    // confirmation replay calls the model too (closeConfirmedAction), so
    // checking earlier would bill a user an action for clicking Approve on a
    // permission card. Deterministic mode never reaches this far either — it
    // returns before the body is read.
    //
    // The billable unit is one TURN, not one gateway round: runChappiAgent
    // loops up to MAX_ROUNDS times per turn.
    const team = await getTeamAccessForUser(auth.user.id, auth.user.email);

    // Which model answers. With AI_ROUTER unset this is { mode: 'off' } and the
    // turn below runs exactly as it did before the router existed; in shadow it
    // only records what the router would have chosen; live, it decides. The team
    // is read for its plan ceiling, and by `state` as well as `tier`: `tier`
    // alone reports the uncapped flagship for a trial (see resolveCeiling).
    // Decided BEFORE the credit check because that check is for the model the
    // turn is about to start on; it is a pure decision and costs nothing.
    const trimmed = messages.slice(-MAX_MESSAGES);
    // Decided before the model is chosen: a streamed reply is allowed to be
    // longer, because one that runs out of time is cut off and kept.
    const wantsStream = isUrgansStreamOn() && requestWantsStream(request.headers);
    const plan = planChatRouting({ messages: trimmed, team, streaming: wantsStream });

    // Credits, when switched on, REPLACE the monthly action ceiling: a turn is
    // paid for in credits worked out from the tokens it really used (see
    // lib/credits). With the flag off nothing below this line reads a credit and
    // the ceiling counts turns exactly as it always did. The check sits here for
    // the same reason the ceiling did: after the confirmation branch has
    // returned, so approving a card is never billed.
    const creditsOn = isCreditsEnabled();
    let credits: CreditSnapshot | null = null;
    if (creditsOn && team.primaryWorkspaceId) {
      credits = await getCreditSnapshot(auth.adminClient, {
        workspaceId: team.primaryWorkspaceId,
        ownerUserId: team.ownerUserId,
        team,
      });
      // Unreadable (null) means do not enforce: see credits-server.ts.
      const holdModel = plan.mode === 'on' ? plan.routing.decision.model : (getChappiModelConfig()?.model ?? '');
      // The hold assumes the answer the turn is allowed to write, so a long streamed
      // reply on a top rung is held for what it can really cost.
      const holdOutput = holdOutputTokens(plan.mode === 'on' ? plan.routing.decision.maxOutputTokens : undefined);
      if (credits && !canStartTurn(credits.spendable ?? credits.total, holdCredits(holdModel, holdOutput))) {
        await logBillingEvent(auth.adminClient, {
          workspaceId: team.primaryWorkspaceId,
          ownerUserId: team.ownerUserId,
          actorUserId: auth.user.id,
          type: 'limit_hit',
          metadata: {
            entitlement: credits.overage && credits.overage.capKobo > 0 ? 'urgans_credit_cap' : 'urgans_credits',
            limit: credits.referenceCredits,
            current: credits.total,
            account: credits.account,
          },
        });
        // 'deterministic' with a notice and a 429, exactly as the old ceiling
        // answered: typed commands and chips still work and cost nothing.
        return NextResponse.json(
          {
            mode: 'deterministic',
            notice: creditsStopNotice(credits),
          } satisfies ChappiResponse,
          { status: 429 }
        );
      }
    }

    const capped =
      !creditsOn && team.primaryWorkspaceId
        ? await checkUrgansAllowance(auth.adminClient, {
            workspaceId: team.primaryWorkspaceId,
            ownerUserId: team.ownerUserId,
            tier: team.tier,
          })
        : null;

    if (capped && !capped.allowed) {
      await recordLimitHit(auth.adminClient, {
        workspaceId: team.primaryWorkspaceId ?? '',
        ownerUserId: team.ownerUserId,
        actorUserId: auth.user.id,
        key: capped.key,
        limit: capped.limit,
        current: capped.current,
      });
      // 'deterministic' rather than 'error', deliberately (founder call): the
      // client's fallback keyword router and action chips keep working, so a
      // capped team can still create releases, activities and notes by typing.
      // That path makes no model call, costs us nothing, and is already what
      // production serves whenever no model is configured. The message is
      // carried alongside so the UI can say why.
      return NextResponse.json(
        { mode: 'deterministic', notice: capped.message } satisfies ChappiResponse,
        // 429 is not otherwise emitted by this route — the catch block below
        // maps an upstream 429 down to a 503 — so a 429 here unambiguously
        // means "your ceiling", never "gateway busy".
        { status: 429 }
      );
    }

    // The whole turn, from the model call to the charge. Run the same way whether
    // the answer is streamed or not: only how the result leaves differs.
    const runTurn = async (stream?: {
      onText: (delta: string) => void;
      onAttempt: () => void;
    }): Promise<ChappiResponse> => {
      // One id for the turn: the ledger's spend row and the usage log's rows both
      // carry it, which is how a charge is set beside what the turn cost us.
      const requestId = randomUUID();
      // The AI usage log (lib/ai/usage-log.ts). The release is the one the
      // conversation was scoped to, if any: parseReleaseScope has checked its
      // shape, and the log checks it is a uuid before it is written.
      const usageContext: UsageLogContext = {
        requestId,
        // A turn a voice call asked for (app/api/urgans/voice/tool sets the
        // header) is logged as 'voice'. Only a label on the cost log: the turn,
        // its tools, its guards and its charge are exactly a typed turn's.
        feature: request.headers.get('x-urgans-surface') === 'voice' ? 'voice' : 'chat',
        workspaceId: team.primaryWorkspaceId ?? null,
        ownerUserId: team.ownerUserId ?? null,
        actorUserId: auth.user.id,
        releaseId: releaseScope?.id ?? null,
      };

      let agent: Awaited<ReturnType<typeof runChappiAgent>>;
      try {
        agent = await runChappiAgent({
          ctx,
          system,
          messages: trimmed,
          ...(plan.mode === 'on' ? { routing: plan.routing } : {}),
          ...(stream ?? {}),
        });
      } catch (error) {
        // A failed turn is not charged, but the rounds that did answer before it
        // failed were billed to us, and so may be the attempt that failed. Record
        // them, then fail exactly as before. Never throws.
        const carried = usageFromError(error);
        await recordRequestUsage(auth.adminClient, {
          context: usageContext,
          calls: carried.usageCalls,
          failures: carried.failedCalls,
          creditsCharged: 0,
        });
        throw error;
      }
      const { reply, clientActions, pendingConfirmation, trace, usageCalls } = agent;
      const failedCalls = agent.failedCalls ?? [];

      // The record of what the router did (or, in shadow, would have done). Absent
      // for a turn it did not touch, so that row is what it always was.
      const routed =
        plan.mode === 'on' ? trace : plan.mode === 'shadow' ? (trace ? completeShadowTrace(plan.trace, trace) : plan.trace) : undefined;
      if (plan.mode === 'shadow' && routed) logRoutingTrace(routed, false);
      let metadata: Record<string, unknown> | undefined = routed ? routingMetadata(routed) : undefined;

      // Charged after the turn succeeded, so a gateway failure is never charged.
      // The cost is written onto the turn's billing event as well as the ledger, so
      // a charge the ledger failed to take can be found and reconciled from here.
      let creditsCharged = 0;
      if (creditsOn && credits && team.primaryWorkspaceId) {
        const charge = turnCharge(usageCalls);
        creditsCharged = charge.credits;
        metadata = {
          ...(metadata ?? {}),
          credits: { charged: charge.credits, rodi: Math.round(charge.rodi * 1000) / 1000, assumed: charge.assumed },
        };
        await settleTurn(auth.adminClient, {
          workspaceId: team.primaryWorkspaceId,
          ownerUserId: team.ownerUserId,
          actorUserId: auth.user.id,
          requestId,
          charge,
          calls: usageCalls,
          balances: credits,
        });
      }

      // Recorded for every turn, charged or not: credits may be off, and the cost
      // of a turn is worth knowing either way. Never throws.
      await recordRequestUsage(auth.adminClient, {
        context: usageContext,
        calls: usageCalls,
        failures: failedCalls,
        creditsCharged,
      });

      // Counted after the turn succeeded, so a gateway failure is never charged.
      if (team.primaryWorkspaceId) {
        await recordUrgansAction(auth.adminClient, {
          workspaceId: team.primaryWorkspaceId,
          ownerUserId: team.ownerUserId,
          actorUserId: auth.user.id,
          ...(metadata ? { metadata } : {}),
        });
      }

      // In a room the answer is saved for the whole team, and a change UrgAns
      // offered is stored with its action so only the asker can say yes to it.
      let teamChat: { replyId: string | null; changeId: string | null } | undefined;
      if (roomInfo) {
        const replyId = await insertUrgansMessage(auth.adminClient, roomInfo.room, {
          content: reply,
          answeringUserId: auth.user.id,
        }).catch((error) => {
          console.error('[team-chat] could not save the reply', error instanceof Error ? error.message : error);
          return null;
        });
        const changeId = pendingConfirmation
          ? await insertChangeMessage(auth.adminClient, roomInfo.room, {
              askedBy: auth.user.id,
              pending: pendingConfirmation,
            }).catch((error) => {
              console.error('[team-chat] could not save the change', error instanceof Error ? error.message : error);
              return null;
            })
          : null;
        teamChat = { replyId, changeId };
        await pingTeamChat(roomInfo.room);
      }

      return {
        mode: 'agent',
        reply,
        clientActions,
        // In a room the change card is the saved row, answered by its id.
        pendingConfirmation: roomInfo ? null : pendingConfirmation,
        briefSections: built.briefSections,
        ...(playbookCards.length ? { playbookCards } : {}),
        ...(teamChat ? { teamChat } : {}),
      } satisfies ChappiResponse;
    };

    // Streaming is opt-in on both sides: the server has to be switched on AND the
    // request has to ask, so an old client and a switched-off server both get the
    // plain JSON answer they always did. Everything above this line (auth,
    // validation, the credit and ceiling checks) has already answered as JSON
    // when it was going to refuse, so a stream only ever starts for a turn that
    // is really going to run.
    if (wantsStream) {
      return streamTurn(runTurn);
    }

    return NextResponse.json(await runTurn());
  } catch (error) {
    const { payload, status } = agentErrorResponse(error);
    return NextResponse.json(payload, { status });
  }
}

/**
 * What to answer when the turn failed, and the status to answer it with. Shared
 * by the plain and the streamed paths so a failure reads the same either way.
 */
function agentErrorResponse(error: unknown): { payload: ChappiResponse; status: number } {
  const described = describeAgentError(error);

  // A slow model or a busy gateway is ordinary and logs nothing. An empty
  // balance and a rejected key are things no model can route around and only a
  // person can fix: the user is told the same thing either way, and the log is
  // where it has to be loud.
  if (described.alert) console.error(AGENT_ALERT_LOG_LINES[described.alert], error);

  return { payload: { mode: 'error', error: described.message }, status: described.status };
}

/**
 * The turn as a stream of events (lib/chappi/stream-protocol.ts): text as the
 * model writes it, then one `final` event carrying the answer the route has
 * always sent. The charge is settled inside `runTurn`, before `final`, so the
 * last event means the turn is fully accounted for. A failure is sent as a
 * `final` event too, because the status line was written before it happened.
 */
function streamTurn(runTurn: (stream: { onText: (d: string) => void; onAttempt: () => void }) => Promise<ChappiResponse>) {
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: UrgansStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(encodeStreamEvent(event)));
        } catch {
          // The reader went away. The turn still finishes and is still charged.
        }
      };

      // Text the screen is showing for the round in progress. A new round (or a
      // different model) replaces it, so tell the screen to drop it first.
      let showing = false;
      try {
        const payload = await runTurn({
          onText: (delta) => {
            showing = true;
            send({ type: 'text', delta });
          },
          onAttempt: () => {
            if (!showing) return;
            showing = false;
            send({ type: 'reset' });
          },
        });
        send({ type: 'final', data: payload });
      } catch (error) {
        send({ type: 'final', data: agentErrorResponse(error).payload });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': URGANS_STREAM_CONTENT_TYPE,
      // No caching and no proxy buffering, or the pieces arrive all at once.
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
