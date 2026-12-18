// Builds docs/mocks/glass-cards/mock.html (white glass cards across the app, issue 1562).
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

// Phone top bar: Home | Ask Chappi, ink underline (was green).
const TopBar = (active = 'Home') => `<div class="glass-bar flex items-center justify-between px-4 pt-3">
  <div class="flex gap-6 text-[17px] font-semibold">
    ${['Home', 'Ask Chappi'].map(t => `<span class="pb-2.5 ${t === active ? 'border-b-2 border-foreground text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}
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

// ---------- 1. Home ----------
const home = Phone(`${TopBar()}
<div class="flex flex-col gap-6 px-4 pt-4">
  <div><div class="text-[13px] text-muted-foreground">Saturday morning</div>
  <h1 class="font-display mt-1 text-[28px] leading-tight">Good morning, Oyin.<br>What is on your mind?</h1></div>
  <div class="surface-glass flex flex-col gap-4 rounded-2xl p-4">
    <p class="text-[15px] text-muted-foreground">What is slipping? Who is waiting on you? What comes next? Just ask.</p>
    <div class="flex items-center gap-2">
      <span class="grid h-9 w-9 place-items-center rounded-full border border-control">${ic('plus')}</span>
      <span class="inline-flex h-9 items-center gap-2 rounded-full bg-tile px-3 text-[13px] font-medium">Honest ${ic('chevron-down', 'size-3.5')}</span>
      <span class="ml-auto grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up')}</span>
    </div>
  </div>
  <div class="grid grid-cols-2 gap-4">
    ${[['calendar-plus', 'Plan a rollout'], ['user-plus', 'Add an artist']].map(([i, t]) => `<div class="surface-glass flex flex-col gap-4 rounded-xl p-4">${Tile(i)}<span class="text-[14px] font-semibold">${t}</span></div>`).join('')}
  </div>
  <section class="surface-glass rounded-xl">
    <div class="flex items-center justify-between px-4 pt-4 text-[14px] font-semibold"><span>Artists</span><span class="text-muted-foreground">2</span></div>
    ${[['BD', 'Babyboy Dorian', 'Honest · Fri 6 Nov'], ['T3', 'T3n', 'Nothing planned']].map(([a, n, s], i) => `<div class="flex items-center gap-3 px-4 py-4 ${i ? 'border-t border-hair' : ''}">${Avatar(a)}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n}</div><div class="text-[13px] text-muted-foreground">${s}</div></div>${Chevron()}</div>`).join('')}
  </section>
</div>`);

// ---------- 2. Project page ----------
const project = Phone(`${TopBar()}
<div class="flex flex-col gap-6 px-4 pt-4">
  <div class="flex items-center gap-3">
    <span class="surface-glass grid h-9 w-9 place-items-center rounded-full">${ic('arrow-left')}</span>
    <div><div class="text-[13px] text-muted-foreground">Babyboy Dorian</div><div class="font-display text-[22px] leading-tight">Honest</div></div>
  </div>
  <section class="surface-glass flex flex-col gap-1 rounded-xl p-4">
    <div class="text-[13px] text-muted-foreground">Out Fri 6 Nov</div>
    <div class="text-[15px]">12 of 20 activities done. Next: send to the distributor by Tue.</div>
    <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-tile"><div class="h-full w-[60%] rounded-full bg-primary"></div></div>
  </section>
  <section class="surface-glass rounded-xl">
    <div class="px-4 pt-4 text-[14px] font-semibold">Songs</div>
    ${[['HO', 'Honest', '3:12 · MP3'], ['HO', 'Honest (sped up)', '2:41 · MP3']].map(([c, n, s], i) => `<div class="flex items-center gap-3 px-4 py-4 ${i ? 'border-t border-hair' : ''}">${Cover(c)}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n}</div><div class="text-[13px] text-muted-foreground">${s}</div></div>${Chevron()}</div>`).join('')}
  </section>
  <section class="surface-glass rounded-xl">
    <div class="px-4 pt-4 text-[14px] font-semibold">This week</div>
    ${[['Send to the distributor', 'Tue', false], ['Brief the cover art', 'Done', true]].map(([t, d, done], i) => `<div class="flex items-center gap-3 px-4 py-4 ${i ? 'border-t border-hair' : ''}"><span class="grid h-5 w-5 place-items-center rounded-full ${done ? 'bg-primary text-primary-foreground' : 'border border-control'}">${done ? ic('check', 'size-3') : ''}</span><span class="flex-1 text-[15px] ${done ? 'text-muted-foreground line-through' : ''}">${t}</span><span class="text-[13px] text-muted-foreground tabular-nums">${d}</span></div>`).join('')}
  </section>
</div>`);

