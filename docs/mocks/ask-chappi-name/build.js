// Builds docs/mocks/ask-chappi-name/mock.html (Ask Chappi says Chappi, issue 1554)
// from shadcn/ui (new-york) class strings, the app's tokens, lucide icons and Tailwind compiled inline.
// Started from docs/mocks/feedback-form/build.js (the urganize-mocks kit).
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

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-3 overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
// ---------- Ask Chappi ----------
// Same page as today (left column of chats, header line, thread, box). Only the words change.
const ChatItem = (title, detail, active, icon) => `<div class="flex items-center gap-3 rounded-lg px-2 py-2 ${active ? 'bg-card/70 shadow-sm' : ''}">
  ${icon}
  <div class="min-w-0"><div class="truncate text-[14px] font-semibold">${title}</div><div class="truncate text-[13px] text-muted-foreground">${detail}</div></div>
</div>`;
const Cover = (c) => `<span class="h-8 w-8 shrink-0 rounded-lg" style="background:${c}"></span>`;
const ChappiMark = `<span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">${ic('message-circle', 'size-4')}</span>`;

const Me = (t) => `<div class="flex justify-end"><div class="max-w-[80%] rounded-2xl rounded-br-md bg-primary/15 px-4 py-2.5 text-[15px] text-foreground">${t}</div></div>`;
const Bot = (t) => `<div class="max-w-[88%] text-[15px] leading-relaxed">${t}</div>`;
const Thread = `<div class="flex flex-col gap-4">
  ${Me("What's overdue this week?")}
  ${Bot('Two things are late on <b>Honest</b>: the split sheets (due Tuesday) and the cover art (due Wednesday). Move both to Friday?')}
  ${Me('Yes, move them')}
  ${Bot('Done. Both are now due Friday 11 Dec.')}
</div>`;
const Box = (placeholder, hint) => `<div class="flex flex-col gap-2">
  <div class="glass-card flex h-12 items-center gap-2 rounded-full pl-4 pr-1.5">
    <span class="flex-1 truncate text-[15px] text-muted-foreground">${placeholder}</span>
    <span class="grid h-9 w-9 place-items-center rounded-full text-muted-foreground">${ic('mic', 'size-4')}</span>
    <span class="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up', 'size-4')}</span>
  </div>
  ${hint ? `<p class="text-center text-[12px] text-muted-foreground">${hint}</p>` : ''}
</div>`;
const DISCLAIMER = 'Chappi can get things wrong. Check anything important.';

const TopNav = (active) => `<div class="flex items-center gap-1 text-[14px] font-medium">
  ${['Home', 'Ask Chappi', 'Rollout chats'].map((t) => `<span class="rounded-full px-3 py-1.5 ${t === active ? 'bg-card/70 text-foreground shadow-sm' : 'text-muted-foreground'}">${t}</span>`).join('')}
</div>`;

function DesktopApp(inner, active = 'Ask Chappi') {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}Ask Chappi | Urganize</span></div>
    <div class="glass-bar flex items-center gap-6 border-b border-border px-6 py-3">${Logo()}${TopNav(active)}</div>
    ${inner}
  </div>`;
}

const askDesktop = DesktopApp(`<div class="p-6"><div class="grid h-[560px] grid-cols-[256px_minmax(0,1fr)] overflow-hidden rounded-xl glass-card">
  <nav class="flex flex-col gap-1 border-r border-border p-4">
    ${ChatItem('Ask about everything', 'All your artists and rollouts', true, ChappiMark)}
    <p class="px-2 pb-1 pt-4 text-[12px] font-semibold text-muted-foreground">Rollout chats</p>
    ${ChatItem('Honest', 'Dorian · Last message 2h ago', false, Cover('#c9a46b'))}
    ${ChatItem('Lagos Nights', 'Tems Ade · No messages yet', false, Cover('#6b8fc9'))}
  </nav>
  <section class="flex min-w-0 flex-col">
    <div class="flex items-center gap-2 border-b border-border px-6 py-3">
      <p class="min-w-0 truncate text-[14px]"><span class="font-semibold">Ask about everything</span><span class="text-muted-foreground"> · Chappi can see all your artists and rollouts</span></p>
      ${Button('What Chappi did', { v: 'ghost', s: 'sm', icon: 'clock', cls: 'ml-auto text-primary' })}
    </div>
    <div class="flex-1 overflow-hidden px-6 py-6">${Thread}</div>
    <div class="px-6 pb-4">${Box('Ask Chappi…', DISCLAIMER)}</div>
  </section>
</div></div>`);

function PhoneApp(content, { tab = 'Ask Chappi' } = {}) {
  return Phone(`<div class="flex items-center justify-between pt-2">${Logo()}<span class="grid h-9 w-9 place-items-center rounded-full bg-card/60 text-[13px] font-semibold">OW</span></div>
  <div class="flex gap-1 text-[14px] font-medium">${['Home', 'Ask Chappi'].map((t) => `<span class="rounded-full px-3 py-1.5 ${t === tab ? 'bg-card/70 shadow-sm' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>
  ${content}`);
}

const askPhone = PhoneApp(`<div class="flex items-center gap-2">
    <span class="text-[13px] text-muted-foreground">Everything</span>
    ${Button('Rollout chats', { v: 'outline', s: 'sm', icon: 'message-square', cls: 'ml-auto' })}
  </div>
  <div class="flex-1 overflow-hidden pt-2">${Thread}</div>
  ${Box('Ask Chappi…', DISCLAIMER)}`);

