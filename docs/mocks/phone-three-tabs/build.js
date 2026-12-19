// Builds docs/mocks/phone-three-tabs/mock.html (three-tab phone layout, issue 1621). Started from docs/mocks/glass-cards/build.js (approved).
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

// ---------- shared pieces ----------
const b = (t) => `<b class="font-semibold">${t}</b>`;
const q = (t) => `<b class="font-semibold">“${t}”</b>`;
const Head = (t, right = '', count = '') => `<div class="flex items-center justify-between px-4 pt-4"><div class="flex items-baseline gap-2"><span class="text-[14px] font-semibold">${t}</span>${count ? `<span class="text-[13px] text-muted-foreground">${count}</span>` : ''}</div>${right}</div>`;
const More = (t = 'See all') => `<span class="inline-flex items-center gap-1 text-[13px] font-medium">${t} ${ic('arrow-right', 'size-3.5')}</span>`;
const CardS = (inner, cls = '') => `<section class="surface-glass rounded-xl ${cls}">${inner}</section>`;
const Line = (i) => (i ? 'border-t border-hair' : '');
const Av = (t) => Avatar(t);
const Cv = (t) => Cover(t).replace('h-11 w-11', 'h-10 w-10');

// Three tabs, one question each. Search, the bell and your photo stay on the right.
const Tabs = (active) => `<div class="glass-bar flex items-center justify-between px-4 pt-3">
  <div class="flex gap-5 text-[17px] font-semibold">${['Home', 'Artists', 'Team'].map((t) => `<span class="pb-2.5 ${t === active ? 'border-b-2 border-foreground text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>
  <div class="mb-2 flex items-center gap-1"><span class="grid h-8 w-8 place-items-center">${ic('search', 'size-[18px]')}</span><span class="grid h-8 w-8 place-items-center">${ic('bell', 'size-[18px]')}</span>${Avatar('OY').replace('h-10 w-10', 'h-8 w-8')}</div>
</div>`;

// The Assistant is not a tab: its box sits at the bottom of every tab.
const Composer = (text = 'Ask your assistant') => `<div class="absolute inset-x-4 bottom-5"><div class="surface-glass surface-glass-strong flex items-center gap-2 rounded-full p-1.5 pl-2"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-control">${ic('plus')}</span><p class="flex-1 truncate text-[14.5px] text-muted-foreground">${text}</p><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up')}</span></div></div>`;
const Page = (tab, inner) => Phone(`${Tabs(tab)}<div class="flex flex-col gap-4 overflow-hidden px-4 pb-24 pt-4">${inner}</div>`, { sheet: Composer() });

// ---------- Home: what needs me today? ----------
const Brief = (text, link = true) => CardS(`<div class="flex flex-col gap-1.5 p-4"><div class="text-[12.5px] text-muted-foreground">Friday 18 Dec · Morning brief</div><div class="font-display text-[20px] leading-tight">Good morning, Oyin.</div><p class="text-[14.5px] leading-snug">${text}</p>${link ? `<div class="pt-1">${More('Read the brief')}</div>` : ''}</div>`);
const Check = (t, under, due, i, late = false) => `<div class="flex items-center gap-3 px-4 py-3 ${Line(i)}"><span class="grid h-11 w-6 shrink-0 place-items-center"><span class="h-[22px] w-[22px] rounded-full border border-control"></span></span><div class="min-w-0 flex-1"><div class="truncate text-[14.5px]">${t}</div><div class="text-[12.5px] text-muted-foreground">${under}</div></div><span class="text-[13px] tabular-nums ${late ? 'font-semibold text-danger' : 'text-muted-foreground'}">${due}</span></div>`;
const Ev = (lead, text, under, i) => `<div class="flex items-start gap-3 px-4 py-3 ${Line(i)}">${lead}<div class="min-w-0 flex-1"><div class="text-[14.5px] leading-5">${text}</div><div class="mt-0.5 text-[12.5px] text-muted-foreground">${under}</div></div></div>`;

const home = Page('Home', `
  ${Brief('Lagos Nights is out in 12 days. 3 things need you today, and 1 is late.')}
  ${CardS(`${Head('Your activities', More(), '3 for today')}<div class="pt-1">
    ${Check('Send the master to TRM', 'Lagos Nights', 'Late', 0, true)}
    ${Check('Approve the cover art', 'Lagos Nights', 'Today', 1)}
    ${Check('Book the video shoot', 'Lagos Nights', 'Fri', 2)}</div>`)}
  ${CardS(`${Head('What your team did', More())}<div class="pt-1">
    ${Ev(Av('TO'), `${b('Tolu')} finished ${q('Cover art')} and 3 more`, 'Lagos Nights rollout · 2:10 pm', 0)}
    ${Ev(Av('KE'), `${b('Kemi')} commented on ${q('Press photos')}`, 'Lagos Nights rollout · 1:05 pm', 1)}</div>`, 'pb-1')}
`);

