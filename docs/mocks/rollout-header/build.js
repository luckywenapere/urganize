// Builds docs/mocks/rollout-header/mock.html: the rollout page header, one main
// button per state (fix 8 of the December screen audit, issue 1552).
// Started from the /mock kit (docs/mocks/release-review/build.js).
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

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[13px] font-semibold transition-colors';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input/70 bg-card/60 shadow-sm',
  ghost: 'text-foreground hover:bg-accent',
};
const btnS = { default: 'h-9 px-4', sm: 'h-8 px-3', icon: 'h-9 w-9' };
const Button = (label, { v = 'default', s = 'default', icon, cls = '', aria = '' } = {}) =>
  `<button ${aria ? `aria-label="${aria}"` : ''} class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}</button>`;
const More = () => Button('', { v: 'outline', s: 'icon', icon: 'ellipsis', aria: 'More for this rollout' });
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// Status: plain DM Sans, a neutral pill with one small dot. Never DM Mono, never upper case.
const Status = (label, live = false) =>
  `<span class="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-card/70 px-2 text-[13px] font-medium text-foreground"><span class="h-1.5 w-1.5 rounded-full ${live ? 'bg-primary' : 'bg-muted-foreground/60'}"></span>${label}</span>`;

// The rollout's places: three words, no exclamation mark. Everything else is in the menu.
const Tabs = (active = 'Plan') =>
  `<nav class="flex items-center gap-1">${['Plan', 'Distribute', 'Pitch'].map((t) =>
    `<span class="inline-flex h-8 items-center rounded-full px-3 text-[13px] font-medium ${t === active ? 'bg-card/80 text-foreground shadow-sm' : 'text-muted-foreground'}">${t}</span>`).join('')}</nav>`;

const ViewSwitch = () => `<div class="inline-flex h-8 items-center rounded-full bg-card/50 p-0.5 text-[13px]"><span class="rounded-full bg-card px-3 py-1 font-medium shadow-sm">List</span><span class="px-3 py-1 text-muted-foreground">Timeline</span></div>`;

// ---------- the plan (planning state) ----------
const Row = (name, meta, who) => `<div class="flex items-center gap-3 px-4 py-3">
  <span class="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-input"></span>
  <div class="min-w-0 flex-1"><div class="truncate text-[15px]">${name}</div><div class="truncate text-[13px] text-muted-foreground">${meta}</div></div>
  ${who ? `<span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold">${who}</span>` : ''}
</div>`;
const PhaseOpen = (name, count, rows, doneCount) => `<section class="glass-card overflow-hidden rounded-xl">
  <div class="flex items-center justify-between px-4 pb-1 pt-4"><h3 class="text-[15px] font-semibold">${name}</h3><span class="text-[13px] tabular-nums text-muted-foreground">${count}</span></div>
  <div class="divide-y divide-border">${rows}</div>
  ${doneCount ? `<button class="press w-full border-t border-border px-4 py-3 text-left text-[13px] font-medium text-muted-foreground">${doneCount} done, tap to show</button>` : ''}
</section>`;
// A finished phase is one line. Tap it to open the list.
const PhaseFolded = (name, line) => `<button class="press glass-card flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left">
  <span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-muted text-foreground">${ic('check', 'size-3')}</span>
  <span class="flex-1 text-[15px] font-medium">${name}</span>
  <span class="text-[13px] tabular-nums text-muted-foreground">${line}</span>${ic('chevron-right', 'size-4 text-muted-foreground')}
</button>`;

const planRows = [
  Row('Send the master to the distributor', 'Due Mon 15 Dec', 'BD'),
  Row('Book the cover art shoot', 'Due Wed 17 Dec', 'CE'),
  Row('Pitch to Spotify editorial', 'Due Fri 19 Dec', ''),
].join('');
const planRows2 = [
  Row('Post the teaser on Instagram', 'Due Sat 3 Jan', 'BD'),
  Row('Send the smart link to the team', 'Due Mon 5 Jan', ''),
].join('');

// ---------- the released state ----------
const OutCard = (compact) => `<section class="glass-card flex ${compact ? 'flex-col items-stretch gap-4' : 'items-center gap-6'} rounded-xl p-${compact ? '4' : '6'}">
  <div class="min-w-0 flex-1">
    <h3 class="text-[20px] font-bold leading-tight tracking-[-0.02em]">Honest is out</h3>
    <p class="mt-1 text-[15px] text-muted-foreground">Out since 6 Nov. Share one link and fans pick their app.</p>
    <p class="mt-2 truncate text-[13px] font-medium tabular-nums">altlink.to/honest</p>
  </div>
  ${Button('Copy link', { icon: 'copy', cls: compact ? 'w-full h-11' : '' })}
