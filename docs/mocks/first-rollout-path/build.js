// Builds docs/mocks/first-rollout-path/mock.html: a new team's first steps as a path.
// Primitives, tokens, wallpaper and glass from docs/mocks/founder-crm/build.js.
// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0, then: node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const OUT = path.join(__dirname, 'mock.html');
const PUB = path.join(__dirname, '../../../apps/web/public/images');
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
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(PUB, 'urganize-logo.png')).toString('base64');
const Logo = (cls = 'h-[18px]') => `<img src="${LOGO}" alt="Urganize" class="app-wordmark w-auto ${cls}">`;

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-9 px-4 py-2', lg: 'h-11 rounded-md px-6 text-[15px]', icon: 'h-10 w-10' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;
const IconBtn = (name, label) => `<button aria-label="${label}" class="${btnBase} ${btnV.ghost} h-10 w-10 text-muted-foreground">${ic(name, 'size-[18px]')}</button>`;
const Badge = (label, cls = 'border-transparent bg-primary/15 text-primary') =>
  `<span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${cls}">${label}</span>`;
const Card = (inner, cls = '') => `<div class="rounded-xl border border-ctrl/40 glass text-card-foreground ${cls}">${inner}</div>`;
const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;
const Progress = (pct, cls = '') =>
  `<div class="relative h-1.5 w-full overflow-hidden rounded-full bg-primary/15 ${cls}"><div class="h-full rounded-full bg-primary" style="width:${pct}%"></div></div>`;

// ---------- the path's steps: only what the app can already tell is done ----------
// [key, title, icon, part, "done when" (the rule in the code today)]
const STEPS = [
  ['account', 'Make your account', 'user-round', 0, 'The account exists.'],
  ['who', 'Say who the team is for', 'users', 0, '<code>onboarding_persona</code> is set (trial sheet or the Who are you? card).'],
  ['project', 'Add what you are working on', 'music', 0, 'The team has a project (<code>next_records</code> row), from "What are you working on?".'],
  ['idea', 'Idea', 'lightbulb', 1, 'All 3 Idea tasks of the song checklist are done (<code>lib/song-checklist.ts</code>).'],
  ['recording', 'Recording', 'mic', 1, 'All 4 Recording tasks are done.'],
  ['finishing', 'Finishing', 'sliders-horizontal', 1, 'All 4 Finishing tasks are done (mix, master, both approved).'],
  ['paperwork', 'Paperwork', 'signature', 1, 'All 4 Paperwork tasks are done (splits, credits, producer deal, samples).'],
  ['day', 'Pick a release day', 'calendar-days', 2, 'The rollout has a release date.'],
  ['plan', 'Make the plan', 'list-checks', 2, 'The rollout has a plan (planner tasks saved).'],
  ['first', 'Finish your first activity', 'circle-check', 2, 'One plan activity is done (the bar on Home uses the same rule).'],
  ['team', 'Invite your team', 'user-plus', 2, 'The team has a second person. Never shown if they already had one (founder, 17 Oct).'],
  ['prep', 'Ready for the distributor', 'package-check', 3, 'The three distribution prep tasks tick themselves: genre and language, songwriters, cover art.'],
  ['out', 'Release day', 'flag', 3, 'The release day has passed (<code>lib/recap-eligibility.ts</code>, the same rule as the scoreboard).'],
];
const PARTS = [
  ['Part 1', 'Your team', 'Sign-up'],
  ['Part 2', 'The song', 'The song checklist'],
  ['Part 3', 'The rollout', 'Release day and the plan'],
  ['Part 4', 'Release day', 'Out in the world'],
];
// What each step holds, for the "Continue" sheet and the computer's Now card.
const INSIDE = {
  finishing: { sub: 'Sunday Light · 0 of 4 done', tasks: [['Send notes to the mix engineer', false], ['Mix approved', false], ['Master the song', false], ['Master approved', false]], go: 'Open Sunday Light' },
  first: { sub: 'From your plan · 0 of 1 done', tasks: [['Write the one-line story of the song', false, 'Due Fri 9 Jan']], go: 'Open the plan' },
  day: { sub: 'Opens after the song, but you can do it now', tasks: [], go: 'Pick a release day' },
};

