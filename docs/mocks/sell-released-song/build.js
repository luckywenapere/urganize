// Builds docs/mocks/sell-released-song/mock.html (sell a song from the drop page, issue 1805) from shadcn/ui (new-york) class strings,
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


const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
const Screen = (label, note, body) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="max-w-[375px] sm:min-h-[60px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;

// ---------- the Fan page sheet ----------
const Big = (label, o = {}) => Button(label, { ...o, cls: `!h-12 w-full !rounded-full text-[15px] font-semibold ${o.cls || ''}` });
const Quiet = (label) => Button(label, { v: 'ghost', cls: '!h-11 flex-1 !rounded-full' });
const Head = (title, sub = '') => `<div class="flex items-start justify-between gap-3"><div><h3 class="font-display text-[20px] leading-tight">${title}</h3>${sub ? `<p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">${sub}</p>` : ''}</div><button aria-label="Close" class="grid h-11 w-11 -mr-2 -mt-2 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('x', 'size-5')}</button></div>`;
const Link = (primary, slug = 'honest') => `<div class="flex flex-col gap-2"><div class="flex min-h-[48px] items-center justify-between gap-2 rounded-full border border-input/60 bg-card/50 pl-4 pr-1"><span class="truncate text-[14px]">urganize.co/babyboy-dorian/${slug}</span><button aria-label="Open page" class="grid h-11 w-11 shrink-0 place-items-center">${ic('external-link')}</button></div>${Big('Copy link', { v: primary ? 'default' : 'outline', icon: 'copy' })}</div>`;
const SongRow = (title, line, right) => `<div class="flex min-h-[64px] items-center gap-3 py-2"><div class="cover h-11 w-11 shrink-0 rounded-lg"></div><div class="min-w-0 flex-1"><div class="truncate text-[15px] font-semibold">${title}</div><div class="text-[13px] text-muted-foreground">${line}</div></div>${right}</div>`;
const Pill = (t, label = t) => `<button aria-label="${label}" class="inline-flex h-11 shrink-0 items-center rounded-full border border-input/60 px-4 text-[14px] font-semibold">${t}</button>`;
const Box = (inner) => `<div class="rounded-xl border border-border bg-card/50 px-4 py-2">${inner}</div>`;
const Price = (v) => `<label class="flex flex-col gap-2"><span class="text-[14px] font-medium">Price</span><span class="flex h-12 items-center gap-2 rounded-lg border border-input bg-card/50 px-3 text-[16px]"><span class="text-muted-foreground">₦</span><span class="${v ? '' : 'text-muted-foreground'}">${v || '500'}</span></span><span class="text-[13px] text-muted-foreground">${v ? 'You get ₦500. A fan pays ₦508 with the card fee.' : 'From ₦200. Fans pay the small card fee on top.'}</span></label>`;
const Drop = () => `<button class="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-input px-4 py-7 text-center">${ic('upload', 'size-5')}<span class="mt-1 text-[15px] font-semibold">Choose the song file</span><span class="text-[13px] text-muted-foreground">MP3 or WAV</span></button>`;
const FileRow = (sub, extra = '', icon = 'music') => `<div class="rounded-xl border border-border bg-card/50 p-3"><div class="flex items-center gap-3"><span class="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-muted">${ic(icon)}</span><div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium">Honest final.wav</div><div class="text-[13px] text-muted-foreground">${sub}</div></div>${Pill('Change', 'Change the file')}</div>${extra}</div>`;
const Stack = (...x) => `<div class="flex flex-col gap-4">${x.join('')}</div>`;
const Back = (title, sub) => `<div class="flex items-start gap-1"><button aria-label="Back" class="-ml-3 -mt-2 grid h-11 w-11 shrink-0 place-items-center">${ic('arrow-left', 'size-5')}</button><div><h3 class="font-display text-[20px] leading-tight">${title}</h3><p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">${sub}</p></div></div>`;

