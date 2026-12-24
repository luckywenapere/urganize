import type { Profile } from '@/lib/supabase/client';
import type { SourceLinkProperties } from '@/lib/source-links';
import type {
  ClaimCompletedProperties,
  ClaimPageViewedProperties,
  CreditLinkOpenedProperties,
  CreditSubmittedProperties,
  ProfileLinkSharedProperties,
  ProfilePublishedProperties,
  PublicProfileCtaClickedProperties,
  PublicProfileViewedProperties,
  SignupFromProfileProperties,
} from '@/lib/profile-growth';

/**
 * Audit findings before the PostHog integration:
 * 1. `apps/web/package.json` already included `@vercel/analytics`, but no Mixpanel/PostHog/Segment/Amplitude/Hotjar/FullStory/LogRocket SDKs were installed.
 * 2. The app already had a lightweight local helper at `apps/web/lib/analytics.ts` that stored a small event log in `localStorage`, plus legacy call sites in settings and billing.
 * 3. `apps/web/.env.example` and `apps/web/.env.local` only exposed `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS`; no PostHog keys or hosts were configured yet.
 * 4. Third-party analytics were not injected via `<Script>` tags. The active shell mounted optional Vercel Analytics from `components/app/AppShell.tsx`, while `app/layout.tsx` only injected the theme bootstrap script.
 * 5. Because Windows cannot have both `lib/analytics.ts` and `lib/analytics/events.ts`, the old file-based helper was replaced with a folder-based analytics entrypoint.
 * 6. The first PostHog pass mixed browser and server helpers in one module; the production build now keeps shared event types here, browser capture in `client.ts`, and `posthog-node` server capture in `server.ts`.
 */

type EmptyAnalyticsProperties = Record<string, never>;

export type ReleaseCreatedSource =
  | 'onboarding'
  | 'dashboard'
  | 'empty_state'
  | 'chappi'
  // The UrgAns planner intake, when it creates the release itself (started
  // from a note or an assistant chip rather than an existing release).
  | 'planner'
  // The one-tap test release (NEXT_PUBLIC_FEATURE_TEST_RELEASE) — kept
  // distinct so real-release activation reads are segmentable from test runs.
  | 'test_path';
export type TaskCreatedSource = 'quick_create' | 'inline' | 'detail_panel' | 'onboarding';

/** Self-serve checkout funnel properties. Every field is optional. */
export type SelfServeEventProperties = {
  path?: 'self_serve' | 'concierge' | 'legacy' | 'ask_admin' | null;
  plan?: string | null;
  period?: string | null;
  method?: 'card' | 'transfer' | 'direct_transfer' | 'bachs' | null;
  step?: string | null;
  topic?: string | null;
  kind?: string | null;
  days?: number | null;
  reason?: string | null;
  source?: string | null;
};