const OFFSETS = [0, -62, -84, -62, 0, 62, 84, 62]; // the zigzag, in px from the centre

function Node(step, state) {
  const [, title, icon] = step;
  if (state === 'done') return `<span class="node node-done grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground" aria-label="${title}, done">${ic('check', 'size-6')}</span>`;
  if (state === 'now') return `<span class="node-ring grid h-[84px] w-[84px] place-items-center rounded-full"><span class="node node-now grid h-[70px] w-[70px] place-items-center rounded-full bg-primary text-primary-foreground" aria-label="${title}, now">${ic(icon, 'size-8')}</span></span>`;
  return `<span class="node node-locked grid h-14 w-14 place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground" aria-label="${title}, later">${ic('lock', 'size-5')}</span>`;
}

// One row of the path. The current one carries the "Continue" bubble over it.
function Row(step, state, i, { width = 343 } = {}) {
  const off = OFFSETS[i % OFFSETS.length];
  const size = state === 'now' ? 84 : 56;
  const cx = width / 2 + off;
  const labelRight = off <= 0;
  const labelW = 124;
  const lx = labelRight ? cx + size / 2 + 12 : cx - size / 2 - 12 - labelW;
  const tone = state === 'locked' ? 'text-muted-foreground' : 'text-foreground';
  const sub = state === 'done' ? 'Done' : state === 'now' ? (step[0] === 'finishing' ? '0 of 4' : step[0] === 'first' ? '0 of 1' : 'Now') : 'Later';
  const h = state === 'now' ? 152 : 76;
  const top = state === 'now' ? 60 : 6;
  const bubble = state === 'now'
    ? `<button class="absolute z-10 flex h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-[15px] font-semibold text-background shadow-lg" style="left:${cx}px;top:0;transform:translateX(-50%)">Continue${ic('arrow-right', 'size-4')}<span class="absolute -bottom-[6px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-foreground"></span></button>`
    : '';
  return `<div class="relative" style="height:${h}px"${state === 'now' ? ' data-focus' : ''}>${bubble}
    <div class="absolute" style="left:${cx - size / 2}px;top:${top}px">${Node(step, state)}</div>
    <div class="absolute flex flex-col justify-center ${labelRight ? 'items-start text-left' : 'items-end text-right'}" style="left:${lx}px;top:${top}px;width:${labelW}px;height:${size}px">
      <div class="text-[14px] font-semibold leading-tight ${tone} ${state === 'now' ? 'text-[15px]' : ''}">${step[1]}</div>
      ${state === 'done' ? '' : `<div class="mt-0.5 font-mono text-[12px] ${state === 'now' ? 'font-medium text-primary' : 'text-muted-foreground'}">${sub}</div>`}
    </div>
  </div>`;
}

function PartBanner(p, state, done, total) {
  const [tag, name, sub] = PARTS[p];
  const look = state === 'now' ? 'border-primary/50 bg-primary/[.10]' : 'border-ctrl/40 glass';
  const right = state === 'done'
    ? `<span class="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-4')}</span>`
    : `<span class="font-mono text-[12px] ${state === 'now' ? 'text-primary' : 'text-muted-foreground'}">${done} of ${total}</span>`;
  return `<div data-snap class="my-2 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 ${look}">
    <div><div class="text-[11.5px] font-semibold uppercase tracking-wider ${state === 'now' ? 'text-primary' : 'text-muted-foreground'}">${tag}</div><div class="text-[16px] font-semibold leading-tight ${state === 'locked' ? 'text-muted-foreground' : ''}">${name}</div></div>${right}</div>`;
}

// A finished part folds to one line with a tick.
const FoldedPart = (p, total) =>
  `<div data-snap class="mb-2 flex h-11 items-center gap-2.5 rounded-full border border-ctrl/40 glass px-3 text-[14px]"><span class="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span><span class="font-semibold">${PARTS[p][1]}</span><span class="ml-auto font-mono text-[12px] text-muted-foreground">${total} of ${total}</span></div>`;

