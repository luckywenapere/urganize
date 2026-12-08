// Builds docs/mocks/chappi-box-phone/mock.html (the Chappi box over lists on a phone, issue 1553)
// from shadcn/ui (new-york) class strings, the app's tokens, lucide icons and Tailwind compiled inline.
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

// ---------- the review card ----------

// ---------- the Chappi box on a phone (issue 1553) ----------
// The pill as it is in HomeAskBar: attach, the input, mic, send. Solid surface, full shadow.
const Pill = (placeholder) => `<div class="flex items-center gap-1 rounded-full border border-input/40 bg-card p-1.5 shadow-lg">
  <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('plus', 'size-5')}</span>
  <span class="min-w-0 flex-1 truncate px-1 text-[16px] text-muted-foreground">${placeholder}</span>
  <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('mic', 'size-4')}</span>
  <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/40 text-primary-foreground">${ic('arrow-up', 'size-4')}</span>
</div>`;
const CAPTION = 'Chappi can get things wrong. Check anything important.';
const OLD_CAPTION = 'AI can get things wrong. Check anything important.';

// A row in a list: title and one quiet line, a tick on the left.
const Row = (title, sub, done = false) => `<div class="flex items-center gap-3 px-4 py-3">
  <span class="grid h-5 w-5 shrink-0 place-items-center rounded-full border ${done ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}">${done ? ic('check', 'size-3') : ''}</span>
  <div class="min-w-0 flex-1"><div class="truncate text-[15px] ${done ? 'text-muted-foreground line-through' : ''}">${title}</div><div class="truncate text-[13px] text-muted-foreground">${sub}</div></div>
</div>`;
const List = (rows) => `<div class="glass-card divide-y divide-[rgb(var(--stroke)/0.08)] rounded-xl">${rows.map((r) => Row(...r)).join('')}</div>`;

const artistRows = [
  ['Send the master to the distributor', 'Honest · due Mon 8 Dec'],
  ['Book the cover shoot', 'Honest · due Wed 10 Dec'],
  ['Pitch to three playlists', 'Honest · due Fri 12 Dec'],
  ['Post the teaser', 'Honest · due Sat 13 Dec'],
  ['Split sheet signed', 'Honest · due Sun 14 Dec'],
  ['Radio list ready', 'Honest · due Mon 15 Dec'],
  ['Release day post', 'Honest · due Fri 19 Dec'],
  ['Thank the playlist curators', 'Honest · due Mon 22 Dec'],
  ['Look back on the release', 'Honest · due Fri 16 Jan'],
];
const rolloutRows = [
  ['Final mix approved', 'Pre-release · done', true],
  ['Cover art ready', 'Pre-release · due Tue 9 Dec'],
  ['Send the master to the distributor', 'Pre-release · due Mon 8 Dec'],
  ['Pitch to three playlists', 'Pre-release · due Fri 12 Dec'],
  ['Post the teaser', 'Release week · due Sat 13 Dec'],
  ['Release day post', 'Release week · due Fri 19 Dec'],
  ['Share the smart link', 'Release week · due Fri 19 Dec'],
  ['Thank the playlist curators', 'Post-release · due Mon 22 Dec'],
  ['Look back on the release', 'Post-release · due Fri 16 Jan'],
];

const ArtistTop = () => `<div class="flex items-center gap-3 pt-2">
  <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
  <div class="font-display text-[20px] leading-tight">Dorian</div>
</div>
<div class="text-[13px] font-semibold text-muted-foreground">Up next</div>`;
const RolloutTop = () => `<div class="flex items-center gap-3 pt-2">
  <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
  <div class="min-w-0"><div class="text-[13px] text-muted-foreground">Dorian</div><div class="font-display text-[20px] leading-tight">Honest</div></div>
</div>
<div class="text-[13px] font-semibold text-muted-foreground">Pre-release</div>`;

// The box pinned 16px above the bottom of the phone, as .swipe-dock places it.
// caption: 'old' prints the line straight over the rows (today), 'new' sits under the
// box on the empty chat, false leaves it out.
const Dock = (placeholder, caption) => `<div class="absolute inset-x-4 bottom-4 z-10">
  ${Pill(placeholder)}
  ${caption === 'old' ? `<p class="mt-1.5 text-center text-[11px] leading-4 text-foreground">${OLD_CAPTION}</p>` : ''}
  ${caption === 'new' ? `<p class="mt-2 text-center text-[12px] leading-4 text-muted-foreground">${CAPTION}</p>` : ''}
</div>`;

