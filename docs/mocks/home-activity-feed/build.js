// Builds docs/mocks/home-activity-feed/mock.html (what your team did on Home, issue 1613). Started from docs/mocks/glass-cards/build.js (approved).
// The card look is copied from docs/mocks/direct-to-fan/build.js (.glass-card), which Oyin approved.
// shadcn/ui (new-york) class strings, the app's tokens, lucide icons, Tailwind compiled inline.
//
// Setup once: in a folder OUTSIDE the pnpm workspace (npm refuses `workspace:*` inside it),
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then
// MOCK_DEPS=<that folder> [MOCK_IMG=<folder with urganize-logo.png and wallpapers/>] node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const DEPS = process.env.MOCK_DEPS || __dirname;
const OUT = path.join(__dirname, 'mock.html');
const WORK = DEPS;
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

// ---------- primitives (shadcn new-york shapes, the new tokens) ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium press';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow',
  outline: 'surface-glass',
  ghost: 'text-foreground',
};
const btnS = { default: 'h-11 px-5', sm: 'h-9 px-4 text-[13px]', icon: 'h-11 w-11' };
const Button = (label, { v = 'default', s = 'default', icon, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}</button>`;
// Form fields keep the control border (border-stroke-control), on a lighter glass.
const Input = (value, placeholder, cls = '') =>
  `<div class="flex h-11 w-full items-center rounded-lg border border-control bg-field px-3 text-[15px] ${cls}"><span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;
const Tile = (icon) => `<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-tile text-foreground">${ic(icon)}</span>`;
const Avatar = (t) => `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tile text-[13px] font-semibold text-foreground">${t}</span>`;
const Cover = (t) => `<span class="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-tile text-[14px] font-bold text-foreground">${t}</span>`;
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
const Chevron = () => `<span class="text-muted-foreground">${ic('chevron-right')}</span>`;
const Bar = (w, h = 10) => `<span class="block rounded-full bg-skel" style="width:${w};height:${h}px"></span>`;

// Phone top bar: Home | Assistant, ink underline (was green).
const TopBar = (active = 'Home') => `<div class="glass-bar flex items-center justify-between px-4 pt-3">
  <div class="flex gap-6 text-[17px] font-semibold">
    ${['Home', 'Assistant'].map(t => `<span class="pb-2.5 ${t === active ? 'border-b-2 border-foreground text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}
  </div>
  ${Avatar('OY').replace('h-10 w-10', 'h-8 w-8 mb-2')}
</div>`;

const Phone = (inner, { sheet = '' } = {}) => `<div class="wp relative h-[780px] w-[375px] overflow-hidden rounded-[32px] text-foreground shadow-2xl ring-1 ring-black/10">
  <div class="flex h-full flex-col">${inner}</div>${sheet}
</div>`;
const Screen = (title, note, inner) => `<figure class="flex w-[375px] flex-col gap-3">
  <figcaption><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${title}</div><div class="text-[13px] text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>
  ${inner}
</figure>`;

// ---------- What your team did: one line per event, on a glass card ----------
const Day = (t) => `<div class="px-4 pb-1 pt-4 text-[12.5px] font-medium text-muted-foreground">${t}</div>`;
const q = (t) => `<b class="font-semibold">“${t}”</b>`;
const b = (t) => `<b class="font-semibold">${t}</b>`;
const Ev = (lead, text, under, when, i) => `<div class="flex items-start gap-3 px-4 py-3 ${i ? 'border-t border-hair' : ''}">${lead}<div class="min-w-0 flex-1"><div class="text-[14.5px] leading-5">${text}</div><div class="mt-0.5 text-[12.5px] text-muted-foreground">${under}${when ? ` · <span class="tabular-nums">${when}</span>` : ''}</div></div></div>`;
const ROLL = 'Lagos Nights rollout · Ayo Lane';
const FEED = `${Day('Today')}
  ${Ev(Avatar('TO'), `${b('Tolu')} finished ${q('Cover art')} and 3 more`, ROLL, '2:10 pm', 0)}
  ${Ev(Avatar('KE'), `${b('Kemi')} commented on ${q('Press photos')}`, ROLL, '1:05 pm', 1)}
  ${Day('Yesterday')}
  ${Ev(Cover('WS').replace('h-11 w-11', 'h-10 w-10'), `${b('Water Sign')} came out`, 'Song by Ayo Lane', '', 0)}
  ${Ev(Avatar('KE'), `${b('Kemi')} got ${q('Water Sign')} on a playlist`, 'Naija Fresh playlist', '4:30 pm', 1)}
  ${Ev(Avatar('DA'), `${b('Dami')} said the photo shoot went well`, ROLL, '11:20 am', 2)}`;
const FeedHead = (right = true, big = false) => `<div class="flex items-center justify-between ${big ? 'px-5 pt-5 text-[17px]' : 'px-4 pt-4 text-[14px]'} font-semibold"><span>What your team did</span>${right ? `<span class="inline-flex items-center gap-1 text-[13px] font-medium">See all ${ic('arrow-right', 'size-3.5')}</span>` : ''}</div>`;
const FeedCard = (inner, right = true, big = false) => `<section class="surface-glass rounded-xl pb-1">${FeedHead(right, big)}${inner}</section>`;

const SKEL = `<div class="flex flex-col gap-4 px-4 py-4">${[0, 1, 2].map(() => `<div class="flex items-center gap-3"><span class="h-10 w-10 shrink-0 rounded-full bg-skel"></span><div class="flex flex-1 flex-col gap-2">${Bar('70%')}${Bar('40%', 8)}</div></div>`).join('')}</div>`;
const EMPTY = `<p class="px-4 pb-4 pt-2 text-[14px] text-muted-foreground">Nothing from your team this week. <span class="font-semibold text-foreground underline underline-offset-2">Invite someone</span></p>`;
const FAIL = `<p class="px-4 pb-4 pt-2 text-[14px] text-danger">Could not load this. <span class="font-semibold underline underline-offset-2">Try again</span></p>`;

// The chat box, docked at the bottom like a chat (Oyin, 18 Dec).
const Composer = `<div class="surface-glass surface-glass-strong flex items-center gap-2 rounded-full p-1.5 pl-2"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-control">${ic('plus')}</span><p class="flex-1 truncate text-[14.5px] text-muted-foreground">What is slipping? Just ask.</p><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up')}</span></div>`;

// Phone Home, as live: greeting, chat box, then the new card, then Artists.
const phoneHome = (card) => Phone(`${TopBar()}
<div class="flex flex-col gap-5 overflow-hidden px-4 pb-24 pt-4">
  <h1 class="font-display text-[24px] leading-tight">Good morning, Oyin.</h1>
  ${card}
  <section class="surface-glass rounded-xl"><div class="flex items-center justify-between px-4 py-4 text-[14px] font-semibold"><span>Artists</span><span class="text-muted-foreground">2</span></div></section>
</div>`, { sheet: `<div class="absolute inset-x-4 bottom-5">${Composer}</div>` });

// Computer Home, as live (glass-cards mock 6), with the new card after My activities and Delegated.
const desk = `<div class="wp relative w-full overflow-hidden rounded-2xl text-foreground shadow-2xl ring-1 ring-black/10">
  <div class="glass-bar grid grid-cols-3 items-center px-8 py-3">
    <div class="flex items-center gap-2">${Logo()}</div>
    <div class="flex justify-center gap-1 text-[13px]"><span class="surface-glass rounded-full px-4 py-1.5 font-medium">Home</span><span class="px-4 py-1.5 text-muted-foreground">Assistant</span></div>
    <div class="flex items-center justify-end gap-3"><span class="surface-glass grid h-9 w-9 place-items-center rounded-full">${ic('search')}</span>${Avatar('OY').replace('h-10 w-10', 'h-8 w-8')}</div>
  </div>
  <div class="mx-auto flex max-w-[1120px] flex-col gap-6 px-10 pb-28 pt-8">
    <div class="grid grid-cols-2 gap-6">
      <section class="surface-glass rounded-xl pb-2"><div class="px-5 pt-5 text-[17px] font-semibold">My activities</div><div class="px-5 py-3 text-[14px] text-muted-foreground">As today</div></section>
      <section class="surface-glass rounded-xl pb-2"><div class="px-5 pt-5 text-[17px] font-semibold">Delegated</div><div class="px-5 py-3 text-[14px] text-muted-foreground">As today</div></section>
    </div>
    <div class="grid grid-cols-2 gap-6">
      ${FeedCard(FEED, true, true)}
      <div class="flex flex-col gap-6">
        <section class="surface-glass rounded-xl"><div class="flex items-center justify-between px-5 py-5 text-[17px] font-semibold"><span>Team <span class="text-[13px] font-normal text-muted-foreground">5 people</span></span><span class="text-[13px] font-medium">Open team →</span></div></section>
        <section class="surface-glass rounded-xl"><div class="flex items-center justify-between px-5 py-5 text-[17px] font-semibold"><span>Artists <span class="text-[13px] font-normal text-muted-foreground">2</span></span></div></section>
      </div>
    </div>
  </div>
  <div class="absolute inset-x-0 bottom-6 mx-auto w-full max-w-[640px] px-6">${Composer}</div>
</div>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What your team did on Home, mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Proposed tokens for apps/web/app/globals.css. Light = day picture, dark = night sky. */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 255 255 255;
  --muted-foreground: 44 40 34;
  --glass-fill: rgb(255 255 255 / 0.6); --glass-rim: rgb(255 255 255 / 0.85);
  --glass-bowl: rgb(26 22 17 / 0.07); --glass-lip: rgb(255 255 255 / 0.95); --glass-drop: rgb(26 22 17 / 0.08);
  --glass-strong: rgb(255 255 255 / 0.82);
  --tile: rgb(26 22 17 / 0.06); --field: rgb(255 255 255 / 0.7); --control: rgb(127 122 115);
  --hair: rgb(26 22 17 / 0.08); --skel: rgb(26 22 17 / 0.08); --danger: 150 26 26;
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --muted-foreground: 214 211 203;
  --glass-fill: rgb(255 255 255 / 0.08); --glass-rim: rgb(255 255 255 / 0.16);
  --glass-bowl: rgb(0 0 0 / 0.35); --glass-lip: rgb(255 255 255 / 0.12); --glass-drop: rgb(0 0 0 / 0.3);
  --glass-strong: rgb(30 30 32 / 0.82);
  --tile: rgb(255 255 255 / 0.08); --field: rgb(255 255 255 / 0.06); --control: rgb(150 150 148);
  --hair: rgb(255 255 255 / 0.1); --skel: rgb(255 255 255 / 0.12); --danger: 255 170 160;
}
.surface-glass { background: var(--glass-fill); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid var(--glass-rim); box-shadow: inset 0 3px 8px -2px var(--glass-bowl), inset 0 -1px 0 var(--glass-lip), 0 6px 16px var(--glass-drop); }
.surface-glass-strong { background: var(--glass-strong); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.97); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v6 · 18 Dec 2026 · issue #1613</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">What your team did, on Home</h1>
    <p class="mt-3 max-w-[60ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">One new glass card on Home. One line per event: who, what, which rollout, when. Everything else on Home is as it is today. Names and songs are made up.</p>
  </header>

  <section class="mx-auto mt-12 max-w-[1640px]">
    <h2 class="mx-auto mb-6 max-w-[880px] text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Home', 'The new card at the top. The chat box sits at the bottom, like a chat. See all opens the rest.', phoneHome(FeedCard(FEED)))}
      ${Screen('2. Loading', 'Grey shapes on the same card.', phoneHome(FeedCard(SKEL, false)))}
      ${Screen('3. Nothing yet', 'One line and a link.', phoneHome(FeedCard(EMPTY, false)))}
      ${Screen('4. Failed', 'One line and Try again.', phoneHome(FeedCard(FAIL, false)))}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1280px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">5. Home on a computer</h2>
    <p class="mb-6 text-[14px] text-zinc-600 dark:text-zinc-400">The new card sits under My activities and Delegated, beside Team and Artists. The chat box sits at the bottom. You can move the card in Customise Home.</p>
    ${desk}
  </section>

  <section class="mx-auto mt-16 max-w-[880px] text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <p class="mt-3"><b class="text-zinc-900 dark:text-zinc-100">Yes or no on this card.</b> If yes, I write the build plan next. No code before that.</p>
    <h2 class="mt-8 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <p class="mt-3"><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> every line uses data the app already keeps (who changed an activity, comments, how-it-went reviews, playlist pitches, release dates). The menu, cards and Home layout are copied from the approved glass-cards mock, live since v1.318.0.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">One small gap:</b> the log saves that an activity changed, not that it was ticked done. One small change to that log line (no new table) makes "finished" exact.</p>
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
    colors: {
      background: 'rgb(var(--background) / <alpha-value>)', foreground: 'rgb(var(--foreground) / <alpha-value>)',
      primary: 'rgb(var(--primary) / <alpha-value>)', 'primary-foreground': 'rgb(var(--primary-foreground) / <alpha-value>)',
      'muted-foreground': 'rgb(var(--muted-foreground) / <alpha-value>)', danger: 'rgb(var(--danger) / <alpha-value>)',
      tile: 'var(--tile)', field: 'var(--field)', control: 'var(--control)', hair: 'var(--hair)', skel: 'var(--skel)',
    },
  } },
};`;
fs.writeFileSync(path.join(WORK, 'tailwind.config.js'), cfg);
fs.writeFileSync(path.join(WORK, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`node ${JSON.stringify(path.join(DEPS, 'node_modules/tailwindcss/lib/cli.js'))} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: WORK, stdio: 'pipe' });
const css = fs.readFileSync(path.join(WORK, 'out.css'), 'utf8');
const IMG = process.env.MOCK_IMG || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(IMG, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