// The whole path for a state: done = how many steps are done (in order), skip = keys left out.
function PathList(doneCount, { from = 0, to = STEPS.length, width = 343, skip = [] } = {}) {
  const steps = STEPS.filter((s) => !skip.includes(s[0]));
  let html = '';
  let lastPart = -1;
  // The part being worked on: the current step's, or the last part when all are done.
  const livePart = doneCount < steps.length ? steps[doneCount][3] : steps[steps.length - 1][3];
  steps.forEach((s, i) => {
    if (i < from || i >= to) return;
    const st = i < doneCount ? 'done' : i === doneCount ? 'now' : 'locked';
    const folded = s[3] < livePart;
    if (s[3] !== lastPart) {
      const inPart = steps.filter((x) => x[3] === s[3]);
      const first = steps.indexOf(inPart[0]);
      const pd = inPart.filter((_, k) => first + k < doneCount).length;
      const ps = pd === inPart.length ? 'done' : first <= doneCount ? 'now' : 'locked';
      html += folded ? FoldedPart(s[3], inPart.length) : PartBanner(s[3], ps, pd, inPart.length);
      lastPart = s[3];
    }
    if (!folded) html += Row(s, st, i, { width });
  });
  return html;
}

// The slim stat row: an icon and a number each.
const Stats = (items, cls = '') =>
  `<div class="flex items-stretch divide-x divide-ctrl/25 rounded-full border border-ctrl/40 glass ${cls}">${items.map(([icon, num, label, tone]) =>
    `<div class="flex flex-auto items-center justify-center gap-1 whitespace-nowrap px-1.5 py-2.5 text-[12.5px]"><span class="${tone || 'text-primary'}">${ic(icon, 'size-4')}</span><b class="font-mono font-medium tabular-nums">${num}</b><span class="text-muted-foreground">${label}</span></div>`).join('')}</div>`;

// ---------- the phone ----------
function Phone(content, { overlay = '' } = {}) {
  return `<div class="wall relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="band z-20 shrink-0">
      <div class="flex h-11 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
      <div class="flex h-12 items-center justify-between px-4">${Logo()}<div class="flex items-center">${IconBtn('bell', 'Notifications')}<span class="ml-1 grid h-8 w-8 place-items-center rounded-full bg-amber-500/20 text-[12px] font-semibold text-amber-800 dark:text-amber-200">TO</span></div></div>
    </div>
    <div class="relative flex-1 overflow-hidden px-4 pb-24">${content}</div>
    <div class="glass70 absolute bottom-3 left-3 right-3 z-10 flex h-14 items-stretch gap-0.5 rounded-full border border-ctrl/40 px-1.5 py-1 shadow-lg">${[['house', 'Home'], ['message-circle', 'Ask Chappi']].map(([i, l]) => `<span class="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium ${l === 'Home' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}">${ic(i, 'size-[18px]')}${l}</span>`).join('')}</div>
    ${overlay}
  </div>`;
}

const Head = (title, sub) => `<div class="pt-2"><h2 class="font-display text-[24px] leading-tight">${title}</h2><div class="mt-0.5 text-[13px] text-muted-foreground">${sub}</div></div>`;

function Sheet(title, sub, body, foot) {
  return `<div class="absolute inset-0 z-30 flex flex-col justify-end bg-black/40">
    <div class="sheet rounded-t-[28px] border-t border-ctrl/40 px-4 pb-8 pt-2">
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30"></div>
      <div class="flex items-start justify-between gap-3"><div><div class="text-[18px] font-semibold leading-tight">${title}</div><div class="mt-0.5 font-mono text-[12px] text-muted-foreground">${sub}</div></div>${IconBtn('x', 'Close')}</div>
      <div class="mt-3">${body}</div>
      <div class="mt-4 flex flex-col gap-2">${foot}</div>
    </div></div>`;
}

const TaskLine = ([t, done, due]) =>
  `<div class="flex min-h-[48px] items-center gap-3 border-b border-border/60 py-2 last:border-0">${Checkbox(done)}<span class="flex-1 text-[15px] ${done ? 'text-muted-foreground line-through' : ''}">${t}</span>${due ? `<span class="font-mono text-[12px] text-muted-foreground">${due}</span>` : ''}</div>`;