// ---------- 3. Settings ----------
const Row = (i, t) => `<div class="flex items-center gap-4 px-4 py-4">${ic(i, 'size-5')}<span class="flex-1 text-[15px]">${t}</span>${Chevron()}</div>`;
const settings = Phone(`${TopBar('')}
<div class="flex flex-col gap-6 px-4 pt-4">
  <h1 class="font-display text-[24px]">Settings</h1>
  <div class="flex items-center gap-3">${Avatar('OY').replace('h-10 w-10', 'h-12 w-12')}<div><div class="text-[15px] font-semibold">Oyin</div><div class="text-[13px] text-muted-foreground">oyin@example.com</div></div></div>
  <section class="surface-glass divide-y divide-hair rounded-xl">${Row('circle-user', 'Profile')}${Row('users', 'Team')}${Row('palette', 'Artists and brand')}</section>
  <section class="surface-glass divide-y divide-hair rounded-xl">${Row('bell', 'Notifications')}${Row('message-circle', 'Chappi')}${Row('sliders-horizontal', 'Appearance')}${Row('shield-check', 'Security and account')}${Row('trash-2', 'Trash')}</section>
</div>`);

// ---------- 4. Sheet ----------
const sheet = Phone(`${TopBar()}
<div class="flex flex-col gap-6 px-4 pt-4 opacity-60">
  <h1 class="font-display text-[28px] leading-tight">Good morning, Oyin.</h1>
  <div class="surface-glass h-[120px] rounded-2xl"></div>
  <div class="grid grid-cols-2 gap-4"><div class="surface-glass h-[96px] rounded-xl"></div><div class="surface-glass h-[96px] rounded-xl"></div></div>
</div>`, { sheet: `<div class="absolute inset-0 bg-black/25"></div>
<div class="surface-glass surface-glass-strong absolute inset-x-0 bottom-0 flex flex-col gap-6 rounded-t-[24px] px-4 pb-8 pt-2">
  <span class="mx-auto h-1 w-10 rounded-full bg-skel"></span>
  <div><div class="font-display text-[20px]">New activity</div><div class="mt-1 text-[14px] text-muted-foreground">It goes on the Honest rollout.</div></div>
  ${Input('Post the lyric video', '')}
  ${Input('', 'Due date (Optional)')}
  ${Button('Save', { cls: 'w-full' })}
</div>` });

// ---------- 5. Loading ----------
const loading = Phone(`${TopBar()}
<div class="flex flex-col gap-6 px-4 pt-4">
  <div class="flex flex-col gap-3">${Bar('40%')}${Bar('80%', 24)}${Bar('60%', 24)}</div>
  <div class="surface-glass flex flex-col gap-4 rounded-2xl p-4">${Bar('90%')}${Bar('70%')}<div class="flex gap-2">${Bar('36px', 36)}${Bar('96px', 36)}</div></div>
  <div class="grid grid-cols-2 gap-4">${[0, 1].map(() => `<div class="surface-glass flex flex-col gap-4 rounded-xl p-4">${Bar('36px', 36)}${Bar('70%')}</div>`).join('')}</div>
  <section class="surface-glass flex flex-col gap-4 rounded-xl p-4">${Bar('30%')}${[0, 1].map(() => `<div class="flex items-center gap-3">${Bar('40px', 40)}<div class="flex flex-1 flex-col gap-2">${Bar('60%')}${Bar('40%', 8)}</div></div>`).join('')}</section>
</div>`);

