// Builds docs/mocks/paywall-value-screen/mock.html (value screen before the plan wall, issue 1609) from shadcn/ui (new-york) class strings,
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

// The app's card over the wallpaper: shadcn Card's shape with the 60% glass fill.
const Card = (inner, cls = '') => `<div class="glass-card rounded-xl text-card-foreground ${cls}">${inner}</div>`;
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
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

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
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
    ${bottom ? `<div class="shrink-0 px-4 pb-6 pt-3">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}


// ---------- this mock ----------
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// A row on the value screen: one plain line. Done (tick), working (spinner) or waiting (faint ring).
const Row = (state, title, i = 0, live = false) => {
  const mark = state === 'done'
    ? `<span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground ${live ? 'v-check' : ''}" style="${live ? `animation-delay:${0.6 + i * 0.9}s` : ''}">${ic('check', 'size-3.5')}</span>`
    : state === 'working'
      ? `<span class="grid h-6 w-6 shrink-0 place-items-center text-primary">${ic('loader-circle', 'size-5 animate-spin')}</span>`
      : `<span class="h-6 w-6 shrink-0 rounded-full border border-foreground/20"></span>`;
  return `<li class="flex items-center gap-3 ${state === 'waiting' ? 'opacity-50' : ''} ${live ? 'v-row' : ''}" style="${live ? `animation-delay:${0.2 + i * 0.9}s` : ''}">${mark}<span class="text-[16px] font-medium leading-snug">${title}</span></li>`;
};

const ROWS_RELEASE = ['Lagos Rain, week by week', 'Your team on one page', 'Reminders before anything slips'];
const ROWS_NO_DATE = ['Ayo Bello set up', 'Your team on one page', 'Reminders before anything slips'];

const Guarantee = (live = false) => `<div class="flex items-center justify-center gap-1.5 text-[13px] text-muted-foreground ${live ? 'v-foot' : ''}">${ic('shield-check', 'size-3.5 text-primary')}30-day money-back guarantee</div>`;

// The onboarding card: rounded-2xl, hairline border, 60% glass (OnboardingFrame surfaceClass).
function ValueCard({ busy = false, states, rows = ROWS_RELEASE, title = 'Ayo’s rollout is ready to start.', eyebrow = 'Almost there, Kemi', live = false }) {
  const h = live
    ? `<h2 class="grid font-display text-[28px] leading-[1.15]"><span class="v-t1 [grid-area:1/1]">Getting Ayo’s rollout ready</span><span class="v-t2 [grid-area:1/1]">${title}</span></h2>`
    : `<h2 class="font-display text-[28px] leading-[1.15]">${busy ? 'Getting Ayo’s rollout ready' : title}</h2>`;
  return `<div class="glass-card flex flex-col rounded-2xl px-5 py-6">
    <div class="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">${eyebrow}</div>
    <div class="mt-1.5">${h}</div>
    <ul class="mt-6 flex flex-col gap-4">${rows.map((t, i) => Row(states[i], t, i, live)).join('')}</ul>
  </div>`;
}

const NextBtn = (live = false, disabled = false) => `<div class="flex flex-col gap-2.5"><div class="${live ? 'v-foot' : ''}">${Button('See plans', { s: 'lg', cls: `w-full h-12 ${disabled ? 'opacity-40' : ''}`, iconRight: 'arrow-right' })}</div><div class="${disabled ? 'invisible' : ''}">${Guarantee(live)}</div></div>`;

const PhoneBody = (card) => `<div class="flex h-full flex-col pt-3"><div class="px-1">${Logo()}</div><div class="flex flex-1 flex-col justify-center">${card}</div></div>`;

const p1 = Phone(PhoneBody(ValueCard({ busy: true, states: ['done', 'working', 'waiting'] })), { bottom: NextBtn(false, true) });
const p2 = Phone(PhoneBody(ValueCard({ states: ['done', 'done', 'done'] })), { bottom: NextBtn() });
const p3 = Phone(PhoneBody(ValueCard({ states: ['done', 'done', 'done'], rows: ROWS_NO_DATE, title: 'Ayo is ready for a plan.' })), { bottom: NextBtn() });
const live = Phone(`<div id="live" class="h-full">${PhoneBody(ValueCard({ states: ['done', 'done', 'done'], live: true }))}</div>`, { bottom: `<div id="live-foot">${NextBtn(true)}</div>` });