const Screen = (n, title, why, phone) =>
  `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${phone}</figure>`;
const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1340px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;

// A window onto the path: slide it so the current step sits in view, done steps above it.
const Window = (inner) => `<div class="pb-24">${inner}</div>`;

// ---- state 1: first day (song at mixing, so Idea and Recording start ticked) ----
const S1 = { done: 5, stats: [['calendar-days', 'No', 'date yet', 'text-muted-foreground'], ['list-todo', '8', 'to do'], ['footprints', '5/13', 'steps']] };
// ---- state 2: halfway (song done, day picked, plan made) ----
const S2 = { done: 9, stats: [['calendar-days', '49', 'days left'], ['list-todo', '41', 'to do'], ['footprints', '9/13', 'steps']] };
// ---- state 3: all done ----
const S3 = { done: 13, stats: [['flag', 'Out', '3 days ago'], ['list-todo', '6', 'to do'], ['footprints', '13/13', 'steps']] };

const top = (s, title, sub) => `${Head(title, sub)}${Stats(s.stats, 'mt-3')}`;

const p1 = Phone(`${top(S1, 'Your first rollout', 'Sunday Light · Tolu Brine')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S1.done))}</div>`);

const p1Sheet = Phone(`${top(S1, 'Your first rollout', 'Sunday Light · Tolu Brine')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S1.done))}</div>`,
  { overlay: Sheet('Finishing', INSIDE.finishing.sub, INSIDE.finishing.tasks.map(TaskLine).join(''),
    Button(INSIDE.finishing.go, { s: 'lg', cls: 'w-full rounded-full', iconRight: 'arrow-right' })) });

const p1Locked = Phone(`${top(S1, 'Your first rollout', 'Sunday Light · Tolu Brine')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S1.done))}</div>`,
  { overlay: Sheet('Pick a release day', 'Part 3 · later on the path',
    `<p class="text-[15px] leading-relaxed text-muted-foreground">Most teams pick the day once the song is finished. If you already know it, pick it now and this step ticks.</p>`,
    Button('Pick it now', { v: 'outline', s: 'lg', cls: 'w-full rounded-full glass' })) });

const p2 = Phone(`${top(S2, 'Your first rollout', 'Sunday Light · Fri 27 Feb')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S2.done))}</div>`);

const p2Sheet = Phone(`${top(S2, 'Your first rollout', 'Sunday Light · Fri 27 Feb')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S2.done))}</div>`,
  { overlay: Sheet('Finish your first activity', INSIDE.first.sub,
    INSIDE.first.tasks.map(TaskLine).join('') + `<p class="mt-2 text-[13px] text-muted-foreground">The first activity on your plan. Tick it here or open the plan.</p>`,
    Button('Mark it done', { s: 'lg', cls: 'w-full rounded-full', icon: 'check' }) + Button(INSIDE.first.go, { v: 'ghost', s: 'lg', cls: 'w-full rounded-full' })) });

const doneCard = (cls = '') => Card(`<span data-focus-end></span><div class="flex flex-col items-center p-5 text-center">
    <span class="grid h-16 w-16 place-items-center rounded-full bg-primary text-primary-foreground">${ic('flag', 'size-8')}</span>
    <div class="mt-3 text-[20px] font-semibold leading-tight">Sunday Light is out</div>
    <p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">You did all 13 steps. Six activities after release day are still on the plan.</p>
    ${Button('Add your next song', { s: 'lg', cls: 'mt-4 w-full rounded-full', icon: 'plus' })}
    <button class="${btnBase} ${btnV.ghost} mt-1 h-11 w-full rounded-full text-muted-foreground">Hide the path</button>
  </div>`, cls);

const p3 = Phone(`${top(S3, 'Your first rollout', 'Sunday Light · out Fri 27 Feb')}
  <div data-under="80" class="relative mt-3 h-[556px] pathwin overflow-hidden fade-top">${Window(PathList(S3.done) + `<div class="pt-2">${doneCard()}</div>`)}</div>`);

