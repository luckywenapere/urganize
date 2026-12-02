// Builds docs/mocks/feedback-form/mock.html (custom feedback form, issue 1481) from shadcn/ui (new-york) class strings,
// the app's tokens, lucide icons, and Tailwind compiled inline.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0, then: node build.js
const OUT = path.join(__dirname, 'mock.html');
const missing = new Set();
function ic(name, cls = 'size-4') {
  const p = path.join(__dirname, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) { missing.add(name); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`)
    .replace(/\n\s*/g, ' ').trim();
}

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-9 px-4 py-2', sm: 'h-8 rounded-md px-3 text-xs', lg: 'h-11 rounded-md px-8 text-[15px]', icon: 'h-9 w-9' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;

const badgeV = {
  default: 'border-transparent bg-primary text-primary-foreground shadow',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  outline: 'text-foreground border-border',
  success: 'border-transparent bg-primary/15 text-primary',
  warn: 'border-transparent bg-warn/15 text-warn',
};
const Badge = (label, v = 'secondary', icon) =>
  `<span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${badgeV[v]}">${icon ? ic(icon, 'size-3') : ''}${label}</span>`;

const Card = (inner, cls = '') => `<div class="rounded-xl border border-border bg-card text-card-foreground shadow ${cls}">${inner}</div>`;
const CardHeader = (title, desc, right = '') =>
  `<div class="flex items-start justify-between gap-3 p-4 pb-2"><div class="flex flex-col gap-0.5"><div class="font-semibold leading-none tracking-tight">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>${right}</div>`;

const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;

const Progress = (pct, cls = '') =>
  `<div class="relative h-1.5 w-full overflow-hidden rounded-full bg-primary/15 ${cls}"><div class="h-full bg-primary" style="width:${pct}%"></div></div>`;

const Separator = (cls = '') => `<div class="h-px w-full shrink-0 bg-border ${cls}"></div>`;

const tones = {
  AB: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  KO: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  TV: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  DJ: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
};
const Avatar = (i, size = 'h-7 w-7 text-[11px]') =>
  `<span class="relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${tones[i] || 'bg-muted text-muted-foreground'}">${i}</span>`;

const Input = (value, { placeholder = '', icon, cls = '', suffix = '' } = {}) =>
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-9 w-full items-center rounded-lg bg-muted p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ${i === active ? 'bg-background text-foreground shadow' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : v === 'danger' ? 'border-danger/40 bg-danger/[.08] [&_svg]:text-danger' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};



function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 bg-background text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}<div class="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent"></div></div>
    ${bottom ? `<div class="shrink-0 border-t border-border bg-background/95 px-4 pb-6 pt-3 backdrop-blur">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}


// ---------- form pieces ----------
const Radio = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-primary shadow"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span></span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-full border border-input shadow-sm"></span>`;

// A choice row: the whole row is the tap target (48px).
const Choice = (label, on, kind = 'radio', sub = '') =>
  `<label class="flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[15px] ${on ? 'border-primary bg-primary/[.08]' : 'border-input shadow-sm'}">${kind === 'radio' ? Radio(on) : Checkbox(on)}<span class="flex-1"><span class="block">${label}</span>${sub ? `<span class="block text-[12.5px] text-muted-foreground">${sub}</span>` : ''}</span></label>`;

const Textarea = (value, placeholder, { rows = 3, cls = '' } = {}) =>
  `<div class="w-full rounded-md border border-input bg-transparent px-3 py-2 text-[15px] leading-relaxed shadow-sm ${cls}" style="min-height:${rows * 26 + 18}px"><span class="${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

const Q = (n, title, body, { required = false, hint = '', error = '' } = {}) =>
  `<fieldset class="flex flex-col gap-3 ${error ? 'rounded-lg border-l-2 border-danger pl-3' : ''}">
    <legend class="mb-3 flex items-baseline gap-2 text-[16px] font-semibold leading-snug"><span class="text-[13px] font-medium tabular-nums text-muted-foreground">${n}</span><span>${title}${required ? ' <span class="text-danger" aria-hidden="true">*</span>' : ' <span class="font-normal text-muted-foreground">(optional)</span>'}</span></legend>
    ${hint ? `<div class="-mt-2 text-[13px] text-muted-foreground">${hint}</div>` : ''}
    ${body}
    ${error ? `<div class="flex items-center gap-1.5 text-[13px] font-medium text-danger">${ic('circle-alert', 'size-3.5')}${error}</div>` : ''}
  </fieldset>`;

const Logo = () => `<div class="flex items-center gap-2"><span class="grid h-7 w-7 place-items-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground">U</span><span class="text-[15px] font-semibold tracking-tight">Urganize</span></div>`;

const FEEL = ['Very disappointed', 'Somewhat disappointed', 'Not disappointed'];
const HELP = [
  ['A short call about your last release', '15 minutes, on a day that suits you'],
  ['Plan a real release in Urganize with us', 'We set it up together'],
  ['Give feedback on new screens', 'We send you a link now and then'],
];

function Form({ feel = -1, main = '', who = '', better = '', help = [], contact = '', name = '', error = false, compact = false } = {}) {
  const gap = compact ? 'gap-7' : 'gap-9';
  return `<div class="flex flex-col ${gap}">
    ${Q('1', 'How would you feel if you could no longer use Urganize?', `<div class="flex flex-col gap-2" role="radiogroup">${FEEL.map((f, i) => Choice(f, i === feel)).join('')}</div>`, { required: true, error: error ? 'Pick one to send your answers.' : '' })}
    ${Q('2', 'What is the main thing Urganize helps you do?', Textarea(main, 'For example: keep my team on one plan for a release', { rows: 2 }))}
    ${Q('3', 'What type of person would get the most out of Urganize?', Textarea(who, 'For example: a manager with two or three artists', { rows: 2 }))}
    ${Q('4', 'What would make Urganize better for you?', Textarea(better, 'Anything: a missing step, something slow, something confusing', { rows: 3 }))}
    ${Q('5', 'How can you help us build Urganize?', `<div class="flex flex-col gap-2">${HELP.map(([t, s], i) => Choice(t, help.includes(i), 'check', s)).join('')}</div>
      ${help.length ? `<div class="mt-1 flex flex-col gap-2 rounded-lg bg-muted/60 p-3.5">${Label('How do we reach you?')}<div class="text-[12.5px] text-muted-foreground">Email or WhatsApp number. Only used for what you ticked.</div>${Input(contact, { placeholder: 'you@example.com or +234…', icon: 'at-sign' })}</div>` : ''}`, { hint: 'Pick any.' })}
    ${Q('6', 'Your name or team', Input(name, { placeholder: 'For example: Kemi, Rainfall Music' }))}
  </div>`;
}

function Shell({ inner, footer = '', phone = false, url = 'urganize.app/feedback' }) {
  if (phone) return Phone(inner, { bottom: footer });
  return `<div class="w-full overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-2xl">
    <div class="flex h-9 items-center gap-2 border-b border-border bg-muted/60 px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
    ${inner}
  </div>`;
}

const Intro = (compact) => `<div class="flex flex-col gap-3">
  <div class="flex items-center gap-3">${Avatar('OW', 'h-10 w-10 text-[13px]')}<div><div class="text-[14px] font-semibold">Oyin Wenapere</div><div class="text-[12.5px] text-muted-foreground">Founder, Urganize</div></div></div>
  <h1 class="font-display ${compact ? 'text-[26px]' : 'text-[34px]'} leading-tight">5 quick questions</h1>
  <p class="text-[15px] leading-relaxed text-muted-foreground">Hi, it’s Oyin. Your answers help me make Urganize better for you. About 2 minutes, and only the first question is needed. Thank you.</p>
</div>`;

const sendBar = Button('Send answers', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' });

// Screen A: phone, part filled
const phoneForm = Shell({
  phone: true,
  inner: `<div class="flex h-full flex-col gap-6 overflow-hidden pt-2">${Logo()}${Intro(true)}${Separator()}${Form({ feel: 0, main: 'Keeps Ayo’s team on one plan, so I stop chasing people in WhatsApp.', compact: true })}</div>`,
  footer: sendBar,
});

// Screen B: phone, sent without Q1
const phoneError = Shell({
  phone: true,
  inner: `<div class="flex h-full flex-col gap-6 overflow-hidden pt-2">
    ${Alert('One answer is missing', 'Question 1 is the only one we need. Pick an option and send again. Nothing you typed is lost.', { icon: 'circle-alert', v: 'danger' })}
    ${Form({ error: true, better: 'Let me add my photographer without paying for a seat.', compact: true })}</div>`,
  footer: sendBar,
});

// Screen C: phone, thank you
const phoneDone = Shell({
  phone: true,
  inner: `<div class="flex h-full flex-col pt-2">${Logo()}
    <div class="flex flex-1 flex-col items-center justify-center gap-4 px-2 text-center">
      <span class="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">${ic('check', 'size-7')}</span>
      <h2 class="font-display text-[28px] leading-tight">Thank you, Kemi</h2>
      <p class="text-[15px] leading-relaxed text-muted-foreground">I read every answer myself. You ticked a short call, so I’ll message you on WhatsApp this week to find a day.</p>
    </div>
    <div class="flex flex-col gap-2 pb-2">${Button('Back to Urganize', { v: 'outline', s: 'lg', cls: 'w-full' })}</div>
  </div>`,
});

// Screen D: desktop, filled with contact reveal
const desktopForm = Shell({
  inner: `<div class="flex items-center justify-between border-b border-border px-8 py-4">${Logo()}<span class="text-[13px] text-muted-foreground">Takes about 2 minutes</span></div>
  <div class="mx-auto flex max-w-[600px] flex-col gap-9 px-6 py-10">
    ${Intro(false)}${Separator()}
    ${Form({ feel: 0, main: 'Keeps Ayo’s team on one plan, so I stop chasing people in WhatsApp.', who: 'A manager with two or three artists and a small team.', better: 'Let me add my photographer and video director without paying for a seat.', help: [0, 2], contact: '+234 803 555 0142', name: 'Kemi, Rainfall Music' })}
    <div class="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"><span class="text-[13px] text-muted-foreground">Your answers go to Oyin only.</span>${Button('Send answers', { s: 'lg', iconRight: 'arrow-right' })}</div>
  </div>`,
});

// Screen E: admin, where answers land
const rows = [
  ['Kemi, Rainfall Music', 'Very disappointed', 'Call, new screens', '+234 803 555 0142', 'Today 10:42', 'Signed in'],
  ['Tolu A.', 'Somewhat disappointed', '', '', 'Yesterday', 'Signed in'],
  ['(no name)', 'Not disappointed', '', '', '30 Nov', 'Not signed in'],
  ['DJ Bayo', 'Very disappointed', 'Plan a release', 'bayo@example.com', '29 Nov', 'Not signed in'],
];
const feelTone = { 'Very disappointed': 'success', 'Somewhat disappointed': 'warn', 'Not disappointed': 'outline' };
const adminView = Shell({
  url: 'studio.urganize.app/admin/feedback',
  inner: `<div class="flex items-center justify-between border-b border-border px-6 py-3.5"><div class="flex items-center gap-2 text-[13px] text-muted-foreground">Admin ${ic('chevron-right', 'size-3.5')}<span class="font-medium text-foreground">Feedback</span></div>${Button('Export CSV', { v: 'outline', s: 'sm', icon: 'download' })}</div>
  <div class="flex flex-col gap-5 p-6">
    <div class="grid gap-3 sm:grid-cols-3">
      ${[['Answers', '24', 'since 2 Dec'], ['Very disappointed', '42%', '10 of 24. The bar is 40%'], ['Want to help', '9', '6 calls, 2 releases, 5 screens']].map(([t, v, s]) => Card(`<div class="p-4"><div class="text-[13px] text-muted-foreground">${t}</div><div class="mt-1 text-[26px] font-semibold tabular-nums">${v}</div><div class="text-[12.5px] text-muted-foreground">${s}</div></div>`)).join('')}
    </div>
    ${Card(`<div class="overflow-x-auto"><table class="w-full text-left text-[13.5px]"><thead class="border-b border-border text-[12px] text-muted-foreground"><tr><th class="px-4 py-2.5 font-medium">Who</th><th class="px-4 py-2.5 font-medium">If Urganize went away</th><th class="hidden px-4 py-2.5 font-medium md:table-cell">Will help with</th><th class="hidden px-4 py-2.5 font-medium md:table-cell">Reach on</th><th class="px-4 py-2.5 font-medium">When</th></tr></thead><tbody>
      ${rows.map(([w, f, h, c, d, src]) => `<tr class="border-b border-border last:border-0"><td class="px-4 py-3"><div class="font-medium">${w}</div><div class="text-[12px] text-muted-foreground">${src}</div></td><td class="px-4 py-3">${Badge(f, feelTone[f])}</td><td class="hidden px-4 py-3 text-muted-foreground md:table-cell">${h || '·'}</td><td class="hidden px-4 py-3 text-muted-foreground md:table-cell">${c || '·'}</td><td class="px-4 py-3 text-muted-foreground">${d}</td></tr>`).join('')}
    </tbody></table></div>`)}
    <div class="text-[12.5px] text-muted-foreground">Tap a row to read all the answers.</div>
  </div>`,
});

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[52px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['Where it lives', 'urganize.app/feedback keeps working. It opens a new public page on studio.urganize.app/feedback. No sign-in needed. If they are signed in, we note their account so you know who it was.'],
  ['Where answers go', 'Our own database, one new table. You read them in Admin, Feedback, and can export a spreadsheet. You also get an email for each new answer.'],
  ['Same questions as your Google form', 'Your 5 questions plus name, word for word. Question 1 is still the only required one. It is the 40% “very disappointed” test, so Admin shows that share.'],
  ['One thing added', 'If someone ticks a way to help, we ask how to reach them (email or WhatsApp). Without a Google sign-in, you would have no way to contact them.'],
];
const uiChanges = [
  ['Whole row is the button', 'Choices are big rows, easy to tap on a phone. Google’s are small circles.'],
  ['Room to write', 'Answer boxes are taller, with an example so people know what to say.'],
  ['From you, in our look', 'Your name at the top, Urganize colours, light and dark.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build it and show it to you before it goes live.'],
  ['The added “How do we reach you?” question:', 'keep it (recommended) or drop it?'],
  ['An email to you for each answer:', 'yes (recommended), or only check Admin?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Feedback form mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
:root, [data-theme="light"] {
  --background: 247 243 236; --foreground: 26 22 17;
  --card: 252 250 246; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 247 243 236;
  --secondary: 236 231 222; --secondary-foreground: 26 22 17;
  --muted: 236 231 222; --muted-foreground: 98 93 85;
  --accent: 233 228 218; --accent-foreground: 26 22 17;
  --border: 226 220 209; --input: 207 200 187; --ring: 20 100 58;
  --warn: 166 98 10; --danger: 185 28 28;
  --board: 228 228 231;
}
[data-theme="dark"] {
  --background: 12 16 13; --foreground: 245 240 230;
  --card: 20 25 21; --card-foreground: 245 240 230;
  --primary: 127 217 154; --primary-foreground: 12 16 13;
  --secondary: 30 36 31; --secondary-foreground: 245 240 230;
  --muted: 29 35 30; --muted-foreground: 160 160 151;
  --accent: 33 40 34; --accent-foreground: 245 240 230;
  --border: 36 43 37; --input: 55 62 56; --ring: 127 217 154;
  --warn: 240 182 92; --danger: 248 113 113;
  --board: 9 9 11;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'Instrument Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 2 Dec 2026 · issue #1481</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">Our own feedback form</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Your Google form’s questions, on an Urganize page, with answers saved in our own database. Names and answers below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than the Google form</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Filling it in', 'Question 1 picked, question 2 started. The Send button stays at the bottom.', phoneForm, 'phone')}
      ${Screen('2. Sent without question 1', 'A clear note at the top and on the question. Nothing typed is lost.', phoneError, 'phone')}
      ${Screen('3. Sent', 'Thanks by name. If they ticked a way to help, it says what happens next.', phoneDone, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('4. The whole form, filled in', 'Ticking a way to help opens “How do we reach you?” under it.', desktopForm)}
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Where you read the answers</h2>
    ${Screen('5. Admin, Feedback', 'The “very disappointed” share up top (above 40% means people really need Urganize), then each answer. Export to a spreadsheet any time.', adminView)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> the questions, copied from your screenshot of the Google form.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the numbers in Admin and every name and answer are made up for the mock.</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'dark');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"Young Serif"', 'Georgia', 'serif'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