const S = {
  ready: Stack(Head('Your fan page', 'One link for fans to play Honest on their app.'), Link(false),
    Box(SongRow('Honest', 'Not on sale yet', '') + `<p class="pb-3 text-[14px] leading-relaxed text-muted-foreground">Fans can buy it here too. They pay once and keep the song.</p><div class="pb-2">${Big('Sell this song')}</div>`)),
  empty: Stack(Head('Your fan page', 'Put Honest on sale and this page goes live. You do not need to be on a store first.'), Big('Sell this song'), `<div class="flex justify-center">${Quiet('Distribute to stores')}</div>`),
  setup: Stack(Back('Sell Honest', 'Fans pay once and download the MP3.'), Drop(), Price(''), Big('Start selling', { cls: 'opacity-50' })),
  filled: Stack(Back('Sell Honest', 'Fans pay once and download the MP3.'), FileRow('Ready · 3:12'), Price('500'), Big('Start selling')),
  failed: Stack(Back('Sell Honest', 'Fans pay once and download the MP3.'), FileRow('Stopped at 62%', `<div role="alert" class="mt-3 flex items-center justify-between gap-3 border-t border-border pt-2"><span class="flex items-center gap-2 text-[14px] text-danger">${ic('circle-alert')}Your network dropped.</span>${Pill('Try again')}</div>`), Price('500'), Big('Start selling', { cls: 'opacity-50' })),
  live: Stack(Head('Your fan page', 'Honest is on sale. Share this link with your fans.'), Link(true),
    Box(SongRow('Honest', '₦500 · 12 sold', Pill('Edit', 'Edit the sale of Honest')))),
  ep: Stack(Head('Your fan page', 'Two of four songs are on sale.'), Link(true, 'lagos-nights'),
    Box(`<div class="divide-y divide-border">${SongRow('Midnight', '₦500 · 8 sold', Pill('Edit', 'Edit Midnight'))}${SongRow('Third Mainland', '₦500 · 3 sold', Pill('Edit', 'Edit Third Mainland'))}${SongRow('Owambe Love', 'Not on sale', Pill('Sell', 'Sell Owambe Love'))}${SongRow('Interlude', 'Not on sale', Pill('Sell', 'Sell Interlude'))}</div>`)),
};
const DropPhone = (inner, name = 'Honest') => Phone(`<div class="flex items-center gap-3 pt-4"><div class="cover h-11 w-11 rounded-lg"></div><div><div class="text-[17px] font-semibold">${name}</div><div class="text-[13px] text-muted-foreground">Babyboy Dorian · Released</div></div></div>`, {
  overlay: `<div class="absolute inset-0 bg-black/50"></div><div class="sheet absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border px-5 pb-8 pt-3"><div class="mx-auto mb-4 h-1 w-10 rounded-full bg-foreground/25"></div>${inner}</div>` });

const tab = (icon, t, on) => `<span class="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium ${on ? 'bg-foreground/10' : 'text-muted-foreground'}">${ic(icon)}${t}</span>`;
const Desk = (inner) => `<div class="wp relative w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-14 items-center justify-between px-6">${Logo()}<div class="flex gap-6 text-sm"><span class="font-semibold">Home</span><span class="text-muted-foreground">Ask Chappi</span><span class="text-muted-foreground">Crew</span></div><span class="h-8 w-8 rounded-full bg-muted"></span></div>
  <div class="px-6 pb-8 pt-5"><div class="flex items-center gap-3 text-[15px]"><span class="text-muted-foreground">Home</span>${ic('chevron-right', 'size-3.5')}<b>Honest</b><span class="text-[13px] text-muted-foreground">Babyboy Dorian · Released</span></div>
  <div class="mt-4 flex gap-1">${tab('list-checks', 'Plan', true)}${tab('globe', 'Distribute')}${tab('heart', 'Fan page')}${tab('radio', 'Pitch')}</div>
  <div class="mt-5 grid grid-cols-3 gap-3">${['Pre-release', 'Release', 'Post-release'].map((t) => Card(`<div class="p-4 text-sm font-semibold">${t}</div>`)).join('')}</div><div class="h-[330px]"></div></div>
  <div class="absolute inset-0 bg-black/50"></div><div class="sheet absolute left-1/2 top-1/2 w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border p-6 shadow-2xl">${inner}</div></div>`;