const f1 = [
  Screen('1.1', 'First day: Home opens on the path', 'Tolu said the song is at mixing, so Idea and Recording start ticked (the app does this today). The one big step is Finishing, with Continue over it. Steps after it are locked.', p1),
  Screen('1.2', 'Continue opens what is inside the step', 'The four Finishing tasks from the song checklist. Tick them here, or open the project. When the last one ticks, the path moves on by itself.', p1Sheet),
  Screen('1.3', 'A locked step still opens', 'Locked means "later", not "not allowed". The app lets a team pick the day any time, so the path does too. A step done early ticks at once.', p1Locked),
];
const f2 = [
  Screen('2.1', 'Halfway: the plan is made', 'Finished parts fold to one ticked line above (scroll up to see them). The release day is picked, so the stat row counts down. Continue sits on the first activity.', p2),
  Screen('2.2', 'Continue on an activity', 'The first activity due on the plan, with Mark it done. Nothing new is stored: the step ticks when one activity is done, the same rule Home uses today.', p2Sheet),
  Screen('2.3', 'All done: the song is out', 'Every step ticked. The path ends on one card: add the next song, or hide the path. The rest of Home is under it, as today.', p3),
];

// ---------- the computer ----------
function Desktop(content) {
  const nav = [['house', 'Home'], ['message-circle', 'Ask Chappi'], ['disc-3', 'Rollouts'], ['notebook-pen', 'Notes'], ['search', 'Directory']];
  return `<div class="w-full overflow-x-auto"><div class="mx-auto w-[1320px] overflow-hidden rounded-xl border border-zinc-300 text-foreground shadow-2xl dark:border-zinc-800">
    <div class="flex h-10 items-center gap-3 border-b border-black/10 bg-zinc-200 px-4 dark:border-white/10 dark:bg-zinc-900"><span class="flex gap-1.5"><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span></span><div class="mx-auto flex h-6 w-[420px] items-center justify-center gap-1.5 rounded-md bg-white/70 text-[12px] text-zinc-500 dark:bg-zinc-800">${ic('lock', 'size-3')}studio.urganize.app</div></div>
    <div class="wall relative flex h-[860px] gap-8 overflow-hidden px-6 pt-6">
      <aside class="w-52 shrink-0"><div class="mb-6 px-3 pt-1">${Logo('h-[20px]')}</div><div class="flex flex-col gap-0.5">${nav.map(([i, l]) => `<span class="flex h-10 items-center gap-2.5 rounded-lg px-3 text-[14px] ${l === 'Home' ? 'glass font-medium text-foreground' : 'text-muted-foreground'}">${ic(i, 'size-4')}${l}</span>`).join('')}</div></aside>
      <div class="min-w-0 flex-1">${content}</div></div></div></div>`;
}
const DScreen = (n, title, why, frame) =>
  `<figure class="flex w-full flex-col gap-3"><figcaption class="mx-auto w-full max-w-[1320px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${frame}</figure>`;

function PartsCard(doneCount) {
  const rows = PARTS.map(([, name], p) => {
    const inPart = STEPS.filter((s) => s[3] === p);
    const first = STEPS.indexOf(inPart[0]);
    const d = inPart.filter((_, k) => first + k < doneCount).length;
    const pct = Math.round((d / inPart.length) * 100);
    return `<div class="py-2"><div class="flex items-center justify-between text-[14px]"><span class="${d === 0 && first > doneCount ? 'text-muted-foreground' : 'font-medium'}">${name}</span><span class="font-mono text-[12px] text-muted-foreground">${d} of ${inPart.length}</span></div>${Progress(pct, 'mt-1.5')}</div>`;
  }).join('');
  return Card(`<div class="p-4"><div class="text-[13px] font-semibold text-muted-foreground">The whole path</div><div class="mt-1">${rows}</div></div>`);
}

