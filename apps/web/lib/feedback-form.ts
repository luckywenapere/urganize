// The feedback form at /feedback (2026-12-02, #1481). Oyin's Google form,
// "Urganize: 5 quick questions", moved onto our own page with the answers in
// our own table (product_feedback_answers). Mock: docs/mocks/feedback-form/mock.html.
//
// Pure: the questions, the rules a sent form must pass, the admin summary, the
// founder email and the CSV export. The route (app/api/feedback/route.ts) and
// the pages only call these.
//
// Question 1 is the "how would you feel if you could no longer use it" test:
// 40% or more "very disappointed" is the usual sign people really need the
// product, so the admin page leads with that share.

export const FEEDBACK_FEELS = ['very', 'somewhat', 'not'] as const;
export type FeedbackFeel = (typeof FEEDBACK_FEELS)[number];

export const FEEDBACK_FEEL_LABEL: Record<FeedbackFeel, string> = {
  very: 'Very disappointed',
  somewhat: 'Somewhat disappointed',
  not: 'Not disappointed',
};

export const FEEDBACK_HELPS = ['call', 'plan_release', 'new_screens'] as const;
export type FeedbackHelp = (typeof FEEDBACK_HELPS)[number];

export const FEEDBACK_HELP_LABEL: Record<FeedbackHelp, string> = {
  call: 'A short call about your last release',
  plan_release: 'Plan a real release in Urganize with us',
  new_screens: 'Give feedback on new screens',
};

export const FEEDBACK_HELP_HINT: Record<FeedbackHelp, string> = {
  call: '15 minutes, on a day that suits you',
  plan_release: 'We set it up together',
  new_screens: 'We send you a link now and then',
};

export const FEEDBACK_QUESTIONS = {
  feel: 'How would you feel if you could no longer use Urganize?',
  mainUse: 'What is the main thing Urganize helps you do?',
  bestFor: 'What type of person would get the most out of Urganize?',
  better: 'What would make Urganize better for you?',
  help: 'How can you help us build Urganize?',
  contact: 'How do we reach you?',
  name: 'Your name or team',
} as const;

export const FEEDBACK_LIMITS = { answer: 2000, name: 120, contact: 200 } as const;

/** The share of "very disappointed" that says people really need Urganize. */
export const FEEDBACK_VERY_BAR = 40;

export type FeedbackInput = {
  feel: FeedbackFeel;
  mainUse: string;
  bestFor: string;
  better: string;
  help: FeedbackHelp[];
  contact: string;
  name: string;
};

export type FeedbackField = 'feel' | 'contact';

export type FeedbackParseResult =
  | { ok: true; value: FeedbackInput; spam: boolean }
  | { ok: false; field: FeedbackField; error: string };

const clean = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const EMAIL_SHAPE = /^\S+@\S+\.\S+$/;

/** An email, or a phone number with at least 7 digits (WhatsApp). */
export function isReachableContact(contact: string): boolean {
  if (EMAIL_SHAPE.test(contact)) return true;
  if (!/^[+\d\s().-]+$/.test(contact)) return false;
  return contact.replace(/\D/g, '').length >= 7;
}

/**
 * Checks a sent form. Anyone can call the route, so nothing from the page is
 * trusted. `website` is a hidden field people never see: a bot that fills it
 * is told it worked and nothing is saved.
 */
export function parseFeedbackInput(body: unknown, options: { signedIn: boolean }): FeedbackParseResult {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  const feel = raw.feel;
  if (typeof feel !== 'string' || !(FEEDBACK_FEELS as readonly string[]).includes(feel)) {
    return { ok: false, field: 'feel', error: 'Pick one to send your answers.' };
  }

  const picked = Array.isArray(raw.help) ? raw.help : [];
  const help = FEEDBACK_HELPS.filter((kind) => picked.includes(kind));

  // The reach-me box only shows once a way to help is ticked; a value left
  // over from unticking is not ours to keep.
  const contact = help.length > 0 ? clean(raw.contact, FEEDBACK_LIMITS.contact) : '';
  if (help.length > 0 && !options.signedIn && !contact) {
    return {
      ok: false,
      field: 'contact',
      error: 'Add an email or WhatsApp number so we can reach you, or untick the boxes.',
    };
  }
  if (contact && !isReachableContact(contact)) {
    return { ok: false, field: 'contact', error: 'Enter an email or a phone number.' };
  }

  return {
    ok: true,
    spam: clean(raw.website, 200) !== '',
    value: {
      feel: feel as FeedbackFeel,
      mainUse: clean(raw.mainUse, FEEDBACK_LIMITS.answer),
      bestFor: clean(raw.bestFor, FEEDBACK_LIMITS.answer),
      better: clean(raw.better, FEEDBACK_LIMITS.answer),
      help,
      contact,
      name: clean(raw.name, FEEDBACK_LIMITS.name),
    },
  };
}