// The floating box over a rollout page: the caption sits on the box's own strip, not over the rows.
const RolloutRow = (t, d) => `<div class="flex items-center justify-between border-b border-border py-3 text-[15px]"><span>${t}</span><span class="text-[13px] text-muted-foreground">${d}</span></div>`;
const floatPhone = Phone(`<div class="flex items-center gap-3 pt-3">
    <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
    <div><div class="text-[13px] text-muted-foreground">Dorian</div><div class="font-display text-[19px] leading-tight">Honest</div></div>
  </div>
  <div class="glass-card rounded-xl px-4">
    ${RolloutRow('Send split sheets', 'Fri 11 Dec')}${RolloutRow('Cover art final', 'Fri 11 Dec')}${RolloutRow('Pitch to curators', 'Mon 14 Dec')}${RolloutRow('Teaser on Instagram', 'Wed 16 Dec')}
  </div>
  <div class="absolute inset-x-0 bottom-0 glass-bar border-t border-border px-4 pb-4 pt-3">${Box('Ask Chappi, just you', DISCLAIMER)}</div>`);

const settingsPhone = PhoneApp(`<div class="font-display pt-2 text-[22px]">Settings</div>
  <div class="glass-card flex flex-col rounded-xl px-4">
    ${['Profile', 'Artists and brand', 'Team', 'Chappi', 'Credits', 'Notifications'].map((t) => `<div class="flex items-center justify-between border-b border-border py-3 text-[15px] last:border-0"><span>${t}</span>${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`).join('')}
  </div>
  <div class="glass-card flex flex-col gap-1 rounded-xl p-4">
    <div class="text-[15px] font-semibold">Search</div>
    ${Input('', 'Search or ask Chappi')}
  </div>`, { tab: '' });

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['Chappi, not AI', 'Every place the assistant is named: the box, the header line, What Chappi did, the warning under the box, the browser tab, Settings, search. 188 strings in all.'],
  ['"AI" stays where it means the technology', 'The privacy switch ("our AI partners"), bring your own AI on WhatsApp, admin pages. That is the tool, not Chappi.'],
  ['Rollouts becomes Rollout chats', 'The link opens one chat per rollout, which on a computer sits inside Ask Chappi. The page was right, the label was not. Ask Chappi already calls that list "Rollout chats".'],
  ['Nothing else moves', 'Same layout, same buttons. Only words change.'],
];
const credits = [
  ['Just "credits" (recommended)', '"You have 120 credits left", "Credits" page. Credits also pay for curator pitches, so naming them after Chappi would be wrong on the pitch screens.'],
  ['"Chappi credits"', 'Ties them to the assistant. Reads oddly when you spend them on a pitch.'],
  ['Keep "AI credits"', 'No change. The one place "AI" would still name something Chappi does.'],
];
const asks = [
  ['Build this version?', 'If yes, I change the 188 strings, the Rollout chats label and the tests, then show you before it goes live.'],
  ['Credits:', 'just "credits" (recommended), "Chappi credits", or keep "AI credits"?'],
];

const before = [
  ['Ask AI…', 'Ask Chappi…'],
  ['Ask AI, just you', 'Ask Chappi, just you'],
  ['AI can see all your artists and rollouts', 'Chappi can see all your artists and rollouts'],
  ['What AI did', 'What Chappi did'],
  ['AI can get things wrong. Check anything important.', 'Chappi can get things wrong. Check anything important.'],
  ['AI | Urganize (browser tab)', 'Ask Chappi | Urganize'],
  ['AI (Settings page and menu)', 'Chappi'],
  ['Search or ask AI', 'Search or ask Chappi'],
  ['Rollouts (link)', 'Rollout chats'],
  ['AI credits', 'Credits (your call)'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ask Chappi mock</title>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 5 Dec 2026 · issue #1554</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Ask Chappi says Chappi</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">The assistant is called Chappi since 21 Nov, but the page still says "AI". This mock is the same page with the words fixed. The chat and the rollouts are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('1. Ask Chappi', 'Header line, What Chappi did, the box and the warning under it. The top bar reads Rollout chats.', askDesktop)}
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('2. Ask Chappi', 'The button to the rollout chats says Rollout chats.', askPhone, true)}
      ${Screen('3. The box on a rollout', 'Ask Chappi, just you. The warning sits on the box, not over the list.', floatPhone, true)}
      ${Screen('4. Settings and search', 'The Settings row and the search box say Chappi.', settingsPhone, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Before and after, the ones you see most</h2>
    <div class="mt-4 overflow-hidden ${box} p-0">
      <table class="w-full text-left text-[14px]">
        <thead><tr class="text-zinc-500"><th class="px-4 py-2 font-medium">Now</th><th class="px-4 py-2 font-medium">After</th></tr></thead>
        <tbody>${before.map(([a, b]) => `<tr class="border-t border-zinc-200 dark:border-zinc-800"><td class="px-4 py-2 text-zinc-500">${a}</td><td class="px-4 py-2 font-medium text-zinc-900 dark:text-zinc-100">${b}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="mt-3 text-[13px] text-zinc-500">The full list of all 272 strings, with file and line, is in "Strings before and after.md" beside this mock.</p>

    <h2 class="mt-12 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Credits: your call</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${credits.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${String.fromCharCode(65 + i)}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>

    <h2 class="mt-12 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> every "AI" string in the app's code on main (v1.315.0, 5 Dec): 188 name the assistant, 16 are about credits, 38 mean the technology, 30 are admin only. Credits pay for curator pitches as well as Chappi (pitching code).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> the Rollouts link goes to the rollout chats, which open inside Ask Chappi on a computer (Nov 12, #1218).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not in this sweep:</b> the phone app shell, the marketing site and the docs site.</li>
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