function NowCard(key, title, part) {
  const inside = INSIDE[key];
  return Card(`<div class="p-5">
    <div class="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-primary">${ic('footprints', 'size-3.5')}Now · ${part}</div>
    <div class="mt-1.5 text-[22px] font-semibold leading-tight">${title}</div>
    <div class="mt-0.5 font-mono text-[12px] text-muted-foreground">${inside.sub}</div>
    <div class="mt-3">${inside.tasks.map(TaskLine).join('')}</div>
    ${Button(inside.go, { v: 'outline', s: 'lg', cls: 'mt-4 w-full rounded-full glass', iconRight: 'arrow-right' })}
  </div>`, 'border-primary/40');
}

const deskTop = (s, sub) => `<div class="flex max-w-[892px] items-end justify-between gap-6"><div><h2 class="font-display text-[30px] leading-tight">Your first rollout</h2><div class="mt-0.5 text-[14px] text-muted-foreground">${sub}</div></div>${Stats(s.stats, 'w-[440px]')}</div>`;

const d1 = Desktop(`${deskTop(S1, 'Sunday Light · Tolu Brine')}
  <div class="mt-5 flex gap-8">
    <div class="relative h-[740px] w-[420px] shrink-0 pathwin overflow-hidden fade-top">${Window(PathList(S1.done, { width: 420 }))}</div>
    <div class="flex min-w-0 max-w-[440px] flex-1 flex-col gap-4">${NowCard('finishing', 'Finishing', 'The song')}</div>
  </div>`);

const d2 = Desktop(`${deskTop(S2, 'Sunday Light · Fri 27 Feb')}
  <div class="mt-5 flex gap-8">
    <div class="relative h-[740px] w-[420px] shrink-0 pathwin overflow-hidden fade-top">${Window(PathList(S2.done, { width: 420 }))}</div>
    <div class="flex min-w-0 max-w-[440px] flex-1 flex-col gap-4">${NowCard('first', 'Finish your first activity', 'The rollout')}</div>
  </div>`);

const d3 = Desktop(`${deskTop(S3, 'Sunday Light · out Fri 27 Feb')}
  <div class="mt-5 flex gap-8">
    <div class="relative h-[740px] w-[420px] shrink-0 pathwin overflow-hidden fade-top">${Window(PathList(S3.done, { width: 420 }))}</div>
    <div class="flex min-w-0 max-w-[440px] flex-1 flex-col gap-4">${doneCard('border-primary/40')}</div>
  </div>`);

const fD = [
  DScreen('3.1', 'Computer, first day', 'The path on the left; on the right the step you are on, with its tasks to tick. Continue is the one green button; the card only adds a way into the project.', d1),
  DScreen('3.2', 'Computer, halfway', 'The same page once the plan is made.', d2),
  DScreen('3.3', 'Computer, all done', 'The end card takes the place of the Now card.', d3),
];

// ---------- the page around the screens ----------
const decisions = [
  ['Where it lives', 'At the top of Home, phone and computer, for a team on its first rollout. It takes the place of the small getting-started bar on Home and the "Your first steps" card on the rollout, so there is one place that says what to do next, not two.'],
  ['Where the ticks come from', 'Nothing new is saved. Every step ticks from something the app already holds: the account, the answer on the trial sheet, the project, the song checklist, the release date, the plan, a done activity, a second person, the three distributor tasks, and the date passing.'],
  ['One step at a time', 'Continue always sits on the first step not done. A step done early (a release day picked while the song is still at mixing) ticks at once and the path skips it.'],
  ['When it goes away', 'When the song is out, the path ends on "Add your next song" or "Hide the path". Hide works any time from the step sheet. A team that joined someone else never sees it.'],
];
const uiChanges = [
  ['One big next step', 'Today the bar on Home shows four small rows of equal weight. The path makes one step big, with one button.'],
  ['The whole journey in view', 'A new team can see the 13 steps from sign-up to release day in four parts, and how far they are.'],
  ['A number that matters', 'The stat row counts down to release day and counts tasks left, so a team sees the clock without opening the plan.'],
];
const asks = [
  ['Should the path replace the getting-started bar on Home and the "Your first steps" card on the rollout?', 'Yes is my pick: one place for the next step instead of two.'],
  ['Keep the song as four steps (Idea, Recording, Finishing, Paperwork)?', 'Yes is my pick: it is the checklist teams already tick, and it gives the path early wins. No would fold it into one step, "Finish the song".'],
  ['Show the path to people invited onto someone else\'s team?', 'No is my pick: they did not start the rollout, and the owner already has the path.'],
];
const openQs = [
  ['Days in a row', 'A streak in the stat row. The app does not keep a record of which days a team used it, so this would be new to store.'],
  ['Send your first pitch', 'Pitching is tracked, but it is not part of the first steps today. It could sit after Release day.'],
  ['Share your rollout', 'The first-rollout share offer is tracked. Adding it would be a new step.'],
  ['The next song', 'Does a second song get its own shorter path, or none?'],
];