</section>`;
const Reviewed = () => `<div class="glass-card flex items-center justify-between gap-3 rounded-xl px-4 py-3">
  <div class="min-w-0"><div class="text-[15px] font-medium">Reviewed</div><div class="truncate text-[13px] text-muted-foreground">Next time: sign splits before the cover art</div></div>
  ${Button('Edit', { v: 'ghost', s: 'sm' })}
</div>`;
const Folded = () => `<div class="flex flex-col gap-2">
  ${PhaseFolded('Pre-release', '17 of 17')}
  ${PhaseFolded('Release', '3 of 3')}
  ${PhaseFolded('Post-release', '3 of 3')}
</div>`;

// ---------- phone ----------
function Phone(content, { bottom = true } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-4 overflow-hidden px-4 pb-24 pt-2">${content}</div>
    ${bottom ? `<div class="glass-bar absolute inset-x-0 bottom-0 flex h-[72px] items-start justify-around border-t border-border px-6 pt-3 text-[11px] font-medium text-muted-foreground">
      <span class="flex flex-col items-center gap-1 text-foreground">${ic('house', 'size-5')}Home</span>
      <span class="-mt-1 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground shadow">${ic('plus', 'size-5')}</span>
      <span class="flex flex-col items-center gap-1">${ic('message-circle', 'size-5')}Chappi</span>
    </div>` : ''}
  </div>`;
}
// One header line on the phone: back, the name, the menu. The count and status sit under the name.
const PhoneHead = (title, sub, status, live) => `<div class="flex items-start gap-3">
  <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card/60">${ic('arrow-left', 'size-4')}</span>
  <div class="min-w-0 flex-1">
    <h1 class="truncate text-[20px] font-bold leading-tight tracking-[-0.02em]">${title}</h1>
    <div class="mt-1 flex items-center gap-2 text-[13px] text-muted-foreground">${Status(status, live)}<span class="truncate">${sub}</span></div>
  </div>
  ${More()}
</div>`;

const p1 = Phone(`${PhoneHead('Ohema', '12 of 40 done', 'Out 6 Jan', false)}
  ${Tabs('Plan')}
  ${PhaseOpen('This week', '3 left', planRows, 4)}
  ${PhaseOpen('Next week', '2 left', planRows2, 0)}`);
const p2 = Phone(`${PhoneHead('Honest', 'All done', 'Out', true)}
  ${OutCard(true)}
  ${Reviewed()}
  ${Folded()}`, { bottom: true });
// The menu, opened: every control that left the header, in one list.
const MenuItem = (icon, label, note = '') => `<div class="flex items-center gap-3 px-4 py-3"><span class="text-muted-foreground">${ic(icon, 'size-4')}</span><span class="flex-1 text-[15px]">${label}</span>${note ? `<span class="text-[13px] text-muted-foreground">${note}</span>` : ''}</div>`;
const p3 = Phone(`${PhoneHead('Honest', 'All done', 'Out', true)}
  <div class="pointer-events-none absolute inset-0 bg-black/25"></div>
  <div class="absolute inset-x-2 bottom-2 rounded-[28px] bg-card p-2 shadow-2xl">
    <div class="mx-auto mb-2 mt-1 h-1 w-10 rounded-full bg-muted-foreground/30"></div>
    <div class="divide-y divide-border">
      ${MenuItem('messages-square', 'Team chat')}
      ${MenuItem('file-text', 'Brief')}
      ${MenuItem('plus', 'New activity')}
      ${MenuItem('send', 'Distribute', 'In stores')}
      ${MenuItem('radio', 'Pitch', '4 pitched')}
      ${MenuItem('users', 'Hire a creative')}
      ${MenuItem('chart-gantt', 'Timeline')}
      ${MenuItem('archive', 'Archive')}
    </div>
  </div>`, { bottom: false });