function Phone(content, dock, { end = false } = {}) {
  return `<div class="relative flex h-[720px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col ${end ? 'justify-end' : ''} gap-3 overflow-hidden px-4 ${end ? 'pb-[88px]' : ''}">${content}</div>
    ${dock}
  </div>`;
}

// Ask Chappi: the chat thread, the box, the caption under it on the empty space.
const Bubble = (text, me = false) => `<div class="${me ? 'ml-auto bg-primary text-primary-foreground' : 'glass-card'} max-w-[80%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed">${text}</div>`;
const ChatTop = () => `<div class="flex items-center gap-2 pt-2 text-[15px] font-semibold"><span class="rounded-full px-3 py-1.5 text-muted-foreground">Home</span><span class="rounded-full bg-card/70 px-3 py-1.5">Ask Chappi</span></div>`;

const s1 = Phone(`${ArtistTop()}${List(artistRows)}`, Dock('Reply or hold to talk', 'old'));
const s2 = Phone(`${ArtistTop()}${List(artistRows)}`, Dock('Reply or hold to talk', false));
const s3 = Phone(`${RolloutTop()}${List(rolloutRows)}`, Dock('Ask Chappi, just you', false));
const s4 = Phone(`<div class="text-[13px] font-semibold text-muted-foreground">Pre-release</div>${List(rolloutRows)}`, Dock('Ask Chappi, just you', false), { end: true });
const s5 = Phone(`${ChatTop()}<div class="flex flex-1 flex-col justify-end gap-3 pb-[112px]">${Bubble('What is left on Honest this week?', true)}${Bubble('Two things: send the master to the distributor by Monday, and book the cover shoot by Wednesday.')}</div>`, Dock('Reply or hold to talk', 'new'));

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['No line printed over the list', 'On the artist page, a rollout, a project and every other page with a list, the box has no caption under it. Nothing prints on top of the rows any more.'],
  ['The line stays where you talk to Chappi', 'Ask Chappi keeps it, under the box, on the empty space of the chat, where it belongs. It says Chappi, not AI.'],
  ['The last row is never hidden', 'Scroll to the end and the last row stops 16px above the box. The page already has that room; it shrinks to fit the smaller box.'],
  ['Chappi in the box', '"Ask AI, just you" becomes "Ask Chappi, just you".'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I change the box on these pages and show you before it goes live.'],
  ['Home and the Artists list:', 'keep the line there too (recommended: on Home the box opens the chat, and the line sits on the wallpaper, not on rows), or drop it everywhere except Ask Chappi?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chappi box on a phone mock</title>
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
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Mock v1 · 5 Dec 2026 · issue #1553</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">The Chappi box stops covering the list</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">On a phone, the box at the bottom of the artist page and a rollout prints its small line straight over the rows underneath, so neither can be read. The artist, rollout and activities here are made up.</p>
    <div class="mt-8 grid gap-4 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('Today: artist page', 'The line under the box prints on top of a row. Both are unreadable.', s1, true)}
      ${Screen('1. Artist page', 'The box only. Rows pass under a solid box, nothing prints on them.', s2, true)}
      ${Screen('2. Rollout page', 'Same box, says Chappi. The team chat stays on the top bar.', s3, true)}
    </div>
    <div class="mt-8 flex flex-wrap justify-center gap-8">
      ${Screen('3. Scrolled to the end', 'The last row stops 16px above the box. Nothing is hidden.', s4, true)}
      ${Screen('4. Ask Chappi', 'The line stays here, under the box, on the empty chat. It says Chappi.', s5, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    <p class="mt-3 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">Nothing changes. This box only shows on a phone; a computer has the Chappi side panel, which keeps its line under its own box.</p>
  </section>

  <section class="mx-auto mt-16 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[15px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured</b> (live artist page, 375px, 5 Dec): the box with its line is 80px tall, the page already leaves 120px under the list, and the line has no background (transparent). So the end of the list was never hidden; the line printing over rows while you scroll is the whole problem.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured</b> (code): the same box shows on every phone page outside Home, Ask Chappi and Artists: an artist, a rollout, a project, the team, relationships and the rest. The fix covers all of them at once.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> nobody needs the warning on a page where they have not yet talked to Chappi. They see it on the chat, where the answers are.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> Shopify and Material both say a bar floating over a list needs the list padded by its height; ChatGPT keeps its "can make mistakes" line under the chat box only.</li>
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
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