/** One saved answer, as the admin page and the email read it. */
export type FeedbackRow = FeedbackInput & {
  id: string;
  userId: string | null;
  /** The signed-in account's email, when the sender was signed in. */
  accountEmail: string | null;
  createdAt: string;
};

export type FeedbackSummary = {
  total: number;
  veryCount: number;
  /** Whole percent, or null with no answers. */
  veryShare: number | null;
  /** People who ticked at least one way to help. */
  helpers: number;
  helpCounts: Record<FeedbackHelp, number>;
};

export function summarizeFeedback(rows: FeedbackRow[]): FeedbackSummary {
  const helpCounts: Record<FeedbackHelp, number> = { call: 0, plan_release: 0, new_screens: 0 };
  let veryCount = 0;
  let helpers = 0;
  for (const answer of rows) {
    if (answer.feel === 'very') veryCount += 1;
    if (answer.help.length > 0) helpers += 1;
    for (const kind of answer.help) helpCounts[kind] += 1;
  }
  return {
    total: rows.length,
    veryCount,
    veryShare: rows.length === 0 ? null : Math.round((veryCount / rows.length) * 100),
    helpers,
    helpCounts,
  };
}

/** Who sent it, for a subject line or a table: name, account email, or "Someone". */
export function feedbackSender(answer: Pick<FeedbackRow, 'name' | 'accountEmail'>): string {
  return answer.name.trim() || answer.accountEmail?.trim() || 'Someone';
}

/** The email Oyin gets for each answer: subject and the label/value rows. */
export function feedbackAlert(answer: FeedbackRow): {
  subject: string;
  headline: string;
  facts: Array<[string, string]>;
} {
  const sender = feedbackSender(answer);
  const facts: Array<[string, string]> = [['If Urganize went away', FEEDBACK_FEEL_LABEL[answer.feel]]];
  if (answer.help.length > 0) {
    facts.push(['Will help with', answer.help.map((kind) => FEEDBACK_HELP_LABEL[kind]).join('; ')]);
    facts.push(['Reach on', answer.contact || answer.accountEmail || 'Not given']);
  }
  if (answer.mainUse) facts.push(['Main thing it helps with', answer.mainUse]);
  if (answer.bestFor) facts.push(['Who gets the most out of it', answer.bestFor]);
  if (answer.better) facts.push(['Better if', answer.better]);
  if (answer.name) facts.push(['Name or team', answer.name]);
  if (answer.accountEmail) facts.push(['Account', answer.accountEmail]);
  return {
    subject: `Feedback: ${sender} (${FEEDBACK_FEEL_LABEL[answer.feel].toLowerCase()})`,
    headline:
      answer.help.length > 0
        ? `${sender} answered the feedback form and wants to help.`
        : `${sender} answered the feedback form.`,
    facts,
  };
}

const CSV_HEADER = [
  'When',
  'Name or team',
  'Account email',
  'If Urganize went away',
  'Main thing it helps with',
  'Who gets the most out of it',
  'Better if',
  'Will help with',
  'Reach on',
];

function csvCell(value: string): string {
  // A cell starting with = + - @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) || safe !== value ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function feedbackCsv(rows: FeedbackRow[]): string {
  const lines = rows.map((answer) =>
    [
      answer.createdAt,
      answer.name,
      answer.accountEmail ?? '',
      FEEDBACK_FEEL_LABEL[answer.feel],
      answer.mainUse,
      answer.bestFor,
      answer.better,
      answer.help.map((kind) => FEEDBACK_HELP_LABEL[kind]).join('; '),
      answer.contact,
    ]
      .map(csvCell)
      .join(',')
  );
  return [CSV_HEADER.join(','), ...lines].join('\r\n');
}