// ---------- Computer: Home (same layout as the live screen, sections on glass) ----------
const SecHead = (t, right = '', count = '') => `<div class="flex items-center justify-between px-5 pt-5"><div class="flex items-baseline gap-2"><span class="text-[17px] font-semibold">${t}</span>${count ? `<span class="text-[13px] text-muted-foreground">${count}</span>` : ''}</div>${right}</div>`;
const ActRow = (t, who, d, i) => `<div class="flex items-center gap-3 px-5 py-3 ${i ? 'border-t border-hair' : ''}"><span class="h-5 w-5 shrink-0 rounded-full border border-control"></span><div class="min-w-0 flex-1"><div class="truncate text-[14px]">${t}</div><div class="text-[12.5px] text-muted-foreground">${who}</div></div><span class="text-[13px] text-muted-foreground tabular-nums">${d}</span></div>`;
const Person = (a, n, r) => `<div class="flex items-center gap-3">${Avatar(a)}<div><div class="text-[14px] font-medium">${n}</div><div class="text-[12.5px] text-muted-foreground">${r}</div></div></div>`;
const desk = `<div class="wp w-full overflow-hidden rounded-2xl text-foreground shadow-2xl ring-1 ring-black/10">
  <div class="glass-bar grid grid-cols-3 items-center px-8 py-3">
    <div class="flex items-center gap-2">${Logo()}</div>
    <div class="flex justify-center gap-1 text-[13px]"><span class="surface-glass rounded-full px-4 py-1.5 font-medium">Home</span><span class="px-4 py-1.5 text-muted-foreground">Ask Chappi</span></div>
    <div class="flex items-center justify-end gap-3"><span class="surface-glass grid h-9 w-9 place-items-center rounded-full">${ic('search')}</span>${Avatar('OY').replace('h-10 w-10', 'h-8 w-8')}</div>
  </div>
  <div class="mx-auto flex max-w-[1120px] flex-col gap-6 px-10 pb-12 pt-8">
    <div class="grid grid-cols-[1fr_280px] gap-6">
      <div class="flex flex-col gap-4">
        <div><div class="text-[13px] text-muted-foreground">Saturday morning</div><h1 class="font-display mt-1 text-[36px] leading-[1.15]">Good morning, Oyin.<br>What is on your mind?</h1></div>
        <div class="surface-glass flex flex-col gap-4 rounded-2xl p-5"><p class="text-[15px] text-muted-foreground">What is slipping? Who is waiting on you? What comes next? Just ask.</p><div class="flex items-center gap-2"><span class="grid h-9 w-9 place-items-center rounded-full border border-control">${ic('plus')}</span><span class="inline-flex h-9 items-center gap-2 rounded-full bg-tile px-3 text-[13px] font-medium">Honest ${ic('chevron-down', 'size-3.5')}</span><span class="ml-auto grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up')}</span></div></div>
        <div>${Button('Plan the next record for T3n', { v: 'outline', s: 'sm' })}</div>
      </div>
      <aside class="surface-glass flex h-fit flex-col gap-2 self-end rounded-xl p-5"><div class="text-[13px] text-muted-foreground">Next drop</div><div class="text-[17px] font-semibold">Honest</div><div class="text-[14px] text-muted-foreground">Out Fri 6 Nov. 8 activities left.</div><div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-tile"><div class="h-full w-[60%] rounded-full bg-primary"></div></div></aside>
    </div>
    <div class="grid grid-cols-2 gap-6">
      <section class="surface-glass rounded-xl pb-2">${SecHead('My activities')}<div class="pt-2">${ActRow('Send to the distributor', 'Honest', 'Tue', 0)}${ActRow('Approve the cover art', 'Honest', 'Thu', 1)}</div></section>
      <section class="surface-glass rounded-xl pb-2">${SecHead('Delegated')}<div class="pt-2">${ActRow('Post the release-day video', 'Tolu', '6 Nov', 0)}${ActRow('Pitch to three playlists', 'Babyboy Dorian', '8 Nov', 1)}</div></section>
    </div>
    <section class="surface-glass rounded-xl">${SecHead('Team', `<span class="text-[13px] font-medium">Open team →</span>`, '2 people')}<div class="flex items-center gap-10 px-5 pb-5 pt-4">${Person('OY', 'Oyin', 'Owner')}${Person('BD', 'Babyboy Dorian', 'Artist')}<div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-full border border-control">${ic('plus')}</span><span class="text-[14px] font-medium">Invite someone</span></div></div></section>
    <section class="surface-glass rounded-xl">${SecHead('Artists', Button('Add artist', { v: 'outline', s: 'sm', icon: 'plus' }), '2')}
      <div class="mt-3 grid grid-cols-[1.3fr_1.3fr_1fr_1fr_24px] gap-4 border-b border-hair px-5 pb-2 text-[12.5px] text-muted-foreground"><span>Artist</span><span>Next rollout</span><span>Drops</span><span>Activities</span><span></span></div>
      ${[['BD', 'Babyboy Dorian', 'Out now', 'Honest', 'Single', 'Fri 6 Nov', '60%'], ['T3', 'T3n', 'Quiet', 'Nothing planned', 'Start the next record', '', '']].map(([a, n, s, r, rs, d, p], i) => `<div class="grid grid-cols-[1.3fr_1.3fr_1fr_1fr_24px] items-center gap-4 px-5 py-4 ${i ? 'border-t border-hair' : ''}"><div class="flex items-center gap-3">${Avatar(a)}<div><div class="text-[14px] font-medium">${n}</div><div class="text-[12.5px] text-muted-foreground">${s}</div></div></div><div class="flex items-center gap-3">${p ? Cover('HO').replace('h-11 w-11', 'h-10 w-10') : ''}<div><div class="text-[14px] ${p ? '' : 'text-muted-foreground'}">${r}</div><div class="text-[12.5px] ${p ? 'text-muted-foreground' : 'font-medium underline underline-offset-2'}">${rs}</div></div></div><span class="text-[13px] text-muted-foreground">${d}</span>${p ? `<div class="h-2 w-full overflow-hidden rounded-full bg-tile"><div class="h-full rounded-full bg-primary" style="width:${p}"></div></div>` : '<span></span>'}${Chevron()}</div>`).join('')}
    </section>
  </div>
</div>`;

