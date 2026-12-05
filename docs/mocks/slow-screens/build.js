// Builds docs/mocks/slow-screens/mock.html (screens that wait before showing anything, issue 1550)
// from shadcn/ui (new-york) class strings, the app tokens, lucide icons and Tailwind compiled inline.
// Started from the /mock skill kit (docs/mocks/release-review/build.js).
//
// Setup once: in a folder OUTSIDE the pnpm workspace (npm refuses `workspace:*` inside it),
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then
// MOCK_DEPS=<that folder> [MOCK_IMG=<folder with urganize-logo.png and wallpapers/>] node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const DEPS = process.env.MOCK_DEPS || __dirname;
const OUT = path.join(__dirname, 'mock.html');
const WORK = DEPS; // scratch files go next to the deps, never into the repo
const missing = new Set();
function ic(name, cls = 'size-4') {
  const p = path.join(DEPS, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) { missing.add(name); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`)
    .replace(/\n\s*/g, ' ').trim();
}

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input/70 bg-card/50 shadow-sm',
  ghost: 'text-foreground hover:bg-accent',
  link: 'text-primary underline underline-offset-4',
};
const btnS = { default: 'h-11 px-5', sm: 'h-9 px-3 text-[13px]', link: 'h-auto px-0 text-[13.5px]' };
const Button = (label, { v = 'default', s = 'default', icon, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}</button>`;

const Input = (value, placeholder, cls = '') =>
  `<div class="flex h-11 w-full items-center rounded-lg border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm ${cls}"><span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// ---------- screens that wait (issue 1550) ----------
// A skeleton bar: the app's SkeletonBlock (skeleton-shimmer), drawn as a flat tone.
const Sk = (cls) => `<span aria-hidden="true" class="sk block rounded-md ${cls}"></span>`;

function Phone(content, { dim = false } = {}) {
  return `<div class="relative flex h-[720px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col overflow-hidden px-4 pb-4 ${dim ? 'opacity-50' : ''}">${content}</div>
  </div>`;
}
function Desktop(inner, url = 'studio.urganize.app') {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
    ${inner}
  </div>`;
}

// ===== 1. Forgot password, on the sign-in layout =====
// Four things: a heading, one sentence, one field, one button. Back to sign in is a quiet link.
const Field = (value, { error = false } = {}) => `<div class="flex flex-col gap-2">
  <label class="text-[14px] font-semibold">Email</label>
  <div class="flex h-11 w-full items-center rounded-lg border ${error ? 'border-danger' : 'border-input/60'} bg-card/70 px-3 text-[16px]"><span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || 'you@example.com'}</span></div>
  ${error ? `<p class="text-[14px] text-danger">We could not send the link. Check your connection and try again.</p>` : ''}
</div>`;
const SendBtn = (label = 'Send link', busy = false) => `<button class="press inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[15px] font-semibold text-primary-foreground shadow">${busy ? ic('loader-circle', 'size-4 animate-spin') : ''}${label}</button>`;
const BackLink = () => `<a class="inline-flex h-11 items-center gap-1.5 text-[14px] font-medium text-muted-foreground">${ic('arrow-left', 'size-4')}Back to sign in</a>`;

function ForgotForm({ value = '', error = false, busy = false } = {}) {
  return `<div class="flex flex-col gap-4">${Field(value, { error })}${SendBtn(busy ? 'Sending' : 'Send link', busy)}</div>`;
}
function ForgotSent() {
  return `<p class="text-[16px] leading-relaxed text-muted-foreground">Did not get it after a minute? Check spam, or <a class="font-semibold text-primary underline underline-offset-2">send it again</a>.</p>`;
}
function ForgotPhone(state = 'form') {
  const sent = state === 'sent';
  return Phone(`
    <div class="pt-4"><img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto"></div>
    <div class="flex flex-1 flex-col pt-12">
      <h1 class="font-display text-[32px] leading-10">${sent ? 'Check your email' : 'Reset your password'}</h1>
      <p class="mt-2 text-[16px] leading-relaxed text-muted-foreground">${sent ? 'We sent a link to <b class="font-semibold text-foreground">ada@northline.ng</b>.' : 'Type the email you sign in with. We will send you a link.'}</p>
      <div class="glass-card mt-8 rounded-2xl p-5">
        ${sent ? ForgotSent() : ForgotForm({ value: state === 'error' || state === 'busy' ? 'ada@northline.ng' : '', error: state === 'error', busy: state === 'busy' })}
      </div>
      <div class="mt-4 flex justify-center">${BackLink()}</div>
    </div>`);
}
const forgotDesktop = Desktop(`<div class="grid min-h-[600px] grid-cols-2">
  <div class="flex flex-col px-14 pb-10 pt-8">
    <img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto self-start">
    <div class="mx-auto my-auto w-full max-w-[400px] py-12">
      <h1 class="font-display text-[40px] leading-[46px]">Reset your password</h1>
      <p class="mt-2 text-[16px] leading-relaxed text-muted-foreground">Type the email you sign in with. We will send you a link.</p>
      <div class="mt-8">${ForgotForm({ value: 'ada@northline.ng' })}</div>
      <div class="mt-4">${BackLink()}</div>
    </div>
  </div>
  <div class="p-4 pl-0"><img src="__STUDIO__" alt="Two people at work in a recording studio" class="h-full min-h-[568px] w-full rounded-[20px] object-cover grayscale"></div>
</div>`, 'studio.urganize.app/auth/forgot-password');

// ===== 2. The rollout page =====
// The real phone page (RolloutPhoneHeader, TasksPanel by phase): back, title, count, menu;
// the release line with List / Timeline; then the phases and their activities.
const RolloutHeaderReal = () => `
  <div class="flex h-11 items-center gap-2">${ic('chevron-left', 'size-6')}<span class="font-display text-[22px] leading-none">Lagoon Lights</span><span class="text-[13px] text-muted-foreground tabular-nums">25</span><span class="ml-auto">${ic('ellipsis', 'size-5')}</span></div>
  <div class="mb-4 flex h-9 items-center justify-between"><span class="text-[14px] text-muted-foreground">The Harbour Lights · Out Wed 6 Jan</span>
    <span class="inline-flex h-9 items-center rounded-xl bg-card/60 p-1 text-[13px] font-medium"><span class="rounded-lg bg-card px-2.5 py-1 shadow-sm">List</span><span class="px-2.5 py-1 text-muted-foreground">Timeline</span></span></div>`;
const RolloutHeaderSk = () => `
  <div class="flex h-11 items-center gap-2">${Sk('h-6 w-6')}${Sk('h-6 w-32')}${Sk('h-3 w-6')}<span class="ml-auto">${Sk('h-5 w-5')}</span></div>
  <div class="mb-4 flex h-9 items-center justify-between">${Sk('h-3.5 w-44')}${Sk('h-9 w-[124px] rounded-xl')}</div>`;
const PhaseReal = (name, count, rows) => `<div class="glass-card rounded-xl">
  <div class="flex h-11 items-center justify-between px-4"><span class="text-[15px] font-semibold">${name}</span><span class="text-[13px] text-muted-foreground tabular-nums">${count}</span></div>
  ${rows.map(([t, d, done]) => `<div class="flex h-12 items-center gap-3 border-t border-border px-4"><span class="grid h-5 w-5 shrink-0 place-items-center rounded-full ${done ? 'bg-primary text-primary-foreground' : 'border border-input'}">${done ? ic('check', 'size-3') : ''}</span><span class="flex-1 truncate text-[15px] ${done ? 'text-muted-foreground line-through' : ''}">${t}</span><span class="text-[13px] text-muted-foreground tabular-nums">${d}</span></div>`).join('')}
</div>`;
const PhaseSk = (n) => `<div class="glass-card rounded-xl">
  <div class="flex h-11 items-center justify-between px-4">${Sk('h-4 w-24')}${Sk('h-3 w-8')}</div>
  ${Array.from({ length: n }, (_, i) => `<div class="flex h-12 items-center gap-3 border-t border-border px-4">${Sk('h-5 w-5 rounded-full')}${Sk(`h-3.5 ${['w-44', 'w-36', 'w-48', 'w-40'][i % 4]}`)}<span class="ml-auto">${Sk('h-3 w-10')}</span></div>`).join('')}
</div>`;

const rolloutBefore = Phone(`<div class="flex h-11 items-center justify-between"><img src="__LOGO__" alt="" class="app-wordmark h-[16px] w-auto"><span class="grid h-8 w-8 place-items-center rounded-full bg-card/60 text-[12px] font-semibold">OY</span></div>`);
const rolloutSk = Phone(`${RolloutHeaderSk()}<div class="flex flex-col gap-3">${PhaseSk(4)}${PhaseSk(3)}</div>`);
const rolloutReal = Phone(`${RolloutHeaderReal()}<div class="flex flex-col gap-3">${PhaseReal('Pre-release', '3 of 18', [['Cover art final', '2 Dec', 1], ['Send the master to TRM', '9 Dec', 0], ['Pitch to playlists', '16 Dec', 0], ['Book the radio run', '19 Dec', 0]])}${PhaseReal('Release', '0 of 7', [['Release day posts', '6 Jan', 0], ['Thank the curators', '8 Jan', 0], ['Share the smart link', '6 Jan', 0]])}</div>`);

// ===== 3. Pitch scene =====
const pitchBefore = Phone(`<div class="flex flex-col gap-4 pt-2">${['h-10 w-56', 'h-4 w-72', 'h-[220px] w-full rounded-2xl', 'h-[120px] w-full rounded-2xl', 'h-[160px] w-full rounded-2xl'].map((c) => `<span class="block ${c} rounded-lg bg-foreground/10 pulse-slow"></span>`).join('')}</div>`);
const CuratorSk = (n) => `<div class="glass-card rounded-xl">${Array.from({ length: n }, (_, i) => `<div class="flex h-14 items-center gap-3 ${i ? 'border-t border-border' : ''} px-4">${Sk('h-9 w-9 rounded-full')}<div class="flex flex-1 flex-col gap-2">${Sk(`h-3.5 ${['w-36', 'w-44', 'w-32'][i % 3]}`)}${Sk('h-3 w-24')}</div>${Sk('h-5 w-5 rounded')}</div>`).join('')}</div>`;
const pitchAfter = Phone(`<div class="flex flex-col gap-4 pt-2">
  <h1 class="font-display text-[26px] leading-tight">Pitch</h1>
  <div class="glass-card flex h-16 items-center gap-3 rounded-xl px-4">${Sk('h-10 w-10 rounded-md')}<div class="flex flex-1 flex-col gap-2">${Sk('h-3.5 w-28')}${Sk('h-3 w-20')}</div></div>
  ${Sk('h-4 w-32')}
  ${CuratorSk(5)}
</div>`);

// ===== 4. Pricing heading (marketing site, dark) =====
const Marketing = (showH1) => `<div class="relative flex h-[720px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 forest text-white shadow-2xl ring-1 ring-black/10">
  <div class="flex h-14 shrink-0 items-center justify-between px-5 pt-3"><img src="__LOGO__" alt="" class="h-[16px] w-auto"><span class="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-zinc-900">Sign in</span></div>
  <div class="flex flex-col items-center px-6 pt-14 text-center">
    <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/70">Pricing</p>
    <h1 class="mt-8 text-[36px] font-bold leading-[1.06] ${showH1 ? '' : 'opacity-0'}">Plans for the way<br><span class="text-[#7fd99a]">you work.</span></h1>
    <p class="mt-8 text-[17px] leading-relaxed text-white/80 ${showH1 ? '' : 'opacity-0'}">Whichever you pick, Urganize asks about your goals and makes the plan.</p>
  </div>
</div>`;

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[56px] max-w-[375px]' : ''}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;
const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';

const rule = [
  ['Headings and forms show at once', 'No fade on a heading, a form or a button. If the page has it, the person sees it.'],
  ['Fades only on extras, under 300ms', 'A photo or a list below the fold may fade in, 200ms, never with a delay stacked on top.'],
  ['Skeletons shaped like the page, in the first frame', 'The server sends the skeleton with the page, so nobody stares at an empty wallpaper while the app loads.'],
  ['Small bars, not big slabs', 'Grey lines where text will be. Big pulsing blocks look like a faded page, which is what the Pitch scene does now.'],
];

// Before and after, in seconds after the page first paints.
const timing = [
  ['Pricing heading, and every marketing page that fades its heading', '0.8s to show fully. The buttons wait 1.2s.', 'At once', 'Code: 0.6s fade plus a 0.2s to 0.6s delay per line'],
  ['Rollout page, first thing on screen', 'Empty wallpaper until 610 KB of app code arrives: about 1s on good 4G, 5s on a weak 1 Mbps line', 'Skeleton at once, in the page the server sends', 'Measured: the HTML has an empty page, and the code size'],
  ['Pitch scene', 'Five big pulsing slabs until the curators load', 'Same wait, but shaped like the real list', 'Read in the code'],
  ['Forgot password', 'Fades in over 0.2s. Fine in code. Old design.', 'No fade, on the sign-in layout', 'Code: 0.18s fade'],
  ['Sign-in card (found on the way)', 'Sits at 55% until the app code loads, so it looks off', 'Full strength at once; the "Getting ready" line already explains', 'Read in the code'],
];

const asks = [
  ['Yes or no on this version.', 'If yes, I build all four in one change, with the skeletons, and show you before it goes live.'],
  ['The opening animation (the U sliding into the wordmark) plays for 2.2s on every cold open of the app, also on forgot password from an email.', 'I left it alone because you approved it (#1365). Keep it (recommended), or show it only on Home?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Screens that wait mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --warn: 138 90 0; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 127 217 154;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
.sk { background: rgb(var(--foreground) / 0.09); }
.pulse-slow { animation: pulse 2s cubic-bezier(.4,0,.6,1) infinite; }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.98); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Mock v1 · 5 Dec 2026 · issue #1550</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Screens that show something straight away</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">On weak data, the first thing people see today is often nothing. One rule fixes four screens. Names and numbers in the screens are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${rule.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">1. Forgot password, on the sign-in layout</h2>
    <p class="mb-6 max-w-[70ch] text-[14px] text-zinc-600 dark:text-zinc-400">Today: a cream frame, "PASSWORD RESET" and "EMAIL" in small caps, a pale button. Now it looks like the sign-in page next to it. A heading, one sentence, one field, one button.</p>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('Ready', 'Shows at once. No fade.', ForgotPhone('form'), true)}
      ${Screen('Sending', 'The button says what is happening.', ForgotPhone('busy'), true)}
      ${Screen('Sent', 'Where it went, and what to do if it does not come.', ForgotPhone('sent'), true)}
      ${Screen('Could not send', 'Plain reason under the field.', ForgotPhone('error'), true)}
    </div>
    <div class="mt-10">${Screen('On a computer', 'Same two halves as sign in: the form left, the studio photo right.', forgotDesktop)}</div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">2. The rollout page while it loads</h2>
    <p class="mb-6 max-w-[70ch] text-[14px] text-zinc-600 dark:text-zinc-400">The skeleton arrives with the page itself, so it is there before the app code finishes downloading. Same blocks, same order, same heights as the real page.</p>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('Today, first seconds', 'Only the top bar on the wallpaper. Nothing says the page is coming.', rolloutBefore, true)}
      ${Screen('New first frame', 'Header, the List or Timeline switch, then phases of activities.', rolloutSk, true)}
      ${Screen('Then the real page', 'Each bar is replaced where it sits. A finished rollout also gets its Reviewed line on top, which arrives with the data.', rolloutReal, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">3. Pitch while it loads</h2>
    <div class="mt-6 flex flex-wrap justify-center gap-8">
      ${Screen('Today', 'Big blocks pulsing. It reads as a faded page.', pitchBefore, true)}
      ${Screen('New', 'The heading at once, then lines shaped like the song and the curators.', pitchAfter, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">4. Pricing, and every marketing page heading</h2>
    <div class="mt-6 flex flex-wrap justify-center gap-8">
      ${Screen('Today, first half second', 'The eyebrow and an empty forest. The heading fades in after.', Marketing(false), true)}
      ${Screen('New', 'The heading is there in the first frame.', Marketing(true), true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Before and after</h2>
    <div class="mt-4 overflow-x-auto rounded-xl border border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table class="w-full min-w-[640px] text-left text-[14px]">
        <thead class="text-[13px] text-zinc-600 dark:text-zinc-400"><tr><th class="p-4 font-semibold">Screen</th><th class="p-4 font-semibold">Today</th><th class="p-4 font-semibold">After</th><th class="p-4 font-semibold">How I know</th></tr></thead>
        <tbody class="text-zinc-800 dark:text-zinc-200">${timing.map((r) => `<tr class="border-t border-zinc-200 align-top dark:border-zinc-800">${r.map((c, i) => `<td class="p-4 ${i === 0 ? 'font-semibold' : ''} ${i === 3 ? 'text-zinc-600 dark:text-zinc-400' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured today:</b> the rollout page HTML from studio.urganize.app has an empty page body, and the app code it needs is 610 KB compressed (43 files). The fade lengths are read from the code.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Corrected from the audit:</b> the "8 seconds" on forgot password and part of the "2 to 3 seconds" on pricing came from a hidden browser that was not drawing frames (its fade clock read 0 after 8.8s). The real fades are 0.2s and 0.8s. The old design and the empty rollout page are real.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the 4G and 1 Mbps download speeds used for the 1s and 5s figures. No real-phone timing from Nigeria was taken.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the Pitch skeleton on the phone. I drew it from the computer layout in the code; when I build it, it copies the real phone list row for row.</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'light');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;

const src = path.join(WORK, 'src.html');
fs.writeFileSync(src, html);
const cfg = `module.exports = {
  content: [${JSON.stringify(src)}],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(WORK, 'tailwind.config.js'), cfg);
fs.writeFileSync(path.join(WORK, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`node ${JSON.stringify(path.join(DEPS, 'node_modules/tailwindcss/lib/cli.js'))} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: WORK, stdio: 'pipe' });
const css = fs.readFileSync(path.join(WORK, 'out.css'), 'utf8');
const IMG = process.env.MOCK_IMG || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(IMG, f)).toString('base64')}`;
const A = { studio: uri('auth-studio.webp', 'image/webp'), forest: uri('wallpapers/forest.webp', 'image/webp'), logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}.forest{background:linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.7)),url('${A.forest}') center/cover}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('src="__LOGO__"').join('data-logo').replace('</body>', '<script>document.querySelectorAll("img[data-logo]").forEach(function(i){i.src="'+A.logo+'"})</script></body>').split('__STUDIO__').join(A.studio));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