export interface AnalyticsEventPropertiesMap {
  /**
   * The session ended without the user asking for it — supabase-js dropped the
   * token itself, almost always after a refresh it could not complete. This is
   * the only signal that tells us whether users are being logged out in the
   * wild, and it exists because four separate paths in lib/auth-store.ts used
   * to do the same thing silently (URG-235).
   *
   * `last_failure_kind` is what the preceding auth failure classified as, when
   * there was one within `last_failure_age_ms` — a `transient` value here means
   * we very likely lost a live session to a bad connection rather than a real
   * revocation.
   */
  auth_session_lost_unexpectedly: {
    last_failure_kind?: 'revoked' | 'transient' | 'unknown';
    last_failure_age_ms?: number;
    was_authenticated: boolean;
  };
  /**
   * A tap that should change the address (the release back arrow, a rollout
   * menu row) had not done so 1.5s later. Reported by lib/nav-stall-watch.ts.
   * Exists because PostHog showed real users rage-clicking those controls with
   * no error, and recordings cannot say whether the router was slow or stuck.
   */
  nav_stalled: {
    label: string;
    waited_ms: number;
    online: boolean;
    auth_loading: boolean | null;
    effective_type?: string;
    rtt_ms?: number;
    downlink_mbps?: number;
    save_data?: boolean;
  };
  /**
   * A tap that should change the address still had not done so 7s later, so the
   * app loaded the destination the ordinary way (what a reload does). Reported
   * by lib/nav-stall-watch.ts; read it beside `nav_stalled`, which fires earlier
   * for the same tap. A high count here is the router freezing in the field.
   */
  nav_recovered: {
    label: string;
    waited_ms: number;
    online: boolean;
  };
  /** First view of the account or team screen (#854). Starts the onboarding clock. */
  onboarding_started: { entry: 'auth' | 'homepage' | 'invite' | 'google' };
  /** Onboarding v3 (#854): account, team, New project. Each carries seconds_since_start when known. */
  onboarding_account_created: { method: 'google' | 'email'; had_referral: boolean; seconds_since_start?: number };
  // Since #1412 the team screen is not a step: 'check_failed' and 'make_failed'
  // are the only ways to see it ('none' was the old default path).
  onboarding_team_viewed: {
    invites: number;
    state: 'invited' | 'none' | 'check_failed' | 'make_failed';
    seconds_since_start?: number;
  };
  onboarding_team_created: { who_for: string; name_edited: boolean; seconds_since_start?: number };
  onboarding_team_joined: { via: 'pending' | 'link' | 'waited' | 'accept_page'; role: string; seconds_since_start?: number };
  onboarding_join_asked: { channel: 'whatsapp' | 'copy'; seconds_since_start?: number };
  onboarding_join_resolved: { waited_seconds: number; seconds_since_start?: number };
  onboarding_music_viewed: { teams: number; joined: boolean; seconds_since_start?: number };
  onboarding_music_added: {
    stage: string;
    kind: string;
    has_date: boolean;
    saved_as: 'record' | 'rollout';
    seconds_since_start?: number;
  };
  onboarding_music_skipped: { seconds_since_start?: number };
  // #1516: the career questions before the account, the invites and the plan picked.
  onboarding_career_answered: { who: string; artists: number; going: string; hardest: string; next: string; seconds_since_start?: number };
  onboarding_career_saved: { who: string; artists: number; rollouts: number; records: number; failed: number; seconds_since_start?: number };
  onboarding_invite_sent: { channel: 'whatsapp' | 'copy'; scoped: boolean };
  onboarding_plan_chosen: { tier: string; interval: string; tab: string };
  onboarding_import_opened: { seconds_since_start?: number };
  onboarding_invite_opened: { seconds_since_start?: number };
  onboarding_trial_sheet_viewed: { tier_shown: string; ios: boolean };
  // #1609: the short screen between onboarding and the plan wall, and its one button.
  onboarding_paywall_intro_viewed: { artists: number };
  onboarding_paywall_intro_continued: { seconds_on_screen: number };
  // #1424: the one tap on the sheet, "Who is this team for?". `saved` is false
  // when the answer could not be written (they still see the plan for it).
  onboarding_trial_sheet_answered: { who_for: 'artist' | 'manager' | 'label'; tier_shown: string; saved: boolean };
  onboarding_trial_sheet_closed: { tier_shown: string; ios: boolean; opened_plans: boolean };
  onboarding_role_selected: { role: 'artist' | 'manager' | 'label' | 'other' };
  onboarding_release_created: {
    release_id: string;
    has_release_date: boolean;
  };
  onboarding_step_skipped: { step: number };
  onboarding_completed: { time_to_complete_seconds: number };
  onboarding_abandoned: { step: number };
  onboarding_spotlight_shown: { step: number; target_selector: string };
  onboarding_spotlight_skipped: { step: number };
  onboarding_task_created_during_flow: { release_id: string; task_id: string };
  onboarding_invite_sent_during_flow: EmptyAnalyticsProperties;
  /** URG-251 funnel (2026-10-14). The read-only week-by-week preview was shown. */
  onboarding_preview_viewed: { release_type: string; weeks: number; activities: number };
  /** Artist import step (2026-10-26): shown, an artist picked, their releases found, skipped, "plan the next release" tapped. */
  onboarding_artist_import_viewed: EmptyAnalyticsProperties;
  onboarding_artist_picked: { provider: string };
  onboarding_artist_imported: { provider: string; releases: number };
  onboarding_artist_import_skipped: EmptyAnalyticsProperties;
  onboarding_artist_plan_next: EmptyAnalyticsProperties;
  /** Artist import for existing accounts (2026-10-26): the dialog opened from `from`, and an artist saved. */
  artist_import_opened: { from: 'artists' | 'artist' };
  artist_import_saved: { provider: string; added: number; created_artist: boolean; onto_match: boolean };
  /** Duplicate artists (#865): the import asked "Add these to X?"; the Artists page offered a pair and how it was answered. */
  artist_import_match_asked: { matches: number };
  /** Add an artist (#882): added by name only, not found on streaming. */
  artist_added_by_name: Record<string, never>;
  /** Paste their link (#1129): a pasted link was read, or refused, in Add artist or the Home popup. */
  artist_link_pasted: { from: 'add_artist' | 'streaming_popup'; ok: boolean };
  artist_duplicate_shown: { pairs: number };
  artist_duplicate_answered: { answer: 'join' | 'dismiss' | 'later' };
  /** Catalogue Get link (2026-10-26): a link was made, or the team hit its daily cap. */
  catalogue_link_made: { existing: boolean };
  catalogue_link_cap_hit: EmptyAnalyticsProperties;
  /** The opt-in step was shown (both toggles start off). */
  onboarding_optin_viewed: EmptyAnalyticsProperties;
  /** A toggle was tapped. `result` is what the device allowed for push. */
  onboarding_optin_toggled: {
    channel: 'push' | 'email';
    on: boolean;
    result?: 'granted' | 'denied' | 'default' | 'unsupported';
  };
  /** The opt-in step was left with these choices. */
  onboarding_optin_choices: { push: boolean; email: boolean };
  /** The typed referral code was not a valid code (never blocks sign-up). */
  onboarding_referral_invalid: EmptyAnalyticsProperties;
  /** "How did you hear about Urganize?" was answered at sign-up. */
  onboarding_heard_from: { source: string };
  /** The paywall was shown, with the plan pre-selected from the persona. */
  onboarding_paywall_viewed: { preselected_tier: string; cards: number; ios_app: boolean };
  /** A swipe card came into view. `index` is 0-based. */
  onboarding_paywall_card_swiped: { index: number; card: string };
  /** "Start my free trial". */
  onboarding_trial_started: { tier: string; interval: string; changed_from_preselected: boolean };
  /** "Questions? Chat with us". */
  onboarding_paywall_chat: EmptyAnalyticsProperties;
  onboarding_welcome_viewed: EmptyAnalyticsProperties;
  onboarding_welcome_go: EmptyAnalyticsProperties;
  /** "Bring your team in" was skipped (URG-274). */
  onboarding_invite_skipped: EmptyAnalyticsProperties;
  /** A rollout offer's "Plan a rollout" (2026-10-24, lib/rollout-offer.ts). */
  rollout_offer_plan: { from: 'home' | 'empty_state' | 'artists_tab' };
  /** Not now on Home's "Got a release coming?". */
  rollout_offer_dismissed: { from: 'home' };
  /** Rollout ideas (2026-10-26, lib/rollout-ideas.ts). A note was added on a
   * rollout's Ideas card, spoken (then read back) or typed. Never the text. */
  idea_added: { via: 'voice' | 'typed'; path: 'chime_in' | 'solo' | 'manager'; note_count: number };
  /** "Ask to chime in" sent to teammates already on the rollout. */
  chime_in_requested: { count: number; artist_ticked: boolean };
  /** "Ask for ideas" invited new people by email (flag NEXT_PUBLIC_FEATURE_IDEA_EMAIL_INVITES). */
  idea_invite_sent: { count: number; artist_invited: boolean };
  /** The owner's "<Name> added an idea" prompt on a planned rollout (flag NEXT_PUBLIC_FEATURE_IDEA_REVIEW_PROMPT). */
  idea_review_prompt: { count: number; action: 'review' | 'dismiss' };
  /** The owner closed a rollout's idea round to write the brief (2026-10-27). */
  idea_round_closed: { idea_count: number };
  /** The brief was approved and the plan is built from it next (2026-10-27). */
  brief_approved: { version: number; open_questions: number };
  /** An invite link to chime in was shared from the Ideas card. */
  chime_in_link_shared: { via: 'whatsapp' | 'copy'; path: 'solo' | 'manager' };
  /** The notes were turned into a plan: 'ai' when the planner built it from
   * the Ideas card, 'manual' when Write it myself was tapped. */
  ideas_plan_drafted: { via: 'ai' | 'manual'; note_count?: number };
  idea_changes_suggested: { adds: number; moves: number };
  idea_changes_applied: { added: number; moved: number };
  onboarding_completion_screen_shown: {
    release_created: boolean;
    task_created: boolean;
    invite_sent: boolean;
  };
  release_created: { release_id: string; source: ReleaseCreatedSource };
  release_opened: { release_id: string };
  /** `deferred` marks a date filled in AFTER creation, from the activities
   * view's SetReleaseDateCard, rather than in the create modal (URG-230).
   * `activities_created` is non-zero when that save also built a rollout
   * plan that had been waiting on the date. `activities_moved` is non-zero
   * when the date changed on a rollout that ALREADY had a plan, and the plan
   * moved with it (2026-09-25, lib/release-plan-dates-server.ts) — the fix for
   * a rename silently stranding a plan behind a stale date. The three are
   * mutually exclusive: a rollout either had no plan (created), was waiting on
   * one (built), or already had one (moved). */
  release_date_set: {
    release_id: string;
    deferred?: boolean;
    activities_created?: number;
    activities_moved?: number;
  };
  release_deleted: { release_id: string; reason?: 'planner_abandoned' };
  playbook_step_completed: {
    release_id: string;
    step_id: string;
    step_title: string;
    is_custom: boolean;
  };
  playbook_step_uncompleted: { release_id: string; step_id: string };
  playbook_step_added: { release_id: string };
  playbook_step_deleted: { release_id: string; was_default: boolean };
  playbook_reordered: { release_id: string };
  playbook_defaults_restored: { release_id: string };
  task_created: {
    release_id: string | null;
    has_assignee: boolean;
    has_due_date: boolean;
    priority: 'urgent' | 'high' | 'medium' | 'low' | 'none';
    source: TaskCreatedSource;
  };
  task_status_changed: {
    task_id: string;
    from_status: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled';
    to_status: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled';
  };
  task_assigned: { task_id: string; assigned_to_self: boolean };
  task_completed: { task_id: string; release_id: string | null; days_until_due: number | null };
  task_overdue_viewed: { task_id: string; days_overdue: number };
  team_member_invited: { role: 'owner' | 'admin' | 'member' | 'guest' };
  task_comment_added: { task_id: string };
  task_view_switched: { view: 'kanban' | 'list' };
  feature_discovered: { feature: string };
  empty_state_cta_clicked: { feature: string; cta_label: string };
  next_action_banner_clicked: { release_id: string; action: string };
  next_action_banner_dismissed: { release_id: string; action: string };
  signup_completed: Record<string, unknown>;
  artist_created: Record<string, unknown>;
  pricing_validation_submitted: Record<string, unknown>;
  // Net Promoter Score (2026-10-11, lib/nps.ts). Server-side, from /api/nps.
  nps_shown: { account_age_days: number };
  nps_dismissed: { dismissals_in_a_row: number };
  nps_submitted: { score: number; category: 'detractor' | 'passive' | 'promoter'; account_age_days: number; surface: string };
  nps_reason_added: { score: number; category: 'detractor' | 'passive' | 'promoter'; reason_length: number };
  trial_started: Record<string, unknown>;
  trial_converted: Record<string, unknown>;
  // Activation funnel timing (2026-07-23): the two numbers that matter while
  // the app is free and the founders onboard teams personally. Both fire
  // server-side, once per account, computed from auth.user.created_at.
  time_to_first_release: { seconds_since_signup: number };
  time_to_first_completed_task: { seconds_since_signup: number };
  /** First real rollout + one teammate invited, within ACTIVATION_WINDOW_DAYS
   * (3) of signup. Server-side, once per account. The rule is
   * lib/activation.ts; `completed_by` is whichever action finished the pair. */
  activated: { seconds_since_signup: number; completed_by: 'release' | 'invite' };
  // UrgAns planner funnel. The question worth answering is where managers drop
  // out of a seven-question intake, and what the plan looked like when it
  // landed: how much of the playbook the answers removed, and whether the
  // model got to tailor the rest. (Until 2026-09-15 the intake produced a
  // draft to review and approve; the scene, approve and discard events went
  // with that step.)
  planner_intake_opened: { source: 'empty_state' | 'note' | 'chip' | 'onboarding' | 'ideas' | 'record' | 'home_path'; has_release: boolean };
  planner_intake_step: { step: number };
  planner_intake_dismissed: { step: number };
  planner_intake_skipped: { step: number };
  // Auto-plan at the end of onboarding (2026-10-17): the build the server
  // starts on its own, how long it took from the rollout's create request,
  // and why it failed when it did.
  plan_auto_started: { release_id: string };
  plan_auto_ready: { release_id: string; ms: number; ai_applied: boolean; task_count: number };
  plan_auto_failed: { release_id: string; code: string };
  plan_auto_retry: { release_id: string };
  planner_plan_created: {
    source: 'empty_state' | 'note' | 'chip' | 'onboarding' | 'ideas' | 'record' | 'home_path';
    release_type: 'single' | 'ep' | 'album';
    task_count: number;
    tasks_removed: number;
    /** Kinds of work left out: chips, the no-budget answer, and what the
     *  model read in the notes, together. */
    exclusions_count: number;
    ai_applied: boolean;
  };
  /** Planner v2 (2026-10-26): UrgAns wrote a plan to preview. `source` says
   *  whether the model's plan passed (ai), passed after code repair
   *  (ai_repaired) or the quick plan stood in (fallback, with its reason). */
  planner_v2_previewed: {
    mode: 'generate' | 'reroll' | 'tweak';
    source: 'ai' | 'ai_repaired' | 'fallback' | null;
    fallback_reason: string | null;
    task_count: number;
    stage: 'making' | 'finished' | 'out';
    budget: string;
  };
  // UrgAns reply action row (2026-08-12): copy / retry / thumbs under each
  // assistant reply. Thumbs are the first structured feedback signal on
  // assistant quality — worth watching once the agent model is wired.
  urgans_reply_action: { action: 'copy' | 'retry' | 'thumbs_up' | 'thumbs_down' | 'speak' };
  /** Voice input for UrgAns (2026-09-25). One transcription attempt and how it
   * ended — `ok`, `empty` (nothing heard) or `error`. Carries NO transcript
   * text, and no clip: this reports the outcome of the act, never its content. */
  urgans_voice_used: {
    outcome: 'ok' | 'empty' | 'error';
    status?: number;
  };
  /** Talk to UrgAns, the live voice call (2026-10-11, flag-off). Started, ended
   * (why, how long, how many actions) and failed (at which stage). Never any
   * audio or transcript text. */
  urgans_voice_call_started: { transport: 'realtime' | 'cascade' };
  urgans_voice_call_ended: {
    transport: 'realtime' | 'cascade';
    reason: string;
    minutes: number;
    actions: number;
  };
  urgans_voice_call_failed: { stage: 'mic' | 'session' | 'connect' | 'turn'; status?: number };
  /** The permission gate in use (2026-08-14). `shown` fires when UrgAns
   * proposes a gated action, the other two when the user decides. Watching the
   * approve:cancel ratio per tool is how we find out whether the assistant is
   * proposing the right things — a tool that is mostly cancelled is a tool
   * being reached for wrongly. */
  urgans_confirmation: {
    action: 'shown' | 'approved' | 'cancelled';
    tool: string;
  };
  /** A crash reached a boundary and the user was shown a failure instead of the
   * thing they asked for. `scope` is 'route' for app/error.tsx, or the guarded
   * widget's name for a component boundary ('urgans-rail').
   *
   * Deliberately carries NO error message: messages here can quote API
   * responses, which can contain a teammate's email or a release title, and an
   * error report is not a place to start leaking those. `error_name` (the
   * constructor, e.g. 'TypeError') and `digest` (Next's server-error hash, which
   * is what correlates with the Vercel log) are enough to act on. */
  app_error_shown: {
    scope: string;
    pathname: string;
    error_name: string;
    digest?: string;
  };
  /**
   * An image upload that failed, reported so the founder can see WHICH step
   * broke for which account without asking anyone to open a browser console.
   *
   * The reason this exists: both upload flows already catch everything and set
   * an error string that only the one person looking at the screen ever sees.
   * When a partner says "it doesn't upload", that string is unrecoverable, and
   * you cannot reasonably ask them to press F12.
   *
   * Same privacy rule as app_error_shown above: no file names, no signed URLs,
   * no storage paths. `surface` says which uploader, `step` says how far it got
   * (1 sign, 2 storage PUT, 3 record), `status` is the HTTP status when there
   * was a response at all. That is enough to act on.
   */
  /**
   * The directory funnel: supply, demand and the mechanic that connects them.
   *
   * These are the questions worth asking of a marketplace that is cold by
   * definition, and every one of them is about a count rather than a person.
   * NO SEARCH TEXT, EVER — the search box takes somebody's name, and a private
   * search does not belong in an analytics payload any more than it belongs in
   * a durable row. `results` is bucketed by bucketResultCount for the same
   * reason: zero is the whole signal, and the difference between seven and nine
   * answers nothing while a raw count is one more way to fingerprint a small
   * team.
   *
   * The one signal that drives a decision — a role somebody wanted and nobody
   * had — is ALSO written server-side, because this app has already lost months
   * of events to a content blocker once. See lib/directory-demand.ts.
   */
  directory_profile_listed: {
    visibility: 'directory' | 'public';
    claimed_roles: number;
    has_city: boolean;
  };
  /** Fires on a settled filter, not a keystroke. */
  directory_searched: {
    has_query: boolean;
    role: string | null;
    availability: string | null;
    filtered_by_city: boolean;
    results: '0' | '1-4' | '5-19' | '20+';
  };
  directory_profile_opened: { role: string | null };
  /**
   * The rest of the directory funnel (2026-10-10, spec test 4): a profile page
   * seen, a request sent, a request answered. Built by lib/directory-events.ts
   * from an allowlist: a role from the fixed vocabulary, booleans and one count.
   * No names, no note, no reply text.
   */
  profile_viewed: { surface: 'public_page'; role: string | null; claimed: boolean };
  request_sent: { role: string | null; has_release: boolean };
  request_answered: {
    role: string | null;
    answer: 'interested' | 'passed';
    has_reply: boolean;
    hours_to_answer: number | null;
  };
  /**
   * Urganize emailed a credited collaborator their claim link on its own
   * (lib/claim-auto-email-server.ts, 2026-10-11), or sent the one reminder.
   * Captured server-side from the daily cron, against the rollout owner, since
   * the collaborator has no account. No name, email or role text.
   */
  claim_email_sent: { release_id: string; role_count: number };
  claim_reminder_sent: { release_id: string; first_link_expired: boolean };
  /** The role gaps panel on a scoped release — the retention mechanic. `shown`
   *  against `role_clicked` says whether the rollout plan actually drives
   *  search; `dismissed` against a later `shown` says whether it merely
   *  interrupts, the same pair the planner review nudge is read by. */
  role_gaps_shown: { release_id: string; gaps: number };
  role_gaps_role_clicked: { release_id: string; role: string };
  role_gaps_dismissed: { release_id: string; gaps: number };
  // The checklist before distribution on the rollout (2026-10-11). One event per
  // item done: `fixed` when the check stopped raising it, `ticked` when a
  // warning was ticked off by hand. `item` is the rule's code.
  role_gap_fixed: {
    release_id: string;
    item: string;
    level: 'error' | 'warning';
    how: 'fixed' | 'ticked';
    done: number;
    total: number;
  };
  /** The first steps on a new rollout (URG-293, 2026-10-15). `clicked` names
   *  the step tapped; `dismissed` is the card hidden before every step was done. */
  rollout_first_step_clicked: { release_id: string; step: string; done: number; total: number };
  rollout_first_steps_dismissed: { release_id: string; done: number; total: number };
  /** A face was added or swapped on the roster or a directory record (2026-10-11). */
  profile_photo_saved: {
    surface: 'workspace_logo' | 'curator_photo' | 'artist_photo' | 'person_photo' | 'account_photo';
    replaced?: boolean;
    /** Your own account photo (2026-10-30): where it was added and how. */
    place?: 'onboarding_team' | 'invite_accept' | 'settings';
    source?: 'upload' | 'google';
  };
  /** The invitee photo step was left with Skip (2026-10-30). */
  account_photo_skipped: { place: 'invite_accept'; had_google: boolean };
  asset_upload_failed: {
    surface: 'workspace_logo' | 'curator_photo' | 'artist_photo' | 'person_photo' | 'account_photo';
    step: 1 | 2 | 3;
    status?: number;
    reason: string;
  };
  /**
   * The Catalogue artist page (2026-10-02). What teams do BETWEEN rollouts is
   * the whole point of the page, so `artist_page_viewed` carries how much the
   * artist has, and `artist_page_action` says which door was used. No names and
   * no text: ids and counts only.
   */
  artist_page_viewed: {
    artist_id: string;
    releases: number;
    /** Dropped Oct 17, 2026 with the artist page's Press kit bar. */
    has_kit?: boolean;
  };
  artist_page_action: {
    artist_id: string;
    /** open_epk stopped firing Oct 17, 2026 (Press kit bar removed).
     *  up_next and new_record came with the page redesign (#866): taps on
     *  the Up next card and the New record button. */
    action: 'open_epk' | 'open_release' | 'new_rollout' | 'up_next' | 'new_record';
  };
  /** The Artists list's Next drop banner (#878): a tap opens that rollout. */
  artists_list_action: { artist_id: string; action: 'spotlight' };
  /** The chat card on Home on a computer (#1295): a message sent from the box
   *  or a suggestion, and whether it went to a rollout's chat. No text. */
  home_chat_sent: { source: 'box' | 'suggestion'; about: 'rollout' | 'everything'; files: number };
  /**
   * Your path on Home (#1614 step 5). Viewed: once per person, drop and
   * phase in a browser (lib/home/rollout-path-viewed.ts). Step opened: Continue. Step done: a step turned done
   * while Home was open, and how (a tap on the path, the assistant by chat or
   * by voice, or elsewhere: a teammate or another device). No titles.
   */
  rollout_path_viewed: { phase: 'first_visit' | 'week'; steps: number; open_steps: number; drops: number };
  rollout_path_step_opened: {
    phase: 'first_visit' | 'week';
    step: 'date' | 'plan' | 'invite' | 'first' | 'activity';
    opens: 'date' | 'planner' | 'invite' | 'activity';
  };
  rollout_path_step_done: {
    phase: 'first_visit' | 'week';
    step: 'date' | 'plan' | 'invite' | 'first' | 'activity';
    how: 'tap' | 'typed' | 'voice' | 'elsewhere';
  };
  /** A Try one card under the phone Home's box (#1339). */
  home_try_card: { kind: 'plan' | 'artist' };
  /** The Out now card on Home (#1086): the smart link copied or shared. */
  out_now_link_copied: { release_id: string };
  out_now_link_shared: { release_id: string };
  /**
   * The posting plan (2026-10-27): posts per artist, between releases. Added
   * against marked done is the whole question. Ids and counts only, never the
   * post text.
   */
  posting_plan_post_added: { artist_id: string; source: 'sheet'; has_platform: boolean };
  posting_plan_post_status: {
    artist_id: string;
    status: 'planned' | 'done' | 'skipped';
    source: 'artist_page' | 'home';
  };
  posting_plan_ask_urgans: { artist_id: string };
  /**
   * The next record (2026-10-27): a record still being made. These say whether
   * teams use Urganize between releases, which is why it exists. Ids, counts
   * and stage keys only; no titles, names or notes.
   */
  record_started: {
    artist_id: string;
    source: 'artist_page' | 'home_ask' | 'onboarding';
  };
  /** Home's next-record asks (step 3): which answer was given. */
  record_ask_answered: {
    kind: 'whats_next' | 'session_check';
    answer: 'started' | 'snoozed' | 'happened' | 'moved' | 'cancelled';
  };
  record_edited: {
    record_id: string;
    action:
      | 'turned_into'
      | 'song_added'
      | 'song_stage'
      | 'song_removed'
      | 'session_added'
      | 'session_edited'
      | 'session_removed'
      | 'details'
      | 'cover'
      | 'dropped'
      /** Start making on a project at Idea (2026-11-04, #1074). */
      | 'started_making'
      | 'idea'
      /** A song project's own step, tempo and key, or splits (#1389). */
      | 'project_stage'
      | 'song_facts'
      | 'show_facts'
      /** A music video added inside its song (#1618). */
      | 'video_added'
      /** Share opened the project's feedback link (#1389). */
      | 'shared';
    stage?: 'idea' | 'recording' | 'mixing' | 'done';
    songs?: number;
  };
  /** A task added to a project (2026-11-04, #1074): from a suggestion, typed, or by the AI. */
  project_task_added: {
    source: 'suggestion' | 'manual' | 'ai' | 'checklist';
  };
  /** Plan the rollout on a record (step 4, 2026-10-27): the sheet opened, then Continue. */
  record_rollout: {
    record_id: string;
    step: 'sheet_opened' | 'continued';
    songs: number;
    songs_not_done: number;
  };
  /**
   * The shell's coming-soon screens (design overhaul, 2026-10-04). `viewed`
   * against `interest` is how the next area to build gets chosen: how many
   * people opened it, and how many asked to be told. Area key only.
   */
  coming_soon_viewed: { area: string };
  coming_soon_interest: { area: string };
  /**
   * Share to socials (2026-09-23). `opened` against `made` against `sent` is
   * the whole funnel, and `source` says whether the first-rollout offer earns
   * its interruption. NO TEXT, EVER: not the caption, not the fan link, not
   * the extra line. Those are the person's own words about an unreleased song.
   */
  social_share_opened: {
    release_id: string;
    source: 'first_release' | 'rollout_menu' | 'urgans';
  };
  social_share_made: {
    release_id: string;
    voice: 'artist' | 'team';
    date_mode: 'show' | 'secret';
    has_link: boolean;
    has_line: boolean;
  };
  social_share_sent: {
    release_id: string;
    channel: 'instagram' | 'whatsapp_status' | 'x' | 'snapchat' | 'message';
    /** `x_intent`: opened X's own "write a post" page with the text filled in. */
    method: 'share' | 'download' | 'copy' | 'whatsapp' | 'instagram_dm' | 'more' | 'x_intent';
  };
  /**
   * The invite gate (lib/invite-gate.ts). `shown` each time it opens,
   * `skipped` each time "Skip for now" (or Escape) closes it (2026-10-13).
   * The two side by side say how often the gate is waved off.
   */
  invite_gate_shown: EmptyAnalyticsProperties;
  invite_gate_skipped: EmptyAnalyticsProperties;
  /**
   * The share reward (2026-10-11, lib/share-reward.ts). Server-side, from
   * /api/workspace/share-reward, once per team. `kind` says which way the
   * month went: onto a trial, or onto the end of a paid period.
   */
  share_reward_claimed: {
    kind: 'trial_extended' | 'paid_bonus';
    team_state: string;
  };
  /**
   * The cancel flow (2026-10-14, lib/cancel-flow.ts). Server-side, from
   * /api/billing/cancel-flow, one per recorded step: which screen or offer,
   * the reason and budget band picked. Never the free text people type.
   */
  cancel_flow_event: {
    event: string;
    offer: string | null;
    reason: string | null;
    budget_band: string | null;
    kind: 'trial' | 'paid' | null;
  };
  /**
   * The profile growth loop (2026-10-11): credit link, credit, claim, publish,
   * a public page read, its call to action, the person sharing their own page,
   * and a sign-up that came from it. Every payload is built from an allowlist
   * in lib/profile-growth.ts: no names, no contacts, no release titles, and a
   * slug only for a page its owner published.
   *
   * Server-side (lib/profile-growth-server.ts): credit_submitted,
   * claim_completed, profile_published, public_profile_viewed,
   * public_profile_cta_clicked, signup_from_profile. Browser-side, because a
   * link preview fetches the page on the server before anyone reads it:
   * credit_link_opened, claim_page_viewed, profile_link_shared.
   */
  credit_link_opened: CreditLinkOpenedProperties;
  credit_submitted: CreditSubmittedProperties;
  claim_page_viewed: ClaimPageViewedProperties;
  claim_completed: ClaimCompletedProperties;
  profile_published: ProfilePublishedProperties;
  public_profile_viewed: PublicProfileViewedProperties;
  public_profile_cta_clicked: PublicProfileCtaClickedProperties;
  profile_link_shared: ProfileLinkSharedProperties;
  signup_from_profile: SignupFromProfileProperties;
  /**
   * Short links on urganize.co (2026-11-10, #1185, lib/source-links.ts).
   * Server-side. A tap is anonymous; the sign-up is sent against the new
   * account. Only values from the list in lib/source-links.json.
   */
  source_link_clicked: SourceLinkProperties;
  signup_from_source_link: SourceLinkProperties;
  /**
   * Directory referral invites (2026-10-11, GitHub #834, lib/directory-invites).
   * Server-side, all three sent against the INVITER's id, so "invites sent"
   * and "invites joined" are one person's funnel. No names, emails or slugs:
   * the role, how it went out, and for a join whether they also published.
   * `opened` is reported by the invitee's browser (a link preview never runs
   * it), then captured on the server.
   */
  directory_invite_sent: {
    role: string;
    channel: 'email' | 'link';
    emailed: boolean;
  };
  directory_invite_opened: {
    role: string;
  };
  directory_invite_joined: {
    role: string;
    published: boolean;
  };
  /**
   * Home's Opportunities card (URG-266, lib/home/opportunities-card.ts).
   * Browser-side, one per tap. `target` is what was tapped: an item, See all,
   * or the empty state's button. For an item, where it came from (a matched
   * suggestion or the team's own list), its kind and its place on the card.
   * No titles, funders or names. `shown` is how many items the card had.
   */
  home_opportunity_clicked: {
    target: 'item' | 'see_all' | 'empty';
    source: 'suggested' | 'saved' | null;
    kind: string | null;
    position: number | null;
    shown: number;
  };
  /**
   * Home's One Thing card (URG-320, lib/home/home-four.ts): its green button
   * was tapped. `kind` is what the card held (your task, a plan next move, or a
   * show coming up); `position` its place in the swipe (1 is the top move).
   */
  home_one_thing_clicked: {
    kind: 'task' | 'move' | 'show' | 'ask';
    position: number;
  };
  /** Post-release review (URG-253): seen, answered. No titles or answers. */
  release_review_viewed: {
    thin: boolean;
    total: number;
    done: number;
  };
  release_review_answered: {
    thin: boolean;
  };
  /** "Start the next one" (URG-280): sheet opened, and pre-production started. */
  start_next_opened: {
    source: 'review' | 'home';
  };
  pre_production_started: {
    source: 'review' | 'home';
  };
  /** A project started from New project (2026-11-04, #1074; types since #1389).
   *  stage is what it started as; 'release' hands over to the rollout form. */
  project_started: {
    source: 'review' | 'home' | 'artist_page';
    stage: 'idea' | 'making' | 'song' | 'release' | 'video' | 'deal' | 'show';
  };
  /**
   * Self-serve checkout (2026-10-22, lib/self-serve.ts). One shape for the
   * whole funnel: which path, plan, period and payment method. No amounts of a
   * person's own, no names, no codes typed.
   */
  pricing_plan_clicked: SelfServeEventProperties;
  signup_started_paid: SelfServeEventProperties;
  checkout_started: SelfServeEventProperties;
  checkout_succeeded: SelfServeEventProperties;
  checkout_failed: SelfServeEventProperties;
  payment_method_selected: SelfServeEventProperties;
  promo_applied: SelfServeEventProperties;
  promo_rejected: SelfServeEventProperties;
  dva_shown: SelfServeEventProperties;
  dva_copied: SelfServeEventProperties;
  access_auto_approved: SelfServeEventProperties;
  welcome_viewed: SelfServeEventProperties;
  // Card trial for customers abroad (#1266).
  card_trial_card_page_opened: SelfServeEventProperties;
  card_trial_started: SelfServeEventProperties;
  card_trial_cancelled: SelfServeEventProperties;
  setup_call_clicked: SelfServeEventProperties;
  checklist_step_done: SelfServeEventProperties;
  checklist_dismissed: SelfServeEventProperties;
  nudge_sent: SelfServeEventProperties;
  nudge_clicked: SelfServeEventProperties;
  renewal_reminder_sent: SelfServeEventProperties;
  renewal_clicked: SelfServeEventProperties;
  solo_limit_hit: SelfServeEventProperties;
  upgrade_to_manager_clicked: SelfServeEventProperties;
  help_topic_selected: SelfServeEventProperties;
  /** The Distribute step told a monthly Manager or Label team that
   *  distribution needs a 6-month or yearly plan (only while
   *  DISTRIBUTION_REQUIRES_PREPAY is on), and whether they acted on it. */
  prepay_upsell_shown: SelfServeEventProperties;
  prepay_upsell_accepted: SelfServeEventProperties;
}

