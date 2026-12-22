// Builds docs/mocks/home-with-path/mock.html: Home on a phone with the first-rollout path (issue 1614)
// in the place of the "Your activities" card of the three-tab mock (issue 1621, branch
// claude/wonderful-bardeen-ihrfuh). The kit, tokens and glass are copied from that mock, which
// started from docs/mocks/glass-cards/build.js (approved, live in v1.318.0).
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

const PathCard = (meta, inner, h = 404) => CardS(`${Head('Your path', '', meta)}
  <div class="pathwin noscroll relative overflow-y-auto" style="height:${h}px"><div class="flex min-h-full flex-col justify-end px-4 pb-4 pt-6">${road(inner)}</div></div>`);

// The story (made up): Tolu adds a single, Sunday Light, on Mon 4 Jan 2027. Release day Fri 19 Mar.
const FV = (states, subs = {}) => [
  { t: 'Pick a release day', icon: 'calendar-days' },
  { t: 'Make the plan', icon: 'list-checks' },
  { t: 'Invite one person', icon: 'user-plus' },
  { t: 'Do your first activity', icon: 'circle-check' },
].map((n, i) => ({ ...n, state: states[i], s: subs[i] ?? (states[i] === 'later' ? 'Later' : '') }));
// Only the activities given to me (Oyin, 18 Dec). From the single plan's first week.
const WEEK = (states, subs = {}) => [
  { t: 'Choose distributor and confirm account is active', icon: 'package-check', due: 'Tue 5 Jan' },
  { t: 'Set rollout budget', icon: 'wallet', due: 'Thu 7 Jan' },
  { t: 'Identify 3 priority playlists to pitch', icon: 'list-music', due: 'Sun 10 Jan' },
].map((n, i) => ({ ...n, state: states[i], s: subs[i] ?? (states[i] === 'done' ? '' : n.due) }));
const finish = (s) => ({ t: 'Release day', state: 'finish', s });

// ---------- what your team did (the three-tab mock's card) ----------
const Ev = (lead, text, under, i) => `<div class="flex items-start gap-3 px-4 py-3 ${Line(i)}">${lead}<div class="min-w-0 flex-1"><div class="text-[14.5px] leading-5">${text}</div><div class="mt-0.5 text-[12.5px] text-muted-foreground">${under}</div></div></div>`;
const TeamCard = (rows) => CardS(`${Head('What your team did', More())}<div class="pt-1">${rows}</div>`, 'pb-1');
const teamWeek = TeamCard(Ev(Avatar('KE'), `${b('Kemi')} finished ${q('Brief the marketing lead on the song')}`, 'Sunday Light rollout · 2:10 pm', 0) + Ev(Avatar('KE'), `${b('Kemi')} commented on ${q('Set rollout budget')}`, 'Sunday Light rollout · 1:05 pm', 1));
const teamNew = CardS(`${Head('What your team did')}<p class="px-4 pb-4 pt-2 text-[14px] text-muted-foreground">It is just you for now. Invite one person is on your path.</p>`);

// ---------- screens ----------
const fvPath = Divider('First visit', '0 of 4') + nodes(FV(['now', 'later', 'later', 'later'], { 0: 'About 1 min' })) + Divider('Then, week by week') + Node(finish('Your release day'), 0);
const s1 = Page(Brief('Mon 4 Jan', 'Welcome, Tolu. Sunday Light has no release day yet. Pick one and your plan is ready in about 10 minutes.') + PathCard('0 of 4 · about 10 min', fvPath) + teamNew);

