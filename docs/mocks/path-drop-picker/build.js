// Builds docs/mocks/path-drop-picker/mock.html: choosing which drop Your path follows (issue 1723, point 3).
// Kit, tokens and glass come from docs/mocks/home-with-path/build.js (approved 18 Dec 2026).
//
// Setup once: in a folder OUTSIDE the pnpm workspace,
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then MOCK_DEPS=<that folder> node build.js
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
  return fs.readFileSync(p, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`).replace(/\n\s*/g, ' ').trim();
}

// ---------- primitives (same as the three-tab mock) ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium press';
const btnV = { default: 'bg-primary text-primary-foreground shadow', outline: 'surface-glass', ghost: 'text-foreground' };
const btnS = { default: 'h-11 px-5', sm: 'h-9 px-4 text-[13px]' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;
const Input = (value, placeholder) =>
  `<div class="flex h-11 w-full items-center rounded-lg border border-control bg-field px-3 text-[15px]"><span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;
const Avatar = (t, sz = 'h-10 w-10') => `<span class="grid ${sz} shrink-0 place-items-center rounded-full bg-tile text-[13px] font-semibold text-foreground">${t}</span>`;
const CardS = (inner, cls = '') => `<section class="surface-glass rounded-xl ${cls}">${inner}</section>`;
const Line = (i) => (i ? 'border-t border-hair' : '');
const Head = (t, right = '', count = '') => `<div class="flex items-center justify-between px-4 pt-4"><div class="flex items-baseline gap-2"><span class="text-[14px] font-semibold">${t}</span>${count ? `<span class="text-[13px] text-muted-foreground">${count}</span>` : ''}</div>${right}</div>`;
const More = (t = 'See all') => `<span class="inline-flex items-center gap-1 text-[13px] font-medium">${t} ${ic('arrow-right', 'size-3.5')}</span>`;
const b = (t) => `<b class="font-semibold">${t}</b>`;
const q = (t) => `<b class="font-semibold">\u201c${t}\u201d</b>`;

// ---------- phone shell (the three-tab mock's) ----------
const Tabs = (active = 'Home') => `<div class="glass-bar flex items-center justify-between px-4 pt-3">
  <div class="flex gap-5 text-[17px] font-semibold">${['Home', 'Artists', 'Team'].map((t) => `<span class="pb-2.5 ${t === active ? 'border-b-2 border-foreground text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>
  <div class="mb-2 flex items-center gap-1"><span class="grid h-8 w-8 place-items-center">${ic('search', 'size-[18px]')}</span><span class="grid h-8 w-8 place-items-center">${ic('bell', 'size-[18px]')}</span>${Avatar('TO', 'h-8 w-8')}</div>
</div>`;
// Their chat box, plus a mic: hold it to talk. Empty, the round button is Talk; with text, it sends.
const Composer = (text = '') => `<div class="absolute inset-x-4 bottom-5 z-10"><div class="surface-glass surface-glass-strong flex items-center gap-1.5 rounded-full p-1.5 pl-2">
  <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-control">${ic('plus')}</span>
  <p class="flex-1 truncate pl-1 text-[14.5px] ${text ? '' : 'text-muted-foreground'}">${text || 'Ask your assistant'}</p>
  <span aria-label="Hold to talk" class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('mic')}</span>
  <span aria-label="${text ? 'Send' : 'Talk'}" class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic(text ? 'arrow-up' : 'audio-waveform')}</span></div></div>`;
const Phone = (inner, { sheet = '', bar = Composer() } = {}) => `<div class="wp relative h-[780px] w-[375px] overflow-hidden rounded-[32px] text-foreground shadow-2xl ring-1 ring-black/10">
  <div class="flex h-full flex-col">${inner}</div>${bar}${sheet}</div>`;
const Page = (inner, opts) => Phone(`${Tabs()}<div class="flex flex-col gap-3 overflow-hidden px-4 pb-24 pt-3">${inner}</div>`, opts);

// ---------- the morning brief (the three-tab mock's card, shorter) ----------
const Brief = (day, text) => CardS(`<div class="flex flex-col gap-1 px-4 py-3.5"><div class="text-[12.5px] text-muted-foreground">${day} · Morning brief</div><p class="text-[14.5px] leading-snug">${text}</p></div>`);

// ---------- the path, inside one glass card ----------
// The road runs up toward release day: written in order, drawn reversed. Steps further up are
// smaller and fainter; swipe and they come toward you (script at the end).
const SWAY = [0, 34, 0, -34];
function Node(n, i, { bubble = 'Continue', late = false } = {}) {
  const x = SWAY[i % SWAY.length];
  const st = n.state;
  const circle = st === 'done'
    ? `<span class="node-done grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground" aria-label="${n.t}, done">${ic('check', 'size-5')}</span>`
    : st === 'now'
      ? `<span class="grid h-[84px] w-[84px] place-items-center rounded-full ${late ? 'ring-late' : 'ring-now'}"><span class="node-now grid h-[68px] w-[68px] place-items-center rounded-full ${late ? 'bg-danger' : 'bg-primary'} text-primary-foreground" aria-label="${n.t}, now">${ic(n.icon, 'size-7')}</span></span>`
      : `<span class="surface-glass grid h-12 w-12 place-items-center rounded-full text-muted-foreground" aria-label="${n.t}">${ic(st === 'finish' ? 'flag' : 'lock', 'size-[18px]')}</span>`;
  const bub = st === 'now' && bubble
    ? `<button class="surface-glass surface-glass-strong relative mb-2.5 flex h-10 items-center gap-1.5 rounded-full px-4 text-[14.5px] font-semibold">${bubble}${ic('arrow-right')}</button>`
    : '';
  const sub = st === 'now' ? (late ? 'font-semibold text-danger' : 'font-medium') : 'text-muted-foreground';
  return `<div data-snap data-x="${x}" class="pn flex flex-col items-center py-1.5" style="transform:translateX(${x}px)">
    ${bub}${circle}
    <div class="mt-1.5 max-w-[200px] text-center"><div class="text-[13.5px] font-semibold leading-snug ${st === 'later' || st === 'finish' ? 'text-muted-foreground' : ''}">${n.t}</div>${n.s ? `<div class="mt-0.5 text-[12px] tabular-nums ${sub}">${n.s}</div>` : ''}</div>
  </div><!--|-->`;
}
const Divider = (label, right = '') =>
  `<div data-snap class="my-2 flex items-center gap-3"><span class="h-px flex-1 bg-hair"></span><span class="text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">${label}</span>${right ? `<span class="text-[12px] tabular-nums text-muted-foreground">${right}</span>` : ''}<span class="h-px flex-1 bg-hair"></span></div><!--|-->`;
const Folded = (label, right) =>
  `<div data-snap class="mb-1 flex h-10 items-center gap-2.5 rounded-full border border-hair px-3 text-[13.5px]"><span class="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span><span class="font-semibold">${label}</span><span class="ml-auto text-[12px] tabular-nums text-muted-foreground">${right}</span></div><!--|-->`;