const stepTable = `<div class="mt-3 overflow-hidden rounded-xl border border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900"><table class="w-full text-left text-[13.5px]"><thead class="bg-zinc-100 text-zinc-500 dark:bg-zinc-800/60"><tr><th class="px-3 py-2 font-semibold">#</th><th class="px-3 py-2 font-semibold">Step</th><th class="px-3 py-2 font-semibold">Ticks when</th></tr></thead><tbody>${STEPS.map((s, i) => `<tr class="border-t border-zinc-200 align-top dark:border-zinc-800"><td class="px-3 py-2 font-mono text-zinc-500">${i + 1}</td><td class="whitespace-nowrap px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100">${PARTS[s[3]][1]}: ${s[1]}</td><td class="px-3 py-2 text-zinc-600 dark:text-zinc-400">${s[4]}</td></tr>`).join('')}</tbody></table></div>`;

const list = (items, icon = 'check', tone = 'text-emerald-600') => `<ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">${items.map(([b, t]) => `<li class="flex gap-2"><span class="mt-1 ${tone}">${ic(icon, 'size-4')}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${t}</span></li>`).join('')}</ul>`;

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>First rollout path mocks</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 228 223 212; --accent-foreground: 26 22 17;
  --border: 221 214 201; --input: 127 122 115; --ring: 20 100 58;
  --ctrl: 127 122 115;
}
[data-theme="dark"] {
  --background: 13 18 14; --foreground: 245 240 230;
  --card: 24 29 25; --card-foreground: 245 240 230;
  --primary: 127 217 154; --primary-foreground: 13 18 14;
  --muted: 28 33 29; --muted-foreground: 214 211 203;
  --accent: 36 42 37; --accent-foreground: 245 240 230;
  --border: 48 55 49; --input: 110 111 105; --ring: 127 217 154;
  --ctrl: 110 111 105;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display, h1, h2 { font-weight: 700 !important; letter-spacing: -0.02em; }
.font-mono { font-family: 'DM Mono', ui-monospace, monospace; }
code { font-family: 'DM Mono', ui-monospace, monospace; font-size: .92em; }
[data-theme="light"] .app-wordmark { filter: invert(1); }
/* The wallpaper, as in the app: day picture in light, night sky in dark, with the app's scrims. */
.wall { background: linear-gradient(rgba(245,240,230,.25), rgba(245,240,230,.58) 45%, rgba(245,240,230,.7)), url('day.webp') center/cover; }
[data-theme="dark"] .wall { background: linear-gradient(rgba(2,4,10,.36), rgba(2,4,10,.52)), url('night-sky.webp') center/cover; }
.band { background: rgb(var(--background) / .42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .band { background: rgba(6,9,10,.34); }
.glass { background: rgb(var(--card) / .6); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); box-shadow: 0 6px 16px rgba(26,22,17,.06); }
[data-theme="dark"] .glass { background: rgba(13,18,14,.5); }
.glass70 { background: rgb(var(--card) / .7); -webkit-backdrop-filter: blur(40px); backdrop-filter: blur(40px); }
.sheet { background: rgb(var(--card) / .92); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); }
/* The path's nodes: a soft lower edge so they read as buttons you press. */
.node-done { box-shadow: inset 0 -4px 0 rgb(0 0 0 / .18); }
.node-now { box-shadow: inset 0 -5px 0 rgb(0 0 0 / .2), 0 8px 24px rgb(var(--primary) / .35); }
.node-ring { box-shadow: 0 0 0 3px rgb(var(--primary) / .35); background: rgb(var(--primary) / .12); }
.node-locked { opacity: .85; }
.fade-top { -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 28px), transparent 100%); mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 28px), transparent 100%); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issue #1614</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">A new team's first steps, as a path</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">From the account to release day in 13 steps and four parts. One step is big, with Continue over it. Done steps are ticked behind it; later ones are locked. Every step is one the app can already tell is done. Names, dates and numbers are made up.</p>

    <div class="mt-8 flex flex-wrap items-center gap-2 text-sm">
      ${PARTS.map(([tag, name, sub], i, a) => `<div class="rounded-lg border px-3 py-2 ${i === a.length - 1 ? 'border-emerald-600/40 bg-emerald-600/10' : 'border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900'}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${name}</div><div class="text-[12.5px] text-zinc-500">${STEPS.filter((s) => s[3] === i).length} steps · ${sub}</div></div>${i < a.length - 1 ? `<span class="text-zinc-400">${ic('arrow-right', 'size-4')}</span>` : ''}`).join('')}
    </div>

    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>

    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What is better than today</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 3', 'Phone: the first day', 'Tolu signed up this morning and added a single that is at mixing.', f1)}
  ${Flow('Part 2 of 3', 'Phone: halfway and all done', 'Five weeks later, then the week after release day.', f2)}
  <section class="mx-auto mt-20 max-w-[1340px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Part 3 of 3</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">Home on a computer, with room for the step beside the path.</p></div><div class="flex flex-col gap-14">${fD.join('')}</div></section>

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The 13 steps, and what ticks each one</h2>
    <p class="mt-1 text-[14.5px] text-zinc-600 dark:text-zinc-400">All from the app as it is today. Nothing here is a new thing to track.</p>
    ${stepTable}
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Open questions: steps the app cannot track yet, or does not ask for today</h2>
    ${list(openQs, 'circle-help', 'text-zinc-400')}
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Read in the code (18 Dec):</b> every step and its tick rule in the table above, the song checklist's 15 tasks in four groups, the onboarding pre-ticking Idea and Recording for a song at mixing, and the 8 weeks to the first release day.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured before (27 Nov, issue #1412):</b> of 16 new accounts from 3 to 26 Nov, none picked a release day and only 2 had a plan.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed, not measured:</b> that one big next step gets more teams to a release day than today's bar. I have not checked how many teams reach each step today; that can be read before building.</li>
    </ul>
  </section>