const decisions = [
  ['Where it lives', 'The Fan page tab, already on every drop. No new tab and no new page.'],
  ['Works for old songs', 'Upload the song right there. It does not matter if the drop started before selling existed.'],
  ['One link', 'Fans play or buy from the same fan page. The link does not change when you start selling.'],
  ['What stays the same', 'The lowest price, the bank step, the fan page and how payments work.'],
];
const asks = [
  ['Yes or no: put selling in the Fan page tab?', 'Yes is recommended. It is where you already get the link for fans.'],
];

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const h2 = 'mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50';
const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sell a song that is already out</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 26 22 17;
  --warn: 166 98 10; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 242 242 240;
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
.sheet { background: rgb(var(--card) / 0.94); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); }
.cover { background: radial-gradient(circle at 70% 30%, #e8734a, transparent 55%), linear-gradient(150deg, #7a1230, #2a0a18); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Mock v1 · 25 Dec 2026 · issue #1805</div>
      <div class="inline-flex items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800"><button data-set="dark" class="theme-btn h-11 rounded-md px-4 font-medium">Dark</button><button data-set="light" class="theme-btn h-11 rounded-md px-4 font-medium">Light</button></div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Sell a song that is already out</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Open the drop, tap Fan page, tap Sell this song. Prices, sales and song files here are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">${decisions.map(([t, d]) => `<div class="${box}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}</div>
  </header>
  <section class="mx-auto mt-16 max-w-[860px]"><h2 class="${h2}">On a phone</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('1. Tap Fan page', 'The song is on stores but not on sale. Selling is the one main button.', DropPhone(S.ready))}
    ${Screen('2. Add the song and a price', 'Both on one screen. Start selling wakes up when both are in.', DropPhone(S.setup))}
    ${Screen('3. Ready to sell', 'It says what you get and what a fan pays. The first time, the bank step you already have comes next.', DropPhone(S.filled))}
    ${Screen('4. On sale', 'Now the main button is Copy link. Edit changes the price or stops the sale.', DropPhone(S.live))}
  </div></section>
  <section class="mx-auto mt-20 max-w-[1240px]"><h2 class="${h2}">Other cases</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('5. Not on any store', 'Today this only says Distribute now. Selling can make the page live by itself.', DropPhone(S.empty))}
    ${Screen('6. An EP or album', 'Each song has its own price. One link for all of them.', DropPhone(S.ep, 'Lagos Nights'))}
    ${Screen('7. The upload stops', 'The file and price stay put. Try again uses the same file.', DropPhone(S.failed))}
  </div></section>
  <section class="mx-auto mt-20 max-w-[1040px]"><h2 class="${h2}">On a computer</h2><div class="overflow-x-auto"><div class="min-w-[760px]">${Screen('8. The same steps, from the page in your screenshot', 'Fan page opens in the middle of the screen.', Desk(S.ready))}</div></div></section>
  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="${h2}">What I need from you</h2>
    <ol class="flex flex-col gap-2.5">${asks.map(([b, t]) => `<li class="${box} text-[15px] text-zinc-600 dark:text-zinc-400"><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</li>`).join('')}</ol>
    <h2 class="${h2} mt-10">Measured vs assumed</h2>
    <ul class="flex flex-col gap-2 text-[15px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured in the code:</b> Sell this song opens only from a project. The Fan page tab has no way to sell. Songs, sales and the fan page already work with a drop that has no project.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> people will look for selling under Fan page. No sale was tested for this mock.</li>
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