const road = (inner) => inner.split('<!--|-->').filter((x) => x.trim()).reverse().join('');
const nodes = (list, opts) => list.map((n, i) => Node(n, i, opts)).join('');


// ---------- the drops (made up) ----------
const DROPS = [
  { t: 'Sunday Light', d: 'Fri 8 Jan', tone: 'a', tasks: [['Confirm the distributor has the song', 'done'], ['Set the budget', 'now', 'Thu 7 Jan'], ['Pick 3 playlists to pitch', 'later', 'Sun 10 Jan']] },
  { t: 'Night Bus', d: 'Fri 22 Jan', tone: 'b', tasks: [['Brief the cover designer', 'now', 'Late, was due Tue 5 Jan', true], ['Book the content shoot', 'later', 'Fri 8 Jan']] },
  { t: 'Harmattan', d: 'Fri 5 Feb', tone: 'c', tasks: [['Send the song to the engineer', 'now', 'Fri 8 Jan']] },
  { t: 'Two Phones', d: 'Fri 19 Feb', tone: 'd', tasks: [['Choose the lead photo', 'now', 'Thu 7 Jan'], ['Write the short bio', 'later', 'Sat 9 Jan']] },
  { t: 'Letters I Never Sent to You (Acoustic Version)', d: 'Fri 5 Mar', tone: 'a', tasks: [] },
  { t: 'Bodija Nights', d: 'Fri 19 Mar', tone: 'b', tasks: [['Confirm the featured artist', 'now', 'Fri 8 Jan']] },
  { t: 'Soft Landing', d: 'Fri 2 Apr', tone: 'c', tasks: [] },
  { t: 'Blue Kettle', d: null, tone: 'd', tasks: null },
  { t: 'Untitled demo', d: null, tone: 'a', tasks: null },
];
const due = (x) => {
  if (!x.tasks) return '';
  const late = x.tasks.filter((k) => k[3]).length, n = x.tasks.filter((k) => k[1] !== 'done' && !k[3]).length;
  return `${late ? `<span class="font-semibold text-danger">${late} late</span>${n ? ', ' : ''}` : ''}${n ? `${n} due this week` : late ? '' : 'Nothing due this week'}`;
};
const Cover = (x, size = 'h-11 w-11', r = 'rounded-lg') => `<span class="cover-${x.tone} grid ${size} shrink-0 place-items-center ${r}" aria-hidden="true">${ic('disc-3', 'size-4')}</span>`;
const metaOf = (x) => {
  if (!x.tasks) return '0 of 4 steps';
  return x.tasks.length ? `${x.tasks.filter((k) => k[1] === 'done').length} of ${x.tasks.length} this week` : 'Nothing due this week';
};