// Today's wall, simplified, so the hand-off is clear. Unchanged by this work.
const wall = Phone(`<div class="flex h-full flex-col gap-4 pt-3"><div class="px-1">${Logo()}</div>
  <div class="text-center"><div class="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Pick a plan to start</div><h2 class="font-display mt-1 text-[28px] leading-tight">Run your music like a pro.</h2></div>
  ${Card(`<div class="flex flex-col gap-3 p-5"><div class="flex items-center justify-between"><div class="text-[17px] font-semibold">Solo</div>${Badge('For one artist', 'success')}</div><div><span class="font-display text-[32px] tabular-nums">₦5,000</span><span class="text-muted-foreground"> a month</span></div>${Separator()}<ul class="flex flex-col gap-2 text-[14px]">${['1 artist, up to 3 people', '1 rollout at a time', '150 AI credits a month'].map((t) => `<li class="flex items-center gap-2">${ic('check', 'size-4 text-primary')}${t}</li>`).join('')}</ul></div>`)}
  <div class="text-center text-[13px] text-muted-foreground underline underline-offset-4">See all plans</div></div>`,
  { bottom: Button('Pay ₦5,000 and start', { s: 'lg', cls: 'w-full h-12' }) });

const desktop = `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app/onboarding</span></div>
  <div class="glass-bar flex items-center border-b border-border px-8 py-4">${Logo()}</div>
  <div class="mx-auto flex max-w-[480px] flex-col gap-4 px-6 py-14">${ValueCard({ states: ['done', 'done', 'done'] })}${NextBtn()}</div>
</div>`;

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[68px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['Where it shows', 'Once, right after the last onboarding question, for a new team that has not paid. Then the plan wall, as today. Nobody else sees it.'],
  ['What it says', 'A title that explains itself and three short lines, from their own answers: the artist and the release. No extra descriptions. With no release yet, the first line changes (screen 4).'],
  ['How it moves', 'The rows tick in one by one, about 3 seconds in all. “See plans” works once they finish. With reduced motion on, all rows show at once.'],
  ['What we track', 'Two events: the screen was seen, and “See plans” was tapped. We compare how many new teams pay, before and after.'],
];
const asks = [
  ['Yes or no on this screen?', 'If yes, I build it and show you on the test app before it goes live.'],
  ['Show it to every new team (recommended), not half of them?', 'About 22 new teams joined in a month. Split in half, it would take months to show a clear winner.'],
  ['Wait for a tap on “See plans” (recommended), not move on by itself?', 'A tap lets slow readers finish. Moving on by itself can feel like a trick right before a price.'],
];

const BODY = `<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 18 Dec 2026 · issue #1609</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">A value screen before the plan wall</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Today, a new person answers the last onboarding question and lands straight on prices. This puts one short screen in between: what we have ready for them, from their own answers, then the wall. The idea is from @xburak’s post, who saw better paid rates in about 5 apps. Names, dates and numbers below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <div class="mb-6 flex flex-wrap items-center gap-4"><h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2><button id="replay" class="${btnBase} ${btnS.sm} border border-zinc-400 bg-white text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">${ic('rotate-ccw', 'size-3.5')}Replay screen 1</button></div>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Live: how it moves', 'Lines tick in one by one, then the title and button settle. Tap Replay above.', live, 'phone')}
      ${Screen('2. Still ticking', 'Halfway through. The title says it is still getting ready, and the button waits. Nothing on the screen moves when it finishes.', p1, 'phone')}
      ${Screen('3. Done', 'Three short lines, one button, the money-back line under it.', p2, 'phone')}
      ${Screen('4. No release date yet', 'They added an artist but no release. Only the first line changes.', p3, 'phone')}
      ${Screen('5. Then today’s wall', 'Unchanged, shown simplified so you see where “See plans” leads.', wall, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('6. Done, on a computer', 'The same card, centred, with the button under it.', desktop)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> no free trial since 5 Dec, so new teams go from the last question straight to the wall (code). 30-day money-back guarantee and Solo at ₦5,000 a month (pricing code). About 22 new teams from 29 Oct to 27 Nov (the 27 Nov trial sheet note).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that this lifts our paid rate. The post’s results come from other apps, not ours. Every name, date and count in the screens is made up.</li>
    </ul>
  </section>

<style>
@keyframes vIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes vPop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
.v-row { opacity: 0; animation: vIn .45s ease-out forwards; }
.v-check { opacity: 0; animation: vPop .35s ease-out forwards; }
.v-t1 { animation: vOut .3s ease-in 3s forwards; } .v-t2 { opacity: 0; animation: vIn .45s ease-out 3.2s forwards; }
@keyframes vOut { to { opacity: 0; } }
.v-foot { opacity: 0; animation: vIn .45s ease-out 3.4s forwards; }
@media (prefers-reduced-motion: reduce) { .v-row, .v-check, .v-foot, .v-t2 { animation: none; opacity: 1; } .v-t1 { display: none; } }
</style>
<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'dark');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
  document.getElementById('replay').addEventListener('click',function(){['live','live-foot'].forEach(function(id){var el=document.getElementById(id);var c=el.cloneNode(true);el.parentNode.replaceChild(c,el);});});
})();
</script>
</body>
</html>`;

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Paywall value screen mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --warn: 166 98 10; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 127 217 154;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
/* The app's card over the wallpaper: 60% fill, blurred (globals.css, data-home-chat-box). */
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
${''}`+BODY;

fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Real app images, embedded so the mock works offline.
const PUB = path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(PUB, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