<script>
document.querySelectorAll('.pathwin').forEach(function(w){
  var f=w.querySelector('[data-focus]'), e=w.querySelector('[data-focus-end]');
  if(e){w.scrollTop=w.scrollHeight;return;}
  // Scroll as little as possible: the current step sits just above the tab bar's reach.
  if(f){var seen=w.clientHeight-(w.dataset.under?+w.dataset.under:0);var need=Math.max(0,f.offsetTop+f.offsetHeight+70-seen);
    // then snap to the top of a part line, so nothing is cut in half at the top
    var snaps=[].map.call(w.querySelectorAll('[data-snap]'),function(b){return b.offsetTop-8;}).filter(function(t){return t>=need;});
    w.scrollTop=need>0&&snaps.length?Math.min.apply(null,snaps):need;}
});
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var q=(location.hash.match(/theme=(\\w+)/)||[])[1];
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(q||saved||'dark');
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
    fontFamily: { display: ['"DM Sans"', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','ctrl'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Put the wallpapers inside the file, so the mock shows them wherever it is opened.
const inline = (name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(PUB, 'wallpapers', name)).toString('base64');
const cssWithPictures = css.replace(/url\((['"]?)day\.webp\1\)/g, `url('${inline('day.webp')}')`).replace(/url\((['"]?)night-sky\.webp\1\)/g, `url('${inline('night-sky.webp')}')`);
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${cssWithPictures}</style>`));
for (const f of ['src.html', 'in.css', 'out.css', 'tailwind.config.js']) fs.rmSync(path.join(__dirname, f), { force: true });
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