// The picker: one full-width control under the title. It names the drop you are looking at.
const Picker = (x, open = false) => `<button type="button" data-open aria-haspopup="dialog" aria-expanded="${open}" aria-label="Drop: ${x.t}. Choose another" class="press mt-3 flex h-[52px] w-full items-center gap-3 rounded-xl border border-control bg-field pl-2 pr-3 text-left">
  ${Cover(x, 'h-9 w-9')}<span class="min-w-0 flex-1"><span class="block truncate text-[15px] font-semibold leading-5">${x.t}</span><span class="block truncate text-[13px] leading-[18px] text-muted-foreground">${x.d ? `Out ${x.d}` : 'No release day yet'}</span></span>${ic('chevron-down', 'size-5')}</button>`;
const PathCard = (x, { picker = true, h = 404 } = {}) => {
  const first = !x.tasks;
  const inner = first
    ? Divider('First visit', '0 of 4') + nodes([['Pick a release day', 'calendar-days'], ['Make the plan', 'list-checks'], ['Invite one person', 'user-plus'], ['Do your first activity', 'circle-check']].map(([t, icon], i) => ({ t, icon, state: i ? 'later' : 'now', s: i ? 'Later' : 'About 1 min' }))) + Node({ t: 'Release day', state: 'finish', s: 'No date yet' }, 0)
    : Folded('First visit', '4 of 4') + Divider('This week', 'Mon 4 to Sun 10 Jan') + x.tasks.map((k, i) => Node({ t: k[0], state: k[1], icon: 'clipboard-list', s: k[2] || '' }, i, { late: !!k[3] })).join('') + Divider('Next week') + Node({ t: '4 activities', state: 'later', s: 'From Mon 11 Jan' }, 1) + Node({ t: 'Release day', state: 'finish', s: x.d }, 2);
  return CardS(`<div class="px-5 pt-4"><div class="flex items-baseline justify-between gap-3"><h3 class="font-display text-[20px] leading-6">Your path</h3><span class="shrink-0 text-[13px] tabular-nums text-muted-foreground">${metaOf(x)}</span></div>${picker ? Picker(x) : `<p class="truncate text-[13px] leading-[18px] text-muted-foreground">${x.t}${x.d ? ` \u00b7 Out ${x.d}` : ''}</p>`}</div>
  <div class="pathwin noscroll relative overflow-y-auto" style="height:${h}px"><div class="flex min-h-full flex-col justify-end px-4 pb-4 pt-6">${road(inner)}</div></div>`);
};