export type AnalyticsEventName = keyof AnalyticsEventPropertiesMap;

export type AnalyticsEvent = {
  [Name in AnalyticsEventName]: {
    name: Name;
    properties: AnalyticsEventPropertiesMap[Name];
  };
}[AnalyticsEventName];

export type StoredAnalyticsEvent = {
  id: string;
  name: string;
  userId: string | null;
  timestamp: string;
  payload: Record<string, unknown>;
};

export type AnalyticsIdentity = Pick<Profile, 'id' | 'email' | 'name' | 'role' | 'created_at'> & {
  onboarding_role?: Profile['onboarding_role'];
};

/**
 * PostHog key prefixes. `phc_` is the PROJECT key — public by design, meant to
 * ship in the browser bundle. `phx_` is a PERSONAL API key — a secret that
 * grants API access to the account.
 */
const PROJECT_KEY_PREFIX = 'phc_';
const PERSONAL_KEY_PREFIX = 'phx_';

export type PostHogKeyProblem = {
  /** True when the key must NOT be used at all. */
  fatal: boolean;
  message: string;
};

/**
 * Whether this key is safe and plausible to use as the project token.
 *
 * WHY THIS EXISTS (2026-09-03). `NEXT_PUBLIC_POSTHOG_KEY` was set to a personal
 * API key rather than the project key. Two things went wrong at once, and only
 * the first was visible: posthog-js's `/array/<token>/config` request 404'd so
 * the SDK never initialised and not one event was ever recorded — and, much
 * worse, a secret was compiled into the public client bundle and served to
 * every visitor of the app, as well as being sent to PostHog in a URL query
 * string. It took a Network-tab trace to find, because a dead analytics SDK
 * looks exactly like an analytics SDK with nothing to report.
 *
 * A personal key is therefore REFUSED outright rather than warned about: the
 * whole point is to stop the secret leaving the browser. Anything else that is
 * merely unrecognised is warned about and allowed, because blocking every
 * unknown prefix would silently switch analytics off the day PostHog adds a
 * valid one.
 *
 * The key itself is never included in the message — a warning that prints the
 * secret to the console defeats its own purpose.
 */