// ---------- Tokens ----------
const tokens = [
  ['--glass-fill', 'bg-glass', 'rgb(255 255 255 / 0.6)', 'rgb(255 255 255 / 0.08)', 'Every card, sheet, menu and dialog.'],
  ['--glass-rim', 'border-glass-rim', 'rgb(255 255 255 / 0.85)', 'rgb(255 255 255 / 0.16)', 'The 1px bright edge.'],
  ['--glass-bowl', 'shadow-glass', 'rgb(26 22 17 / 0.07)', 'rgb(0 0 0 / 0.35)', 'Soft shadow inside the top edge.'],
  ['--glass-lip', 'shadow-glass', 'rgb(255 255 255 / 0.95)', 'rgb(255 255 255 / 0.12)', 'Bright line inside the bottom edge.'],
  ['--glass-drop', 'shadow-glass', 'rgb(26 22 17 / 0.08)', 'rgb(0 0 0 / 0.3)', 'Shadow under the card.'],
  ['--glass-blur', 'backdrop-blur-glass', '14px', '14px', 'Blurs the wallpaper behind.'],
  ['--color-brand (primary)', 'bg-primary', 'rgb(26 22 17) ink', 'rgb(242 242 240)', 'Main button, ticks, progress. No green.'],
  ['--tile', 'bg-tile', 'rgb(26 22 17 / 0.06)', 'rgb(255 255 255 / 0.08)', 'Icon tiles, chips, empty covers.'],
  ['--field', 'bg-field', 'rgb(255 255 255 / 0.7)', 'rgb(255 255 255 / 0.06)', 'Inputs. Border stays stroke-control.'],
];