// Today, for comparison: the arrow says "list", the tap says "next".
const TodayCard = (x) => CardS(`<div class="flex items-center justify-between gap-3 px-5 pt-4"><div class="min-w-0"><h3 class="font-display text-[20px] leading-6">Your path</h3><p class="truncate text-[13px] leading-[18px] text-muted-foreground">${x.t} \u00b7 ${metaOf(x)}</p></div><span class="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-control px-3 text-[13px] font-medium">8 more drops${ic('chevron-down')}</span></div><div class="h-5"></div>`);

const RowDrop = (x, i, on) => `<button type="button" role="radio" aria-checked="${on}" data-pick="${i}" class="press flex min-h-[60px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left ${on ? 'bg-tile' : ''}">${Cover(x)}<span class="min-w-0 flex-1"><span class="block truncate text-[15px] font-semibold leading-5">${x.t}</span><span class="block truncate text-[13px] leading-[18px] text-muted-foreground">${x.d ? `${x.d} \u00b7 ${due(x)}` : 'Pick a release day'}</span></span><span data-tick class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground ${on ? '' : 'invisible'}">${ic('check', 'size-3.5')}</span></button>`;
const Label = (t) => `<div class="px-2 pb-1 pt-3 text-[13px] font-medium text-muted-foreground">${t}</div>`;
const DropSheet = (list, onIdx, hidden = false) => {
  const dated = list.filter((x) => x.d), undated = list.filter((x) => !x.d);
  const row = (x) => RowDrop(x, DROPS.indexOf(x), DROPS.indexOf(x) === onIdx);
  return `<div data-sheet class="absolute inset-0 z-30 ${hidden ? 'hidden' : 'flex'} flex-col justify-end bg-black/35"><div role="dialog" aria-label="Choose a drop" class="sheet flex max-h-[84%] flex-col rounded-t-[28px] pb-3 pt-2">
    <div class="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-skel"></div>
    <div class="flex items-start justify-between gap-3 pl-5 pr-3"><div class="min-w-0"><div class="font-display text-[20px] leading-7">Choose a drop</div><div class="text-[13px] leading-5 text-muted-foreground">Your path shows one drop at a time.</div></div><button type="button" data-close aria-label="Close" class="grid h-11 w-11 shrink-0 place-items-center rounded-full">${ic('x', 'size-[18px]')}</button></div>
    <div role="radiogroup" aria-label="Your drops" class="mt-1 min-h-0 flex-1 overflow-y-auto px-3 pb-3">${undated.length && dated.length ? Label('Next release day first') : ''}${dated.map(row).join('')}${undated.length ? Label('No release day yet') + undated.map(row).join('') : ''}</div></div></div>`;
};