const homeLoading = Page('Home', `
  ${CardS(`<div class="flex flex-col gap-3 p-4">${Bar('40%', 8)}${Bar('60%', 18)}${Bar('90%')}${Bar('70%')}</div>`)}
  ${CardS(`<div class="flex flex-col gap-5 p-4">${Bar('35%')}${[0, 1, 2].map(() => `<div class="flex items-center gap-3"><span class="h-[22px] w-[22px] shrink-0 rounded-full bg-skel"></span><div class="flex flex-1 flex-col gap-2">${Bar('65%')}${Bar('30%', 8)}</div></div>`).join('')}</div>`)}
  ${CardS(`<div class="flex flex-col gap-5 p-4">${Bar('45%')}${[0, 1].map(() => `<div class="flex items-center gap-3"><span class="h-10 w-10 shrink-0 rounded-full bg-skel"></span><div class="flex flex-1 flex-col gap-2">${Bar('75%')}${Bar('40%', 8)}</div></div>`).join('')}</div>`)}
`);

const homeEmpty = Page('Home', `
  ${Brief('Nothing needs you today. You have no rollout planned yet.', false)}
  ${CardS(`${Head('Your activities')}<p class="px-4 pb-4 pt-2 text-[14px] text-muted-foreground">Nothing to do yet. Plan a rollout and your first activities show here.</p><div class="px-4 pb-4">${Button('Plan a rollout', { cls: 'w-full' })}</div>`)}
  ${CardS(`${Head('What your team did')}<p class="px-4 pb-4 pt-2 text-[14px] text-muted-foreground">It is just you for now. <span class="font-semibold text-foreground underline underline-offset-2">Invite someone</span></p>`)}
`);

// ---------- Artists: how is this artist or rollout going? ----------
const Prog = (p) => `<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-tile"><div class="h-full rounded-full bg-primary" style="width:${p}%"></div></div>`;
const ArtistRow = (a, n, s, p, i) => `<div class="flex items-center gap-3 px-4 py-3.5 ${Line(i)}">${Av(a)}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n}</div><div class="text-[13px] text-muted-foreground">${s}</div>${p ? Prog(p) : ''}</div>${Chevron()}</div>`;
const artists = Page('Artists', `
  <div class="flex items-center justify-between"><h1 class="font-display text-[24px] leading-tight">Artists</h1>${Button('Add artist', { v: 'outline', s: 'sm', icon: 'plus' })}</div>
  ${CardS(`${Head('Next drop')}<div class="flex items-center gap-3 px-4 pb-4 pt-3">${Cv('LN')}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">Lagos Nights</div><div class="text-[13px] text-muted-foreground">Ayo Lane · Wed 30 Dec</div></div><div class="text-right"><div class="font-display text-[22px] leading-6 tabular-nums">12</div><div class="text-[12px] text-muted-foreground">days</div></div></div>`)}
  ${CardS(`${Head('Your artists', '', '3')}<div class="pt-1">
    ${ArtistRow('AL', 'Ayo Lane', 'Lagos Nights · 38 of 64 done', 59, 0)}
    ${ArtistRow('BD', 'Babyboy Dorian', 'Honest · out now', 0, 1)}
    ${ArtistRow('T3', 'T3n', 'Nothing planned', 0, 2)}</div>`)}
  ${Button('Plan a rollout', { cls: 'w-full' })}
`);

// ---------- Team: who is doing what, and who is stuck? ----------
const PersonRow = (a, n, r, open, late, i) => `<div class="flex items-center gap-3 px-4 py-3 ${Line(i)}">${Av(a)}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n}</div><div class="text-[13px] text-muted-foreground">${r}</div></div><div class="text-right text-[13px] tabular-nums"><div class="text-muted-foreground">${open ? `${open} open` : 'Nothing open'}</div>${late ? `<div class="font-semibold text-danger">${late} late</div>` : ''}</div></div>`;
const ChatRow = (c, n, last, when, unread, i) => `<div class="flex items-center gap-3 px-4 py-3 ${Line(i)}">${Cv(c)}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n}</div><div class="truncate text-[13px] text-muted-foreground">${last}</div></div><div class="flex flex-col items-end gap-1"><span class="text-[12.5px] tabular-nums text-muted-foreground">${when}</span>${unread ? `<span class="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">${unread}</span>` : ''}</div></div>`;
const team = Page('Team', `
  <div class="flex items-center justify-between"><h1 class="font-display text-[24px] leading-tight">Team</h1>${Button('Invite', { v: 'outline', s: 'sm', icon: 'plus' })}</div>
  ${CardS(`${Head('People', '', '4')}<div class="pt-1">
    ${PersonRow('OY', 'Oyin', 'Owner · You', 3, 1, 0)}
    ${PersonRow('TO', 'Tolu Adeyemi', 'Manager', 6, 0, 1)}
    ${PersonRow('KE', 'Kemi Okafor', 'Publicist', 4, 2, 2)}
    ${PersonRow('DA', 'Dami Bello', 'Photographer', 0, 0, 3)}</div>`)}
  ${CardS(`${Head('Team chats')}<div class="pt-1">
    ${ChatRow('LN', 'Lagos Nights', 'Kemi: Pulse wants the second photo', '1:05 pm', 2, 0)}
    ${ChatRow('WS', 'Water Sign', 'Tolu: Playlist added, sharing now', 'Thu', 0, 1)}</div>`)}
  ${CardS(`${Head('You delegated', More(), '5')}<div class="pt-1">
    ${Check('Post the release-day video', 'Tolu', '30 Dec', 0)}</div>`)}
