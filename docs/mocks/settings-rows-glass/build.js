// Builds docs/mocks/settings-rows-glass/mock.html (settings rows on the glass card, issue 1556)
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

// ---------- the settings rows (issue 1556) ----------
// BEFORE: SettingsRows.tsx today. A 4% ink tint, no blur, no line, labels at 60% ink.
// AFTER: the card Team, Plan and billing and Trash already use (rounded-2xl, hairline, surface),
// shown as glass over the picture (.app-glass), labels at full ink, values one step quieter.
const BEFORE_GROUP = 'mb-3 rounded-[20px] bg-[rgb(var(--stroke)/0.04)] px-4';
const AFTER_GROUP = 'mb-3 glass-card rounded-2xl px-4';
const BEFORE_LINE = 'border-b border-[rgb(var(--stroke)/0.07)] last:border-b-0';
const AFTER_LINE = 'border-b border-border last:border-b-0';

// One row: label left, value right.
function Row(label, value, { after, danger = false, plus = false } = {}) {
  const lab = danger ? 'text-danger' : after ? 'text-foreground' : 'text-foreground/60';
  const val = plus
    ? (after ? `<span class="text-muted-foreground">${ic('chevron-right', 'size-4')}</span>` : '<span class="text-foreground/35">+</span>')
    : `<span class="${after ? 'text-muted-foreground' : 'text-foreground'}">${value}</span>`;
  return `<div class="flex min-h-[54px] items-center justify-between gap-4 ${after ? AFTER_LINE : BEFORE_LINE} text-[16px]"><span class="${lab}">${label}</span><span class="min-w-0 truncate text-right">${val}</span></div>`;
}
const Group = (rows, after) => `<div class="${after ? AFTER_GROUP : BEFORE_GROUP}">${rows.join('')}</div>`;

function Security(after) {
  return Group([Row('Password', 'Change', { after }), Row('Download your data', '', { after, plus: true }), Row('Cookies', '', { after, plus: true })], after)
    + Group([Row('Delete account', '', { after, danger: true, plus: true })], after);
}
function Profile(after) {
  return `<div class="mb-4 flex items-center gap-4"><span class="grid h-16 w-16 place-items-center rounded-full bg-primary text-[22px] font-semibold text-primary-foreground">O</span><span class="text-[15px] font-medium ${after ? 'text-primary' : 'text-primary'}">Change photo</span></div>`
    + Group([Row('Name', 'Oyin', { after }), Row('Email', 'oyin@urganize.app', { after })], after);
}
function Notifications(after) {
  const sw = `<span class="relative inline-block h-[30px] w-[50px] rounded-full bg-primary"><span class="absolute left-[23px] top-[3px] h-6 w-6 rounded-full bg-white shadow"></span></span>`;
  return Group([`<div class="flex min-h-[54px] items-center justify-between gap-4 text-[16px]"><span class="text-foreground">Push on this phone</span>${sw}</div>`], after)
    + `<p class="px-1 text-[13px] ${after ? 'text-muted-foreground' : 'text-foreground/60'}">You get a push when someone gives you an activity or a rollout date moves.</p>`;
}
function Skeleton() {
  const bar = (w) => `<div class="flex min-h-[54px] items-center justify-between ${AFTER_LINE}"><span class="h-3.5 rounded-full bg-foreground/10" style="width:${w}px"></span><span class="h-3.5 w-12 rounded-full bg-foreground/10"></span></div>`;
  return `<div class="${AFTER_GROUP}">${bar(88)}${bar(140)}${bar(72)}</div><div class="${AFTER_GROUP}">${bar(112)}</div>`;
}

const PhoneTop = (title) => `<div class="flex items-center gap-3 pb-2 pt-3"><span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span><h3 class="font-display text-[22px] leading-tight">${title}</h3></div>`;