const brief = Brief('Wed 6 Jan', 'Sunday Light comes out on Friday. 2 activities are yours this week.');
const live = Page(brief + DROPS.map((x, i) => `<div data-path="${i}" class="${i ? 'hidden' : ''}">${PathCard(x)}</div>`).join(''), { sheet: DropSheet(DROPS, 0, true) }).replace('<div class="wp', '<div data-live class="wp');
const s1 = live;
const s2 = Page(brief + PathCard(DROPS[0]), { sheet: DropSheet(DROPS, 0) });
const s3 = Page(brief + PathCard(DROPS[1]));
const s4 = Page(brief + PathCard(DROPS[0]), { sheet: DropSheet(DROPS.slice(0, 2), 0) });
const s5 = Page(brief + PathCard(DROPS[0], { picker: false }));
const s6 = Page(brief + PathCard(DROPS[4]));
const bar = (w) => `<span class="block h-3 ${w} rounded-full bg-skel"></span>`;
const s7 = Page(brief + CardS(`<div class="px-5 pt-4"><div class="flex h-6 items-center justify-between">${bar('w-24')}${bar('w-20')}</div><div class="mt-3 flex h-[52px] items-center gap-3 rounded-xl border border-hair pl-2 pr-3"><span class="h-9 w-9 rounded-lg bg-skel"></span><span class="flex flex-col gap-2">${bar('w-28')}${bar('w-20')}</span></div></div><div class="flex flex-col-reverse items-center gap-6 px-4 pb-4 pt-6" style="height:404px"><span class="h-[68px] w-[68px] rounded-full bg-skel"></span>${[34, 0, -34].map((x) => `<span class="h-12 w-12 rounded-full bg-skel" style="transform:translateX(${x}px)"></span>`).join('')}</div>`));