`);

// ---------- The chat box, opened ----------
const Bubble = (t) => `<div class="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[14.5px] text-primary-foreground">${t}</div>`;
const chat = Phone(`<div class="glass-bar flex items-center gap-2 px-3 py-3"><span class="grid h-9 w-9 place-items-center">${ic('chevron-down', 'size-5')}</span><span class="text-[17px] font-semibold">Assistant</span></div>
<div class="flex flex-col gap-4 overflow-hidden px-4 pb-24 pt-4">
  ${CardS(`<div class="flex flex-col gap-2 p-4"><div class="text-[12.5px] text-muted-foreground">Morning brief · Fri 18 Dec</div><p class="text-[14.5px] leading-snug">Lagos Nights is out in 12 days. 3 things need you today.</p><ul class="flex flex-col gap-1.5 text-[14px]"><li>1. Send the master to TRM. It is late.</li><li>2. Approve the cover art.</li><li>3. Book the video shoot by Friday.</li></ul><p class="text-[13px] text-muted-foreground">Since yesterday: Tolu finished 4 activities. Water Sign came out.</p></div>`)}
  ${Bubble('Who is late on Lagos Nights?')}
  <div class="max-w-[88%] text-[14.5px] leading-relaxed">Two people. You have 1 late: Send the master to TRM. Kemi has 2 late: Press photos picked and Blog list sent.</div>
</div>`, { sheet: Composer('Reply') });

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The phone in three tabs, mock</title>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issue #1621</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">The phone, in three tabs</h1>
    <p class="mt-3 max-w-[60ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">One question per tab. The Assistant is not a tab: its box sits at the bottom of every tab. Names, songs and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-3">
      ${[['Home', 'What needs me today? The morning brief, your activities to tick, what your team did.'], ['Artists', 'How is this artist or rollout going? Next drop, your artists, plan a rollout.'], ['Team', 'Who is doing what, and who is stuck? People, team chats, what you delegated.']].map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-12 max-w-[1640px]">
    <h2 class="mx-auto mb-6 max-w-[880px] text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The three tabs</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Home', 'The brief on top, then your checklist, then your team. Tick an activity right here.', home)}
      ${Screen('2. Artists', 'Next drop, then every artist. Plan a rollout is the one main button.', artists)}
      ${Screen('3. Team', 'How much is on each person, the team chats, and what you handed out.', team)}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1640px]">
    <h2 class="mx-auto mb-6 max-w-[880px] text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The Assistant, loading, and a new team</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('4. Tap the box', 'The full chat slides up from any tab. The morning brief and your history are here.', chat)}
      ${Screen('5. Home, loading', 'Grey shapes on the same cards.', homeLoading)}
      ${Screen('6. Home, new team', 'Nothing planned yet: one next step on each card.', homeEmpty)}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[880px] text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
    <h2 class="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${[['Yes or no on three tabs: Home, Artists, Team.', 'If yes, I write the build plan next. No code before that.'], ['The Assistant:', 'the box on every tab (recommended), or keep it as a fourth tab?'], ['Home order:', 'brief, your activities, your team (recommended), or your team first?']].map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-8 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <p class="mt-3"><b class="text-zinc-900 dark:text-zinc-100">Measured (read in the code):</b> everything shown already exists in the app: the morning brief, your activities, open and late counts per person, delegated work, a team chat per rollout, artists and their next rollout. The look is copied from the approved glass-cards mock.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">New:</b> the "What your team did" card (mock #1613) and showing the brief on Home.</p>
    <p class="mt-1"><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the three questions, drawn from the strategy doc and the "run your career like a business" line. Not tested with users.</p>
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