const Sk = (h, cls = '') => `<div class="sk rounded-xl ${cls}" style="height:${h}px"></div>`;
const p4 = Phone(`<div class="flex items-start gap-3"><div class="sk h-9 w-9 rounded-full"></div><div class="flex-1"><div class="sk h-5 w-32 rounded-md"></div><div class="sk mt-2 h-4 w-48 rounded-md"></div></div><div class="sk h-9 w-9 rounded-full"></div></div>
  ${Sk(156)}${Sk(56)}<div class="flex flex-col gap-2">${Sk(48)}${Sk(48)}${Sk(48)}</div>`);

// ---------- desktop ----------
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[13px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app</span></div>
    <div class="glass-bar flex items-center gap-6 border-b border-border px-6 py-3">${Logo()}<span class="text-[13px] font-medium">Home</span><span class="text-[13px] text-muted-foreground">Ask Chappi</span><span class="ml-auto text-[13px] text-muted-foreground">${ic('settings', 'size-4')}</span></div>
    <div class="mx-auto flex max-w-[1000px] flex-col gap-6 px-8 py-6">${inner}</div>
  </div>`;
}
// Line one: where you are, then at most three things on the right. Line two: three tabs, the view, the menu.
const DeskHead = ({ title, status, live, right, tab = 'Plan', tools = true }) => `<div class="flex flex-col gap-4">
  <div class="flex items-center gap-4">
    <nav class="flex min-w-0 items-center gap-2 text-[15px] text-muted-foreground"><span>Home</span>${ic('chevron-right', 'size-4')}<h1 class="truncate font-semibold text-foreground">${title}</h1></nav>
    <span class="text-[13px] text-muted-foreground">Babyboy Dorian</span>
    ${Status(status, live)}
    <div class="ml-auto flex items-center gap-2">${right}</div>
  </div>
  <div class="flex items-center gap-4">${Tabs(tab)}<div class="ml-auto flex items-center gap-2">${tools ? ViewSwitch() : ''}${More()}</div></div>
</div>`;

const d1 = Desktop(`${DeskHead({ title: 'Ohema', status: 'Out 6 Jan', live: false, right: `<span class="text-[13px] tabular-nums text-muted-foreground">12 of 40 done</span>${Button('Team chat', { v: 'outline', icon: 'messages-square' })}${Button('New activity', { icon: 'plus' })}` })}
  <div class="grid grid-cols-2 gap-4">${PhaseOpen('This week', '3 left', planRows, 4)}${PhaseOpen('Next week', '2 left', planRows2, 0)}</div>`);

const d2 = Desktop(`${DeskHead({ title: 'Honest', status: 'Out', live: true, right: `<span class="text-[13px] text-muted-foreground">All done</span>${Button('Team chat', { v: 'outline', icon: 'messages-square' })}` })}
  ${OutCard(false)}
  <div class="grid grid-cols-[1fr_1fr] items-start gap-4">${Reviewed()}${Folded()}</div>`);

// Pitch, grouped: the curator's name once, their playlists under it.
const PitchRow = (playlist, state, tone) => `<div class="flex items-center gap-3 px-4 py-3"><span class="flex-1 truncate text-[15px]">${playlist}</span><span class="inline-flex h-6 items-center rounded-full px-2 text-[13px] font-medium ${tone}">${state}</span></div>`;
const added = 'bg-card text-foreground font-semibold', waiting = 'bg-card text-foreground', passed = 'text-muted-foreground';
const Curator = (initials, name, line, rows) => `<section class="glass-card overflow-hidden rounded-xl">
  <div class="flex items-center gap-3 px-4 pb-2 pt-4"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-[13px] font-semibold">${initials}</span><div class="min-w-0"><h3 class="text-[15px] font-semibold">${name}</h3><p class="text-[13px] text-muted-foreground">${line}</p></div></div>
  <div class="divide-y divide-border">${rows}</div>
</section>`;
const d3 = Desktop(`${DeskHead({ title: 'Honest', status: 'Out', live: true, tab: 'Pitch', tools: false, right: `${Button('Team chat', { v: 'outline', icon: 'messages-square' })}${Button('Send to curators', { icon: 'send' })}` })}
  <p class="text-[15px] text-muted-foreground">4 playlists pitched with 2 curators. 1 added Honest.</p>
  <div class="grid grid-cols-2 items-start gap-4">
    ${Curator('SS', 'Soundwave Spotlight', '3 playlists', PitchRow('Afro Chill Weekly', 'Added', added) + PitchRow('Naija Heat', 'Reply by 12 Dec', waiting) + PitchRow('Late Night Lagos', 'Passed', passed))}
    ${Curator('BR', 'BLVK RADIODAILY', '1 playlist', PitchRow('Fresh Finds Naija', 'Listened', waiting))}
  </div>`);

const d4 = Desktop(`${DeskHead({ title: 'Honest', status: 'Out', live: true, tab: 'Distribute', tools: false, right: `${Button('Team chat', { v: 'outline', icon: 'messages-square' })}` })}
  <section class="glass-card max-w-[560px] rounded-xl p-6">
    <h3 class="text-[20px] font-bold leading-tight tracking-[-0.02em]">Honest is in stores</h3>
    <p class="mt-1 text-[15px] text-muted-foreground">Sent on 30 Oct. Live on Spotify, Apple Music, Audiomack and Boomplay since 6 Nov.</p>
    <div class="mt-4">${Button('See the release', { v: 'outline', icon: 'external-link' })}</div>
  </section>`);

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[56px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['One main button per state', 'Planning: New activity. Out: Copy link. Nothing else on the page is filled green.'],
  ['About 12 controls down to 6', 'Name, status, Team chat, the main button, three tabs, List or Timeline, and the menu. Brief, Hire a creative, filters, the legend and Archive move into the menu.'],
  ['A finished rollout opens folded', 'Three lines, one per phase, instead of 23 struck-through activities. Tap a phase to see its list.'],
  ['Plain words, one font', '"Pitch", not "Pitch this!". "Out" and "All done" in DM Sans, not DM Mono capitals. Hide done is gone: done work folds under each phase.'],
  ['Pitch grouped by curator', 'The curator\'s name shows once, with their playlists under it, instead of on every row.'],
  ['No plan offer once it is out', 'Distribute on a released rollout says where the song is live. The "Distribution comes with Solo Plus" card is hidden.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build the header, the folded phases, Pitch and Distribute together, with the loading screen to match.'],
  ['The Brief button:', 'move it into the menu (recommended, it is used while planning, not every day), or keep it on line one beside Team chat?'],
  ['Hire a creative:', 'in the menu (recommended, it is new and has few jobs yet), or a fourth tab?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rollout page header mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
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
.sk { background: rgb(var(--card) / 0.55); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.97); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; font-variant-numeric: tabular-nums; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-[13px] font-semibold text-zinc-500">Mock v1 · 5 Dec 2026 · issue #1552</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h2 class="mt-4 text-[36px] font-bold leading-tight tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">The rollout page: one main button, and a finished rollout that reads as finished</h2>
    <p class="mt-4 max-w-[65ch] text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">Today the top of a rollout carries about 12 controls on two lines, and on a released song the green New activity is the loudest thing. Here the main button follows the state: add work while planning, share the link once it is out. Honest is real; Ohema and the pitch rows are made up.</p>
    <div class="mt-8 grid gap-4 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1660px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Planning', 'Back, name, menu. New activity stays on the green + at the bottom, as today. Done work folds under each week.', p1, true)}
      ${Screen('2. Out', 'The link first, the review line, then three folded phases. No list of 17 struck-through rows.', p2, true)}
      ${Screen('3. The menu', 'Everything that left the header, in one list. Distribute and Pitch say where they stand.', p3, true)}
      ${Screen('4. Loading', 'Grey shapes of screen 2, shown at once, never a blank wallpaper.', p4, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px] flex flex-col gap-16">
    <h2 class="-mb-8 text-[20px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('5. Planning', 'Line one: where you are, the count, Team chat, New activity. Line two: three tabs, List or Timeline, the menu.', d1)}
    ${Screen('6. Out', 'Copy link is the only green button. New activity moves into the menu.', d2)}
    ${Screen('7. Pitch, grouped by curator', 'The curator once, their playlists under it. Statuses in plain words.', d3)}
    ${Screen('8. Distribute, once it is out', 'Where the song is live. No plan offer.', d4)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[20px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[13px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-12 text-[20px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-4 flex flex-col gap-2 text-[15px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> the live Honest page today (5 Dec): Team chat, Brief, New activity, four tabs, List, Timeline, Filters, Hide done, Legend and More, 23 of 23 done, 1 cancelled. The header code is WorkspaceDesktopFocused and the menu is lib/rollout-menu.ts.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that copying the link is what people do most on a released rollout. Urganize does not count header clicks today. The pitch rows and the stores list on screen 8 are made up.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> design systems agree on one filled button per screen and the rest in a "more" menu, about three visible (Visa, Elastic, Workday). Spotify puts Share first on a live release.</li>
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
