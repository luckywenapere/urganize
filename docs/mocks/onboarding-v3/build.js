// Builds docs/mocks/onboarding-v2/mock.html (issue #1512). Kit: docs/mocks/feedback-form/build.js.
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
    ${bottom ? `<div class="glass-bar shrink-0 border-t border-border px-4 pb-6 pt-3">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}


// ---------- onboarding v2 (issue #1512) ----------
const S = require('./screens.js')({ ic, Progress, Separator, Input, Label, Phone });

const Screen = (label, note, body) => `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[76px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const rules = [
  ['Remove the login screen', 'The first screen is a question, not a sign-in form. “Log in” stays as a small link for people who already have an account. The account is asked for on page 7, to save the plan they just made.', 'Measured: today the first screen is “Create your account”. Of the 16 real accounts made 3 to 26 Nov, 2 reached a plan.'],
  ['5 to 10 pages', '9 pages from the first question to the app, one decision each. A tap on a choice card moves you on.', 'Measured: 9 pages. Early stages (idea, recording, mixing) skip the date and the weeks, so they see 6.'],
  ['2 or 3 of them interactive', 'Page 5: slide to your release week. Page 6: tap any week and see the real tasks in it. Page 9: switch plans and watch the price change in place.', 'The tasks on page 6 are the real single playbook, not made up.'],
  ['A loading state before the app', 'Page 8 builds the plan while they watch. Each line is the real work being done.', 'Same wait as today, nothing slower.'],
  ['Paywall: motion at the top showing the product', 'Their own plan, moving: tasks tick off, a teammate’s face, a Chappi alert. Not a stock video.', 'Built from their answers on pages 2 to 5.'],
  ['3 sentences max', '“Your plan is ready.” plus two short sentences under it. Nothing else to read.', 'Counted: 3 sentences.'],
  ['Smooth switching between plans', 'Artist, Manager, Label tabs, then two plans each. Monthly or Yearly in one tap. Prices change in place, no new page.', 'Their answer on page 2 picks the tab, so most people never switch.'],
  ['No timers, no hidden prices, no dark patterns', 'Every price shown in full, a month. No countdown, no fake discount, no “only today”. 3 days free, no card, and we remind them before it ends.', 'Same 3-day trial as today. Nothing charged on this screen.'],
];
const kept = [
  'The wallpaper behind every page, the day picture in light, the night sky in dark.',
  'One font, DM Sans, the logo’s font. Numbers in DM Mono.',
  'Every card is the 60% glass card. Buttons are the app’s round ones.',
  'The same questions and answers as today, the same five plans and prices, the same 3-day trial with no card.',
];
const asks = [
  ['Yes or no on this flow.', 'If yes, I build it and walk it on the test app before it goes live.'],
  ['The account comes after the plan (page 7).', 'Yes (recommended, it is his first rule), or keep it first like today? The answers are kept in the browser while they sign in with Google, so nothing is lost.'],
  ['The paywall inside the flow, no card.', 'Yes (recommended: it is where they choose, then the 3 days start), or card up front? Card up front gets more paying people per trial but far fewer trials. We have 16 accounts, so I would not ask for a card yet.'],
];
const Box = (inner) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">${inner}</div>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Onboarding v3 mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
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
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
.sheet { background: rgb(var(--card) / 0.92); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
@keyframes row-in { 0%,8% { opacity:0; transform:translateY(6px) } 16%,100% { opacity:1; transform:none } }
@keyframes tick { 0%,30% { transform:scale(0) } 38%,100% { transform:scale(1) } }
@keyframes toast { 0%,58% { opacity:0; transform:translateY(8px) } 66%,92% { opacity:1; transform:none } 100% { opacity:0 } }
.motion .row { animation: row-in 6s ease-out infinite both }
.motion .r1 { animation-delay:.25s } .motion .r2 { animation-delay:.5s }
.motion .dot { animation: tick 6s ease-out infinite both }
.motion .r1 .dot { animation-delay:.9s } .motion .r2 .dot { animation-delay:1.8s }
.motion .toast { animation: toast 6s ease-out infinite both }
@media (prefers-reduced-motion: reduce) { .motion * { animation:none!important } }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v3 · 4 Dec 2026 · issue #1516</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Onboarding v3: his rules, one by one</h1>
    <p class="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">eglitisX’s post, rule by rule, in our look. No sign-in first, 9 pages, 3 you can play with, a loading page, then a plain paywall with no tricks. Names and dates are made up.</p>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">His rule, what we do, and the number behind it</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${rules.map(([t, d, n], i) => Box(`<div class="flex gap-2 font-semibold text-zinc-900 dark:text-zinc-100"><span class="font-mono text-zinc-400">${i + 1}</span>${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div><div class="mt-2 font-mono text-[12px] text-zinc-500">${n}</div>`)).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What stays the same</div>
    <ul class="mt-3 grid gap-2 text-[14px] text-zinc-600 dark:text-zinc-400">${kept.map((t) => `<li class="flex gap-2"><span class="text-emerald-700 dark:text-emerald-400">✓</span>${t}</li>`).join('')}</ul>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-x-8 gap-y-14">
      ${Screen('1. Where is your music now?', 'The first thing anyone sees. No sign-in. A tap moves on. “Log in” for people coming back.', S.s1)}
      ${Screen('2. Whose music is it?', 'Artist or someone who works with one. This also picks which plans page 9 shows first.', S.s2)}
      ${Screen('3. Single, EP or album?', 'A tap moves on.', S.s3)}
      ${Screen('4. What is it called?', '“No name yet” is fine.', S.s4)}
      ${Screen('5. When does it come out?', 'Interactive: slide to a week. Starts 8 weeks out.', S.s5)}
      ${Screen('6. What’s ahead', 'Interactive: tap any week to see the real tasks in it.', S.sAhead)}
      ${Screen('7. Save your plan', 'The account, now asked for to keep what they made. Google or email.', S.sSave)}
      ${Screen('8. Building your plan', 'The loading page. Each line is the real work.', S.sBuild)}
      ${Screen('9. Paywall, an artist', 'Motion at the top is their own plan, moving. 3 sentences. No timer.', S.sPayArtist)}
      ${Screen('9. Same page, after tapping Manager', 'The plans swap in place. Nothing else on the page moves.', S.sPayManager)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    <div class="flex flex-col gap-10">
      <figure class="flex flex-col gap-3"><figcaption class="text-[12.5px] text-zinc-500">Page 1: a question in one 60% glass card on the wallpaper. No sign-in form in front of it.</figcaption>${S.desk1}</figure>
      <figure class="flex flex-col gap-3"><figcaption class="text-[12.5px] text-zinc-500">Page 9: their plan moving on the left, the choice on the right.</figcaption>${S.deskPay}</figure>
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">His numbers, not ours:</b> 94% of his users reach the paywall and 23% pay. That is his app. We have not measured ours.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> 16 real accounts from 3 to 26 Nov, 2 with a plan (#1412). 64 activities in the single playbook. The five plans and prices are today’s.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that asking for the account after the plan, and showing the paywall in the flow, gets more people to a plan and to a choice. We will know from the first two weeks of sign-ups.</li>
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

fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: [${JSON.stringify(path.join(__dirname, 'src.html'))}],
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