// Pick a release day: the three suggested Fridays, and a calendar where any day can be tapped.
const Quick = () => `<div class="flex gap-2">${['12 Mar', '19 Mar', '26 Mar'].map((d, k) => `<span class="flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-full text-[13.5px] ${k === 1 ? 'bg-primary font-semibold text-primary-foreground' : 'border border-control'}">Fri ${d}</span>`).join('')}</div>`;
const Cal = () => {
  const head = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="pb-1 text-center text-[11px] font-medium text-muted-foreground">${d}</div>`).join('');
  const days = Array.from({ length: 35 }, (_, k) => k + 1).map((d) => {
    if (d > 31) return '<div></div>';
    const sug = [12, 26].includes(d), on = d === 19;
    return `<div class="flex h-9 flex-col items-center justify-center"><span class="grid h-8 w-8 place-items-center rounded-full text-[14px] tabular-nums ${on ? 'bg-primary font-semibold text-primary-foreground' : sug ? 'font-semibold' : ''}">${d}</span>${sug ? '<span class="-mt-1 h-1 w-1 rounded-full bg-foreground"></span>' : ''}</div>`;
  }).join('');
  return `<div class="rounded-xl border border-hair bg-field p-3"><div class="mb-2 flex items-center justify-between"><span class="grid h-8 w-8 place-items-center text-muted-foreground">${ic('chevron-left')}</span><span class="text-[14px] font-semibold">March 2027</span><span class="grid h-8 w-8 place-items-center text-muted-foreground">${ic('chevron-right')}</span></div><div class="grid grid-cols-7">${head}${days}</div></div>`;
};
const Sheet = (title, sub, body, foot) => `<div class="absolute inset-0 z-30 flex flex-col justify-end bg-black/35">
  <div class="sheet rounded-t-[28px] px-4 pb-6 pt-2"><div class="mx-auto mb-3 h-1 w-10 rounded-full bg-skel"></div>
  <div class="flex items-start justify-between gap-3"><div><div class="font-display text-[19px] leading-tight">${title}</div>${sub ? `<div class="mt-0.5 text-[13px] text-muted-foreground">${sub}</div>` : ''}</div><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full">${ic('x', 'size-[18px]')}</span></div>
  <div class="mt-3">${body}</div><div class="mt-4 flex flex-col gap-1">${foot}</div></div></div>`;
const SayIt = (text) => `<div class="mt-3 flex items-center gap-3 px-1 text-[13.5px]"><span class="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-control">${ic('mic')}</span><span class="text-muted-foreground">Or tell your assistant: <span class="text-foreground">\u201c${text}\u201d</span></span></div>`;
const s2 = Page(Brief('Mon 4 Jan', 'Welcome, Tolu. Sunday Light has no release day yet.') + PathCard('0 of 4 · about 10 min', fvPath) + teamNew, {
  sheet: Sheet('Pick a release day', 'New music goes out on Fridays. Any day works.',
    Quick() + `<div class="mt-3">${Cal()}</div>` + SayIt('Put it out on Friday 19 March'),
    Button('Fri 19 Mar: make the plan', { iconRight: 'arrow-right', cls: 'w-full' })),
});

// The same step, said out loud. The assistant asks before it changes anything.
const Confirm = (title, detail) => `<div class="surface-glass surface-glass-strong rounded-xl p-4"><div class="text-[15.5px] font-semibold leading-snug">${title}</div><div class="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">${detail}</div><div class="mt-1 text-[12px] text-muted-foreground">Say yes or no, or tap.</div><div class="mt-3 grid grid-cols-2 gap-2">${Button('Cancel', { v: 'outline' })}${Button('Yes, do it')}</div></div>`;
const You = (t) => `<div class="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[14.5px] text-primary-foreground">${t}</div>`;
const It = (t) => `<div class="max-w-[88%] text-[14.5px] leading-relaxed">${t}</div>`;
const s3 = Phone(`<div class="glass-bar flex items-center gap-2 px-3 py-3"><span class="grid h-9 w-9 place-items-center">${ic('chevron-down', 'size-5')}</span><span class="text-[17px] font-semibold">Assistant</span></div>
  <div class="flex flex-1 flex-col gap-3 px-4 pb-24 pt-4">
    <div class="mt-auto flex flex-col items-center gap-2 pb-4"><span class="orb h-24 w-24 rounded-full"></span><span class="text-[13px] font-medium">Listening</span></div>
    ${You('Put Sunday Light out on Friday the 19th of March.')}
    ${It('Friday 19 March is 10 weeks away, enough time for a single.')}
    ${Confirm('Set release day to Fri 19 Mar?', 'Sunday Light, single. Then I make the plan and tick the first step on your path.')}
  </div>`, { bar: Composer('') });

// A week in: my activities this week, release day far off.
const wkPath = Folded('First visit', '4 of 4') + Divider('This week', 'Mon 4 to Sun 10 Jan') + nodes(WEEK(['done', 'now', 'later'])) + Divider('Next week') + Node({ t: '4 activities', state: 'later', s: 'From Mon 11 Jan' }, 0) + Node(finish('Fri 19 Mar'), 1);
const s4 = Page(Brief('Wed 6 Jan', 'Sunday Light is out in 72 days. 2 activities are yours this week; the next is due tomorrow.') + PathCard('1 of 3 this week', wkPath) + teamWeek);

// Continue opens the activity right on Home.
const s5 = Page(Brief('Wed 6 Jan', 'Sunday Light is out in 72 days.') + PathCard('1 of 3 this week', wkPath) + teamWeek, {
  sheet: Sheet('Set rollout budget', 'Due Thu 7 Jan · you',
    `<p class="text-[14.5px] leading-relaxed text-muted-foreground">How much you can spend on this rollout, in Naira. The plan uses it to pick what to pay for.</p><div class="mt-3">${Input('\u20a6250,000', 'Amount')}</div>` + SayIt('Our budget is 250k'),
    Button('Save and mark done', { icon: 'check', cls: 'w-full' }) + Button('Open in the plan', { v: 'ghost', cls: 'w-full' })),
});

// Late: the late one stays the big step until it is done.
const latePath = Folded('First visit', '4 of 4') + Divider('Last week', '2 of 3') + Node(WEEK(['done', 'done', 'now'], { 2: '1 day late' })[2], 2, { late: true, bubble: 'Do it now' }) +
  Divider('This week', 'Mon 11 to Sun 17 Jan') + nodes([{ t: 'Brief designer on cover art', state: 'later', s: 'Tue 12 Jan' }, { t: 'Plan content shoot day', state: 'later', s: 'Thu 14 Jan' }]) + Node(finish('Fri 19 Mar'), 0);
const s6 = Page(Brief('Mon 11 Jan', 'Sunday Light is out in 67 days. 1 of yours is late: Identify 3 priority playlists to pitch.') + PathCard('1 late', latePath) + teamWeek);

// After release day (or with no rollout coming): the path goes, and the three-tab mock's list is back.
const Check = (t, under, due, i) => `<div class="flex items-center gap-3 px-4 py-3 ${Line(i)}"><span class="grid h-11 w-6 shrink-0 place-items-center"><span class="h-[22px] w-[22px] rounded-full border border-control"></span></span><div class="min-w-0 flex-1"><div class="truncate text-[14.5px]">${t}</div><div class="text-[12.5px] text-muted-foreground">${under}</div></div><span class="text-[13px] tabular-nums text-muted-foreground">${due}</span></div>`;
const s7 = Page(Brief('Mon 22 Mar', 'Sunday Light came out on Friday. Follow-up is on the plan for 3 more weeks.') +
  CardS(`${Head('Your activities', More(), '2 this week')}<div class="pt-1">${Check('Thank the curators who added the song', 'Sunday Light', 'Tue', 0)}${Check('Post first-week numbers', 'Sunday Light', 'Fri', 1)}</div>`) +
  CardS(`<div class="flex items-center gap-3 p-4"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tile">${ic('plus')}</span><div class="min-w-0 flex-1"><div class="text-[14.5px] font-semibold">Plan your next song</div><div class="text-[12.5px] text-muted-foreground">A new path starts with its release day.</div></div>${ic('chevron-right')}</div>`) + teamWeek);

const Screen = (n, title, note, inner) => `<figure class="flex w-[375px] flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${n}. ${title}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${inner}</figure>`;
const Row = (h, screens) => `<section class="mx-auto mt-14 max-w-[1640px]"><h2 class="mx-auto mb-6 max-w-[880px] text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${h}</h2><div class="flex flex-wrap justify-center gap-8">${screens.join('')}</div></section>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Home with the path, mock</title>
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
.pn { transform-origin: 50% 50%; will-change: transform; }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issues #1614 and #1621</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Home, with your path</h1>
    <p class="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">One Home made from two mocks. The three-tab Home (brief, your activities, what your team did) keeps its order, and the path takes the place of "Your activities" while you have a rollout before its release day. It shows only your activities. Everything works by tap, typing or talking. Names, songs and dates are made up.</p>
    <div class="mt-6 grid gap-3 sm:grid-cols-3">
      ${[['Morning brief', 'Top. One or two lines for today.'], ['Your path', 'Middle. Your activities, up the road to release day.'], ['What your team did', 'Below. Scroll to see it.']].map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Row('A new team\u2019s first visit', [
    Screen(1, 'Home, straight after adding the song', 'The brief says the one job. The path has 4 short steps; nothing is ticked yet. Release day sits at the top, far off.', s1),
    Screen(2, 'Continue: pick a release day', 'Three suggested Fridays, or any day in the calendar. The button goes on to the planner.', s2),
    Screen(3, 'Or say it', 'Tap Talk (or hold the mic) in the box at the bottom. The assistant asks before it changes anything.', s3),
  ])}
  ${Row('Every visit after, until release day', [
    Screen(4, 'A week in', 'Only your activities this week. Swipe the path and steps grow as they come near. Your team\u2019s work is the card below.', s4),
    Screen(5, 'Continue opens the activity', 'Small ones are done right on Home. Bigger ones open in the plan.', s5),
    Screen(6, 'Behind', 'A late one stays the big step, in red, until it is done.', s6),
  ])}
  ${Row('After release day', [
    Screen(7, 'The path goes, the list comes back', 'With no rollout before its release day, Home is the three-tab mock\u2019s: your activities as a list, and plan your next song.', s7),
  ])}

  <section class="mx-auto mt-16 max-w-[880px] text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Open questions</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${[['Three tabs (Home, Artists, Team)', 'are still waiting for your yes in the other chat (#1621). This Home works with either menu.'], ['A team with two rollouts before release day:', 'one path for the nearest release day, with the other\u2019s activities mixed in by date? Not shown yet.'], ['On a computer:', 'not drawn here yet. The first-rollout mock has the path with the step open beside it.']].map(([x, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${x}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-8 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <p class="mt-3"><b class="text-zinc-900 dark:text-zinc-100">Read in the code:</b> the morning brief, invites, the single plan\u2019s first-week activities, and voice in the chat box (hold the mic, or Talk) exist today.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">Not checked:</b> whether the assistant can already set a release day or tick an activity when asked. If not, that is new work.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> about 10 minutes for the first visit, and that the path brings people back more than a list does. Not measured.</p>
  </section>

<script>
document.querySelectorAll('.pathwin').forEach(function(w){
  var f=w.querySelector('.node-now')||w.querySelector('.node-done');
  if(!f)return;
  var wt=w.getBoundingClientRect().top, bottom=f.getBoundingClientRect().bottom-wt;
  w.scrollTop=Math.max(0,bottom-(w.clientHeight-96));
});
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
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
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
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`));
for (const f of ['src.html', 'in.css', 'out.css', 'tailwind.config.js']) fs.rmSync(path.join(WORK, f), { force: true });
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