const changes = [
  ['One card everywhere', 'Every card, sheet, menu and dialog is white glass at 60% with the bowl edge. The same look Oyin approved on the direct-to-fan mock.'],
  ['No green', 'The main button, ticks and progress are ink in light and near white in dark. Icon tiles and chips are soft grey.'],
  ['Set once, used everywhere', 'Named tokens and one class, surface-glass. shadcn Card, Sheet, Dialog and Popover use it by default, so new screens get it for free.'],
  ['Nothing else moves', 'Same layouts, same words, same spacing. Only the fill, edges and accent change. Text still passes AA.'],
];
const asks = [
  ['Yes or no on this look for the whole app.', 'If yes, I change the tokens at the source, the shadcn parts and every loading skeleton in one PR.'],
  ['Status colours:', 'recommended, keep red for errors and amber for warnings, since they carry meaning. Done ticks go ink, like the mock.'],
  ['Public pages (press kit, buy page, capture page):', 'recommended, leave them for now. They have their own look and no wallpaper behind them.'],
];
const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Glass cards mock</title>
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
  --hair: rgb(26 22 17 / 0.08); --skel: rgb(26 22 17 / 0.08);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --muted-foreground: 214 211 203;
  --glass-fill: rgb(255 255 255 / 0.08); --glass-rim: rgb(255 255 255 / 0.16);
  --glass-bowl: rgb(0 0 0 / 0.35); --glass-lip: rgb(255 255 255 / 0.12); --glass-drop: rgb(0 0 0 / 0.3);
  --glass-strong: rgb(30 30 32 / 0.82);
  --tile: rgb(255 255 255 / 0.08); --field: rgb(255 255 255 / 0.06); --control: rgb(150 150 148);
  --hair: rgb(255 255 255 / 0.1); --skel: rgb(255 255 255 / 0.12);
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
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 5 Dec 2026 · issue #1562</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">White glass cards, across the whole app</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">The card from the direct-to-fan mock, on four real screens and a loading state. Layouts and words are today's; only the cards and the accent change. Names and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[2040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Home', 'Chat box, two tiles, artists in one card. Chip and tiles are grey now.', home)}
      ${Screen('2. A project page', 'Progress in a sentence, songs, this week. Ticks and bar in ink.', project)}
      ${Screen('3. Settings', 'Rows sit on glass, labels at full strength (also fixes #1556).', settings)}
      ${Screen('4. A sheet', 'Sheets use a stronger glass so the page behind does not show through the words.', sheet)}
      ${Screen('5. Loading', 'The skeleton uses the same glass cards with grey shapes.', loading)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1280px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">6. Home on a computer</h2>
    <p class="mb-6 text-[14px] text-zinc-600 dark:text-zinc-400">Same layout as the live screen. Each section now sits on its own glass card instead of floating on the picture, so it reads on the bright sky. The green chip, progress bar and link are ink.</p>
    ${desk}
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The design tokens</h2>
    <p class="mt-2 max-w-[70ch] text-[14.5px] text-zinc-600 dark:text-zinc-400">Each value lives once in globals.css, with a Tailwind name in the preset. New elements use <b>surface-glass</b> (fill, edge, bowl, blur in one class), so they match without anyone copying numbers.</p>
    <div class="mt-4 overflow-x-auto ${box} p-0">
      <table class="w-full text-left text-[13.5px] text-zinc-700 dark:text-zinc-300">
        <thead class="text-zinc-500"><tr>${['Token', 'Tailwind', 'Light', 'Dark', 'Used for'].map(h => `<th class="px-4 py-3 font-medium">${h}</th>`).join('')}</tr></thead>
        <tbody>${tokens.map(r => `<tr class="border-t border-zinc-200 dark:border-zinc-800">${r.map((c, i) => `<td class="px-4 py-3 ${i < 2 ? 'font-medium text-zinc-900 dark:text-zinc-100' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="wp mt-6 flex flex-wrap items-center gap-6 rounded-2xl p-8 text-foreground">
      <div class="surface-glass flex w-[240px] flex-col gap-2 rounded-xl p-5"><div class="text-[15px] font-semibold">Card</div><div class="text-[13px] text-muted-foreground">surface-glass rounded-xl</div></div>
      ${Button('Main button')}
      ${Button('Second button', { v: 'outline' })}
      <div class="w-[220px]">${Input('', 'Input')}</div>
      ${Tile('music')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> today 704 places use the solid surface fill and 11 use the see-through card, so cards do not match. The green comes from one token (the brand colour), so changing it there removes green everywhere at once.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> on the live app the tab underline, the artist chip, the "Try one" tiles, the tick button and some avatars are green.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> grey text on 60% white over the brightest part of the day picture stays above 4.5:1. I check it with the contrast test before the PR.</li>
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
    colors: {
      background: 'rgb(var(--background) / <alpha-value>)', foreground: 'rgb(var(--foreground) / <alpha-value>)',
      primary: 'rgb(var(--primary) / <alpha-value>)', 'primary-foreground': 'rgb(var(--primary-foreground) / <alpha-value>)',
      'muted-foreground': 'rgb(var(--muted-foreground) / <alpha-value>)',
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