function Phone(content) {
  return `<div class="relative flex h-[640px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app/dashboard/account?page=security</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

// The settings menu on a computer (SettingsDesk.tsx). After: the same glass card behind it.
function Menu(after) {
  const item = (label, on, count) => `<div class="flex items-center justify-between rounded-[10px] px-3 py-2 text-sm ${on ? 'bg-[#e6e1d6]/80 font-semibold text-foreground' : after ? 'text-foreground/80' : 'text-muted-foreground'}"><span>${label}</span>${count ? `<span class="text-xs tabular-nums text-muted-foreground">${count}</span>` : ''}</div>`;
  const head = (t) => `<p class="px-3 pb-1.5 pt-4 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">${t}</p>`;
  return `<nav class="${after ? 'glass-card rounded-2xl p-2' : ''}">
    <div class="flex items-center gap-3 px-2 pb-4 pt-1"><span class="grid h-10 w-10 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">O</span><div><p class="text-sm font-semibold">Oyin</p><p class="text-[13px] text-muted-foreground">Innr Trth</p></div></div>
    <div class="mx-1 mb-1 flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm text-muted-foreground">${ic('search', 'size-4')}Search settings</div>
    ${head('Your team')}${item('Team', false, 2)}${item('Artists and brand')}${item('Plan and billing')}${item('AI credits')}${item('AI')}${item('Trash', false, 2)}
    ${head('You')}${item('Profile')}${item('Notifications')}${item('Appearance')}${item('Security', true)}${item('Admin')}
  </nav>`;
}
const DeskPage = (after) => `<div class="mx-auto grid max-w-[1000px] grid-cols-[220px_minmax(0,1fr)] items-start gap-8 px-6 pb-16 pt-6">
  ${Menu(after)}
  <section class="min-w-0">
    <h3 class="font-display text-[30px] leading-[38px]">Security</h3>
    <p class="mb-6 mt-1 text-sm text-muted-foreground">Your password, your data, and leaving or deleting.</p>
    <div class="max-w-[640px]">${Security(after)}</div>
  </section>
</div>`;

const p1 = Phone(PhoneTop('Security') + Security(false));
const p2 = Phone(PhoneTop('Security') + Security(true));
const p3 = Phone(PhoneTop('Profile') + Profile(true));
const p4 = Phone(PhoneTop('Notifications') + Notifications(true));
const p5 = Phone(PhoneTop('Security') + Skeleton());
const d1 = Desktop(DeskPage(false));
const d2 = Desktop(DeskPage(true));

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['The card Team already uses', 'Rows sit on the same card as Team, Plan and billing and Trash: a see-through card with a thin line, so the picture stays but the words stand off it.'],
  ['Labels at full strength', 'Today the row names are 60% ink on a bright photo. Now they are full ink, and the value on the right is one step quieter.'],
  ['The menu gets a card too', 'On a computer the settings menu floated on the photo. It sits on the same card now.'],
  ['One file, six pages', 'AI, Profile, Notifications, Appearance, Security and Admin all change at once. Nothing about how settings save changes.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I change the rows, the menu and their loading shapes, and open a pull request for you to approve.'],
  ['The plus sign on rows that open:', 'swap it for a small arrow (recommended, it says "tap to open" more clearly), or keep the plus?'],
];
const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Settings rows mock</title>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 5 Dec 2026 · issue #1556</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Settings you can read over the picture</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Six settings pages put their rows straight on the sunny wallpaper with a faint tint, so the words nearly disappear. This puts them on the card the other settings pages already use. Same rows, same order, nothing added.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Before: Security today', 'Faint tint, no line, labels at 60% ink on the bright sky.', p1, true)}
      ${Screen('2. After: Security', 'The Team card behind the rows. Labels full strength.', p2, true)}
      ${Screen('3. After: Profile', 'Same card. The email reads as a value, not a label.', p3, true)}
      ${Screen('4. After: Notifications', 'One row, one switch, the note under it readable.', p4, true)}
      ${Screen('5. Loading', 'Grey shapes of the same rows on the same card.', p5, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 flex max-w-[1040px] flex-col gap-12">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('6. Before: Security today', 'The menu and the rows both float on the picture.', d1)}
    ${Screen('7. After: Security', 'Menu and rows on the same card. The page title stays on the picture, as on Team.', d2)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> today's classes, read from the code on main (a 4% tint, labels at 60% ink, no blur). Team, Plan and billing and Trash use a rounded card with a thin line, and the app already has a glass class for cards over the picture (60% surface, 14px blur).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not measured:</b> contrast over the photo. A checker cannot read a picture, so "nearly invisible" is by eye. Over the 60% glass card, full-ink text is far above 4.5:1 on any part of the photo.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> Apple's settings lists put every group on one continuous card with full-strength labels. Accessibility guides on text over photos say blur alone does not make text readable; a solid-enough fill behind it does.</li>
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