const Screen = (n, title, note, inner) => `<figure class="flex w-[375px] flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${n}. ${title}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${inner}</figure>`;
const Row = (h, screens) => `<section class="mx-auto mt-14 max-w-[1640px]"><h2 class="mx-auto mb-6 max-w-[880px] text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${h}</h2><div class="flex flex-wrap justify-center gap-8">${screens.join('')}</div></section>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Choose a drop on Your path, mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Tokens copied from the three-tab mock (glass-cards look). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 255 255 255;
  --muted-foreground: 44 40 34;
  --glass-fill: rgb(255 255 255 / 0.6); --glass-rim: rgb(255 255 255 / 0.85);
  --glass-bowl: rgb(26 22 17 / 0.07); --glass-lip: rgb(255 255 255 / 0.95); --glass-drop: rgb(26 22 17 / 0.08);
  --glass-strong: rgb(255 255 255 / 0.82); --sheet: rgb(250 248 244 / 0.94);
  --tile: rgb(26 22 17 / 0.06); --field: rgb(255 255 255 / 0.7); --control: rgb(127 122 115);
  --hair: rgb(26 22 17 / 0.1); --skel: rgb(26 22 17 / 0.12); --danger: 150 26 26;
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --muted-foreground: 214 211 203;
  --glass-fill: rgb(255 255 255 / 0.08); --glass-rim: rgb(255 255 255 / 0.16);
  --glass-bowl: rgb(0 0 0 / 0.35); --glass-lip: rgb(255 255 255 / 0.12); --glass-drop: rgb(0 0 0 / 0.3);
  --glass-strong: rgb(30 30 32 / 0.82); --sheet: rgb(24 24 26 / 0.95);
  --tile: rgb(255 255 255 / 0.08); --field: rgb(255 255 255 / 0.06); --control: rgb(150 150 148);
  --hair: rgb(255 255 255 / 0.12); --skel: rgb(255 255 255 / 0.18); --danger: 255 170 160;
}
.surface-glass { background: var(--glass-fill); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid var(--glass-rim); box-shadow: inset 0 3px 8px -2px var(--glass-bowl), inset 0 -1px 0 var(--glass-lip), 0 6px 16px var(--glass-drop); }
.surface-glass-strong { background: var(--glass-strong); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
.sheet { background: var(--sheet); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.97); }
.node-done { box-shadow: inset 0 -3px 0 rgb(0 0 0 / .18); }
.node-now { box-shadow: inset 0 -4px 0 rgb(0 0 0 / .22), 0 8px 22px rgb(var(--foreground) / .22); }
.ring-now { box-shadow: 0 0 0 2px rgb(var(--foreground) / .25); background: rgb(var(--foreground) / .07); }
.ring-late { box-shadow: 0 0 0 2px rgb(var(--danger) / .45); background: rgb(var(--danger) / .1); }
.orb { background: radial-gradient(circle at 35% 28%, rgb(255 255 255 / .95), rgb(var(--foreground) / .18) 55%, rgb(var(--foreground) / .35)); border: 1px solid var(--glass-rim); box-shadow: 0 0 0 10px rgb(var(--foreground) / .07), 0 0 0 22px rgb(var(--foreground) / .04); }
.noscroll { scrollbar-width: none; overscroll-behavior: contain; -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 36px, #000 calc(100% - 24px), transparent); mask-image: linear-gradient(to bottom, transparent 0, #000 36px, #000 calc(100% - 24px), transparent); }
.noscroll::-webkit-scrollbar { display: none; }
.cover-a { background: linear-gradient(135deg,#c98a4b,#7c3f24); color:#fff } .cover-b { background: linear-gradient(135deg,#3d5a80,#1b2a41); color:#fff } .cover-c { background: linear-gradient(135deg,#a3806a,#5b4636); color:#fff } .cover-d { background: linear-gradient(135deg,#5f7f6a,#27402f); color:#fff }
button:focus-visible { outline: 2px solid rgb(var(--foreground)); outline-offset: 2px; }
.pn { transform-origin: 50% 50%; will-change: transform; }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <img src="__LOGO__" alt="Urganize" class="h-6 w-auto invert dark:invert-0">
      <div class="inline-flex h-11 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800"><button data-set="light" class="theme-btn h-9 rounded-md px-3 font-medium">Light</button><button data-set="dark" class="theme-btn h-9 rounded-md px-3 font-medium">Dark</button></div>
    </div>
    <div class="mt-6 text-[13px] font-medium text-zinc-600 dark:text-zinc-400">Mock v1 · 24 Dec 2026 · issue #1723, point 3</div>
    <h1 class="font-display mt-2 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Choose a drop on Your path</h1>
    <p class="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">“8 more drops” looks like a list, but each tap jumps to the next drop. Now it is a list. Songs, dates and activities are made up.</p>
    <div class="mt-6 grid gap-3 sm:grid-cols-3">${[['Where it lives', 'Under “Your path” on Home, on a phone. It names the drop you are looking at.'], ['What a tap does', 'Opens your drops, nearest release day first. Tap one and its path shows.'], ['What it saves', 'Nothing new in the database. It reads the drops and activities Home already has.']].map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}</div>
    <div class="mx-auto mt-8 w-full max-w-[375px]"><div class="mb-2 text-[13px] font-medium text-zinc-600 dark:text-zinc-400">Today, on live</div><div class="wp rounded-2xl p-3 text-foreground">${TodayCard(DROPS[0])}</div></div>
  </header>
  ${Row('The new way', [
    Screen(1, 'Try it: tap Sunday Light', 'This one works. Tap the drop, then pick another.', s1),
    Screen(2, 'The list', 'Release day, what is due and what is late, so you can see where to go. It scrolls.', s2),
    Screen(3, 'After picking Night Bus', 'The list closes and the path changes. Nothing else to press.', s3),
  ])}
  ${Row('The other cases', [
    Screen(4, 'Two drops', 'Same control, short list.', s4),
    Screen(5, 'One drop', 'Nothing to choose, so no control. The count moves to the right.', s5),
    Screen(6, 'A long name, nothing due', 'The name is cut with dots and the release day stays.', s6),
    Screen(7, 'Loading', 'The same shape as the real card.', s7),
  ])}
  <section class="mx-auto mt-16 max-w-[880px] text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">
    <h2 class="text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${[['Build this picker?', 'Yes (recommended): tap the drop, see the list, pick one.'], ['Remember the drop you picked on that phone?', 'Yes (recommended): until it comes out. Today a reload goes back to the nearest release day.']].map(([x, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[13px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${x}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-8 text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <p class="mt-3"><b class="text-zinc-900 dark:text-zinc-100">Read in the code:</b> a tap goes to the next drop and wraps round, and the choice is lost on reload. Your path is only on the phone Home, so there is no computer screen here.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> people with many drops look for one by name or release day. Not measured. Drops with no cover art would show the app’s usual stand-in.</p>
  </section>

<script>
function settle(w){
  var f=w.querySelector('.node-now')||w.querySelector('.node-done');
  if(!f)return;
  var wt=w.getBoundingClientRect().top, bottom=f.getBoundingClientRect().bottom-wt;
  w.scrollTop=Math.max(0,bottom+w.scrollTop-(w.clientHeight-96));
}
document.querySelectorAll('.pathwin').forEach(settle);
// Depth: higher in the card = further away (smaller, nearer the middle, fainter).
function depth(w){
  var H=w.clientHeight-40, st=w.scrollTop;
  [].forEach.call(w.querySelectorAll('[data-snap]'),function(e){
    var y=e.offsetTop-st+e.offsetHeight/2, d=Math.max(0,Math.min(1,y/H));
    var s=0.68+0.36*d, x=(+e.dataset.x||0)*(0.25+0.75*d), ty=(1-d)*(1-d)*40;
    e.style.transform='translate('+x+'px,'+ty+'px) scale('+s+')';
    e.style.opacity=(0.55+0.45*Math.min(1,d*1.3)).toFixed(3);
  });
}
document.querySelectorAll('.pathwin').forEach(function(w){ depth(w); w.addEventListener('scroll',function(){requestAnimationFrame(function(){depth(w)})},{passive:true}); });
(function(){
  var L=document.querySelector('[data-live]'),sh=L.querySelector('[data-sheet]'),last;
  function show(on){sh.classList.toggle('hidden',!on);sh.classList.toggle('flex',on);if(on)sh.querySelector('[aria-checked="true"]').focus({preventScroll:true});}
  function shut(){show(false);if(last)last.focus({preventScroll:true});}
  L.addEventListener('click',function(e){
    var o=e.target.closest('[data-open]'),p=e.target.closest('[data-pick]');
    if(o){last=o;show(true);return;}
    if(e.target===sh||e.target.closest('[data-close]')){shut();return;}
    if(!p)return;
    sh.querySelectorAll('[data-pick]').forEach(function(r){var on=r===p;r.setAttribute('aria-checked',on);r.classList.toggle('bg-tile',on);r.querySelector('[data-tick]').classList.toggle('invisible',!on);});
    L.querySelectorAll('[data-path]').forEach(function(c){var on=c.dataset.path===p.dataset.pick;c.classList.toggle('hidden',!on);if(on){var w=c.querySelector('.pathwin');settle(w);depth(w);last=c.querySelector('[data-open]');}});
    shut();
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!sh.classList.contains('hidden'))shut();});
})();
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):(t==='dark'?'#a1a1aa':'#52525b');});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var q=(location.hash.match(/theme=(\\w+)/)||[])[1];
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(q||saved||'light');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;

const src = path.join(WORK, 'src.html');
fs.writeFileSync(src, html);
fs.writeFileSync(path.join(WORK, 'tailwind.config.js'), `module.exports = {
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
};`);
fs.writeFileSync(path.join(WORK, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`node ${JSON.stringify(path.join(DEPS, 'node_modules/tailwindcss/lib/cli.js'))} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: WORK, stdio: 'pipe' });
const css = fs.readFileSync(path.join(WORK, 'out.css'), 'utf8');
const IMG = process.env.MOCK_IMG || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(IMG, f)).toString('base64')}`;
const A = { day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace('__LOGO__', uri('urganize-logo.png', 'image/png')).replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`));
for (const f of ['src.html', 'in.css', 'out.css', 'tailwind.config.js']) fs.rmSync(path.join(WORK, f), { force: true });
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