export function describePostHogKeyProblem(key: string): PostHogKeyProblem | null {
  const trimmed = key.trim();
  // An absent key is not a problem to report here: both callers already have a
  // "not configured" path that says so more usefully.
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();

  if (lower.startsWith(PERSONAL_KEY_PREFIX)) {
    return {
      fatal: true,
      message:
        `PostHog is misconfigured: the key starts with "${PERSONAL_KEY_PREFIX}", which is a PERSONAL API key. ` +
        'That is a secret and must never be a NEXT_PUBLIC_ value — it is compiled into the browser bundle and ' +
        'served to every visitor. Revoke it in PostHog now, then set the PROJECT API key ' +
        `(it starts with "${PROJECT_KEY_PREFIX}", from Settings -> Project). Analytics stays off until then.`,
    };
  }

  if (!lower.startsWith(PROJECT_KEY_PREFIX)) {
    return {
      fatal: false,
      message:
        `PostHog key does not start with "${PROJECT_KEY_PREFIX}", which is what a project API key looks like. ` +
        'Continuing anyway, but if no events arrive, check Settings -> Project for the right value.',
    };
  }

  return null;
}

let hasReportedKeyProblem = false;

export function getPostHogProjectKey(): string {
  const configured =
    process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ||
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim() ||
    '';

  const problem = describePostHogKeyProblem(configured);
  if (problem) {
    // Once per process: this is called on every capture.
    if (!hasReportedKeyProblem) {
      hasReportedKeyProblem = true;
      if (problem.fatal) {
        console.error(problem.message);
      } else {
        console.warn(problem.message);
      }
    }
    if (problem.fatal) return '';
  }

  return configured;
}

export function createPostHogEvent<Name extends AnalyticsEventName>(
  name: Name,
  properties: AnalyticsEventPropertiesMap[Name]
): AnalyticsEvent {
  return {
    name,
    properties,
  } as AnalyticsEvent;
}
