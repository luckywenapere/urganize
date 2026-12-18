// Builds docs/mocks/first-rollout-path/mock.html (v2): a new team's first steps as a path.
// v2 starts from first principles: the first visit gets a team to a plan with a
// release day in about 10 minutes, then the path is each week's activities until
// release day. Every step can be finished in one sitting; nothing starts ticked.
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
  return fs.readFileSync(p, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`).replace(/\n\s*/g, ' ').trim();
}
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(PUB, 'urganize-logo.png')).toString('base64');
const Logo = (cls = 'h-[18px]') => `<img src="${LOGO}" alt="Urganize" class="app-wordmark w-auto ${cls}">`;

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-foreground/50 bg-transparent hover:bg-accent',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-10 px-5', lg: 'h-12 px-6 text-[15px]' };
const Button = (label, { v = 'default', s = 'lg', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} rounded-full ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;
const IconBtn = (name, label) => `<button aria-label="${label}" class="${btnBase} ${btnV.ghost} h-10 w-10 text-muted-foreground">${ic(name, 'size-[18px]')}</button>`;
const Card = (inner, cls = '') => `<div class="rounded-xl border border-ctrl/40 glass text-card-foreground ${cls}">${inner}</div>`;
const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;
const Input = (value, placeholder, icon) =>
  `<div class="flex h-11 w-full items-center gap-2 rounded-full border border-ctrl/40 glass px-4 text-[15px]">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

// ---------- the path ----------
// A node: done (tick), now (big, ring, Continue over it), later (lock), finish (flag).
// Labels sit under the node, centred, so nothing is squeezed beside it.
const SWAY = [0, 40, 0, -40];
function Node(n, i, { width = 343, bubble = 'Continue', late = false } = {}) {
  const x = SWAY[i % SWAY.length];
  const st = n.state;
  const tone = late ? 'warn' : 'primary';
  const circle = st === 'done'
    ? `<span class="node-done grid h-[52px] w-[52px] place-items-center rounded-full bg-primary text-primary-foreground" aria-label="${n.t}, done">${ic('check', 'size-6')}</span>`
    : st === 'now'
      ? `<span class="grid h-[88px] w-[88px] place-items-center rounded-full ${late ? 'ring-warn' : 'ring-now'}"><span class="node-now grid h-[72px] w-[72px] place-items-center rounded-full bg-${tone} text-primary-foreground" aria-label="${n.t}, now">${ic(n.icon, 'size-8')}</span></span>`
      : st === 'finish'
        ? `<span class="grid h-[52px] w-[52px] place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground" aria-label="${n.t}">${ic('flag', 'size-5')}</span>`
        : `<span class="grid h-[52px] w-[52px] place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground" aria-label="${n.t}, later">${ic('lock', 'size-[18px]')}</span>`;
  const bub = st === 'now' && bubble
    ? `<button class="relative mb-3 flex h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-[15px] font-semibold text-background shadow-lg">${bubble}${bubble === 'Continue' ? ic('arrow-right') : ''}<span class="absolute -bottom-[5px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-foreground"></span></button>`
    : '';
  const subTone = st === 'now' ? (late ? 'text-warn font-medium' : 'text-primary font-medium') : 'text-muted-foreground';
  return `<div data-snap data-x="${x}" class="pn flex flex-col items-center ${st === 'now' ? 'py-2' : 'py-1.5'}" style="transform:translateX(${x}px)">
    ${bub}${circle}
    <div class="mt-2 max-w-[210px] text-center"><div class="text-[14px] font-semibold leading-snug ${st === 'later' || st === 'finish' ? 'text-muted-foreground' : ''}">${n.t}</div>${n.s ? `<div class="mt-0.5 font-mono text-[12px] ${subTone}">${n.s}</div>` : ''}</div>
  </div><!--|-->`;
}
const Divider = (label, right = '') =>
  `<div data-snap class="my-3 flex items-center gap-3"><span class="h-px flex-1 bg-foreground/15"></span><span class="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">${label}</span>${right ? `<span class="font-mono text-[12px] text-muted-foreground">${right}</span>` : ''}<span class="h-px flex-1 bg-foreground/15"></span></div><!--|-->`;
const Folded = (label, right) =>
  `<div data-snap class="mb-1 flex h-11 items-center gap-2.5 rounded-full border border-ctrl/40 glass px-3 text-[14px]"><span class="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span><span class="font-semibold">${label}</span><span class="ml-auto font-mono text-[12px] text-muted-foreground">${right}</span></div><!--|-->`;

// The slim stat row: an icon and a number each.
const Stats = (items, cls = '') =>
  `<div class="flex items-stretch divide-x divide-ctrl/25 rounded-full border border-ctrl/40 glass ${cls}">${items.map(([icon, num, label, tone]) =>
    `<div class="flex flex-auto items-center justify-center gap-1 whitespace-nowrap px-1.5 py-2.5 text-[12.5px]"><span class="${tone || 'text-primary'}">${ic(icon, 'size-4')}</span><b class="font-mono font-medium tabular-nums">${num}</b><span class="text-muted-foreground">${label}</span></div>`).join('')}</div>`;

// ---------- the story (made up): Tolu's single, first visit Mon 4 Jan 2027 ----------
const FV = (states, subs = {}) => [
  { t: 'Pick a release day', icon: 'calendar-days' },
  { t: 'Make the plan', icon: 'list-checks' },
  { t: 'Invite one person', icon: 'user-plus' },
  { t: 'Do your first activity', icon: 'circle-check' },
].map((n, i) => ({ ...n, state: states[i], s: subs[i] ?? (states[i] === 'later' ? 'Later' : '') }));

const WEEK = (states, subs) => [
  { t: 'Choose distributor and confirm account is active', icon: 'package-check', due: 'Tue 5 Jan' },
  { t: 'Set rollout budget', icon: 'wallet', due: 'Thu 7 Jan' },
  { t: 'Brief the marketing lead on the song', icon: 'megaphone', due: 'Fri 8 Jan' },
  { t: 'Identify 3 priority playlists to pitch', icon: 'list-music', due: 'Sun 10 Jan' },
].map((n, i) => ({ ...n, state: states[i], s: subs?.[i] ?? (states[i] === 'done' ? '' : n.due) }));

const finish = (s) => ({ t: 'Release day', icon: 'flag', state: 'finish', s });

// ---------- the phone ----------
const Avatar = (sz = 'h-9 w-9 text-[12px]') => `<span class="grid ${sz} shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">TO</span>`;
// The bar every screen has at the bottom: type to Chappi, hold the mic, or tap Talk.
const AskBar = (text = '', ph = 'Ask Chappi, just you') => `<div class="glass95 absolute bottom-3 left-3 right-3 z-10 flex items-center gap-1 rounded-full border border-ctrl/50 p-1.5 shadow-lg">
  <span class="min-w-0 flex-1 truncate px-3 text-[16px] ${text ? '' : 'text-muted-foreground'}">${text || ph}</span>
  <span aria-label="Hold to talk" class="grid h-10 w-10 place-items-center rounded-full text-muted-foreground">${ic('mic')}</span>
  <span aria-label="${text ? 'Send' : 'Talk to Chappi'}" class="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">${ic(text ? 'arrow-up' : 'audio-waveform')}</span></div>`;
function Phone(content, { overlay = '', tab = 'home', bar = AskBar() } = {}) {
  return `<div class="wall relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="band z-20 shrink-0">
      <div class="flex h-11 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
      <div class="flex h-12 items-center justify-between px-5"><div class="flex items-center gap-6 text-[18px] font-semibold">${[['home', 'Home'], ['chat', 'Ask Chappi']].map(([k, l]) => `<span class="relative ${k === tab ? 'text-foreground' : 'text-muted-foreground/70'}">${l}${k === tab ? '<span class="absolute -bottom-2 left-0 right-0 h-0.5 rounded-full bg-primary"></span>' : ''}</span>`).join('')}</div>${Avatar()}</div>
    </div>
    <div class="relative flex-1 overflow-hidden px-4">${content}</div>
    ${bar}
    ${overlay}
  </div>`;
}
const Head = (title, sub, stats) => `<div class="pt-2"><h2 class="font-display text-[24px] leading-tight">${title}</h2><div class="mt-0.5 text-[13px] text-muted-foreground">${sub}</div></div>${Stats(stats, 'mt-3')}`;
// The path scrolls; a script puts the current step in view (as the app would on open).
// The road runs up the screen toward release day: written in order, drawn reversed,
// so done steps sit below the current one and what is ahead goes off into the distance.
const road = (inner) => inner.split('<!--|-->').filter((x) => x.trim()).reverse().join('');
// A card (first visit done, week done, out) sits in front of the road, above the tab bar.
const PathWin = (inner, h = 548, card = '') => `<div class="relative mt-2" style="height:${h}px"><div class="pathwin noscroll relative h-full overflow-y-auto fade-top fade-tab"${card ? ' data-card' : ''}><div class="flex min-h-full flex-col justify-end ${card ? 'pb-[300px]' : 'pb-24'} pt-4">${road(inner)}</div></div>${card ? `<div class="absolute inset-x-0 bottom-[84px] z-10">${card}</div>` : ''}</div>`;

function Sheet(title, sub, body, foot) {
  return `<div class="absolute inset-0 z-30 flex flex-col justify-end bg-black/45">
    <div class="sheet rounded-t-[28px] border-t border-ctrl/40 px-4 pb-8 pt-2">
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30"></div>
      <div class="flex items-start justify-between gap-3"><div><div class="text-[18px] font-semibold leading-tight">${title}</div>${sub ? `<div class="mt-0.5 font-mono text-[12px] text-muted-foreground">${sub}</div>` : ''}</div>${IconBtn('x', 'Close')}</div>
      <div class="mt-3">${body}</div>
      <div class="mt-5 flex flex-col gap-2">${foot}</div>
    </div></div>`;
}
const SayIt = (text) => `<div class="mt-4 flex items-center gap-3 rounded-2xl border border-ctrl/40 glass px-3 py-2.5"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">${ic('audio-waveform')}</span><div class="min-w-0 text-[13.5px] leading-snug"><div class="font-medium">Or say it, or type it to Chappi</div><div class="text-muted-foreground">“${text}”</div></div></div>`;
// March 2027 starts on a Monday. The three Fridays the app suggests get a dot; any day can be tapped.
const Cal = (pick = 19) => {
  const head = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="pb-1 text-center text-[11px] font-medium text-muted-foreground">${d}</div>`).join('');
  const days = Array.from({ length: 35 }, (_, k) => k + 1).map((d) => {
    if (d > 31) return '<div></div>';
    const sug = [12, 19, 26].includes(d), on = d === pick;
    return `<div class="flex h-9 flex-col items-center justify-center"><span class="grid h-8 w-8 place-items-center rounded-full text-[14px] tabular-nums ${on ? 'bg-primary font-semibold text-primary-foreground' : sug ? 'font-semibold text-primary' : ''}">${d}</span>${sug && !on ? '<span class="-mt-1 h-1 w-1 rounded-full bg-primary"></span>' : ''}</div>`;
  }).join('');
  return `<div class="rounded-2xl border border-ctrl/40 glass p-3"><div class="mb-2 flex items-center justify-between"><span class="grid h-8 w-8 place-items-center rounded-full text-muted-foreground">${ic('chevron-left')}</span><span class="text-[14px] font-semibold">March 2027</span><span class="grid h-8 w-8 place-items-center rounded-full text-muted-foreground">${ic('chevron-right')}</span></div><div class="grid grid-cols-7">${head}${days}</div></div>`;
};
const Quick = (on = 1) => `<div class="flex gap-2">${['12 Mar', '19 Mar', '26 Mar'].map((d, k) => `<span class="flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-full border text-[13.5px] ${k === on ? 'border-primary bg-primary/15 font-semibold text-primary' : 'border-ctrl/50'}">Fri ${d}</span>`).join('')}</div>`;
const Fridays = (on = 1) => `<div class="grid grid-cols-3 gap-2">${[['Fri', '12 Mar', '9 weeks'], ['Fri', '19 Mar', '10 weeks'], ['Fri', '26 Mar', '11 weeks']].map(([a, b, c], k) =>
  `<div class="rounded-xl border px-2 py-3 text-center ${k === on ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-ctrl/40 glass'}"><div class="text-[12px] ${k === on ? 'text-primary' : 'text-muted-foreground'}">${a}</div><div class="text-[17px] font-semibold leading-tight">${b}</div><div class="mt-0.5 font-mono text-[11px] text-muted-foreground">${c}</div></div>`).join('')}</div>`;

const Screen = (n, title, why, phone) =>
  `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[84px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${phone}</figure>`;
const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1340px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;

const nodes = (list, opts) => list.map((n, i) => Node(n, i, opts)).join('');

// ----- first visit -----
const fvStats1 = [['calendar-days', 'No', 'date yet', 'text-muted-foreground'], ['footprints', '0/4', 'steps'], ['clock', '10', 'min']];
const fv1Path = Divider('Your first visit', '0 of 4') + nodes(FV(['now', 'later', 'later', 'later'], { 0: 'About 1 min' })) + Divider('Then, week by week') + Node(finish('Your release day'), 0);
const p1 = Phone(Head('Sunday Light', 'Single · Tolu Brine', fvStats1) + PathWin(fv1Path));

const p1Sheet = Phone(Head('Sunday Light', 'Single · Tolu Brine', fvStats1) + PathWin(fv1Path), {
  overlay: Sheet('Pick a release day', 'New music goes out on Fridays. Any day works.',
    Quick(1) + `<div class="mt-3">${Cal(19)}</div>` + SayIt('Put it out on Friday 19 March'),
    Button('Fri 19 Mar: make the plan', { iconRight: 'arrow-right', cls: 'w-full' })),
});

const Confirm = (title, detail) => `<div class="rounded-2xl border border-primary/40 glass p-4"><div class="text-[16px] font-semibold leading-snug">${title}</div><div class="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">${detail}</div><div class="mt-1.5 text-[12px] text-muted-foreground">Say yes or no, or tap.</div><div class="mt-3 grid grid-cols-2 gap-2">${Button('Cancel', { v: 'outline' })}${Button('Yes, do it')}</div></div>`;
const Said = (who, text) => who === 'you'
  ? `<div class="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary/15 px-3.5 py-2.5 text-[15px] leading-snug">${text}</div>`
  : `<div class="flex max-w-[92%] gap-2"><span class="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">${ic('sparkles', 'size-3.5')}</span><div class="text-[15px] leading-relaxed">${text}</div></div>`;
const voice = Phone(Head('Sunday Light', 'Single · Tolu Brine', fvStats1) + PathWin(fv1Path), {
  overlay: `<div class="voice absolute inset-0 z-30 flex flex-col px-5 pb-8 pt-14">
    <div class="flex items-center justify-between"><span class="grid h-10 w-10 place-items-center rounded-full border border-ctrl/50 text-muted-foreground">${ic('x')}</span><span class="text-[15px] font-semibold">Talk to Chappi</span><span class="w-10"></span></div>
    <div class="mt-8 flex flex-col items-center"><span class="orb h-28 w-28 rounded-full"></span><span class="mt-3 text-[13px] font-medium text-primary">Listening</span></div>
    <div class="mt-auto flex flex-col gap-3">
      ${Said('you', 'Put Sunday Light out on Friday the 19th of March.')}
      ${Said('chappi', 'Friday 19 March is 10 weeks away, enough time for a single.')}
      ${Confirm('Set release day to Fri 19 Mar?', 'Sunday Light, single. Then I make the plan.')}
    </div></div>`,
});

const fvStats2 = [['calendar-days', '74', 'days left'], ['footprints', '2/4', 'steps'], ['clock', '5', 'min']];
const fv2Path = Divider('Your first visit', '2 of 4') + nodes(FV(['done', 'done', 'now', 'later'], { 2: 'About 1 min' })) + Divider('Then, week by week') + Node(finish('Fri 19 Mar'), 0);
const p2 = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', fvStats2) + PathWin(fv2Path));

const p2Sheet = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', fvStats2) + PathWin(fv2Path), {
  overlay: Sheet('Invite one person', 'The artist, or whoever does the work with you',
    Input('kemi@', 'Their email', 'mail') + `<div class="mt-3 flex items-center gap-3 text-[13px] text-muted-foreground"><span class="h-px flex-1 bg-border"></span>or<span class="h-px flex-1 bg-border"></span></div>` +
    Button('Copy invite link', { v: 'outline', icon: 'link', cls: 'mt-3 w-full glass' }),
    Button('Send invite', { iconRight: 'arrow-right', cls: 'w-full' }) + Button('Not now', { v: 'ghost', cls: 'w-full text-muted-foreground' })),
});

const fvDoneCard = Card(`<div class="flex flex-col items-center px-5 py-6 text-center">
  <span class="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-7')}</span>
  <div class="mt-3 text-[20px] font-semibold leading-tight">Your plan is ready</div>
  <p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">Release day is Fri 19 Mar. This week has 3 more activities.</p>
  ${Button('See this week', { iconRight: 'arrow-right', cls: 'mt-4 w-full' })}
</div>`, 'border-primary/40');
const p3 = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', [['calendar-days', '74', 'days left'], ['footprints', '4/4', 'steps'], ['user-round', '2', 'people']]) +
  PathWin(Divider('Your first visit', '4 of 4') + nodes(FV(['done', 'done', 'done', 'done'])) + Divider('This week', 'Mon 4 to Sun 10 Jan') + nodes(WEEK(['done', 'later', 'later', 'later'])), 548, fvDoneCard));

// ----- the weeks -----
const wkStats = (days, done, tone) => [['calendar-days', days, 'days left'], ['list-todo', `${done}/4`, 'this week', tone], ['footprints', '1/11', 'weeks']];
const w1Path = Folded('Your first visit', '4 of 4') + Divider('This week', 'Mon 4 to Sun 10 Jan') + nodes(WEEK(['done', 'now', 'later', 'later'])) +
  Divider('Next week') + Node({ t: '5 activities', icon: 'lock', state: 'later', s: 'From Mon 11 Jan' }, 0) + Node(finish('Fri 19 Mar'), 1);
const w1 = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', wkStats('72', 1)) + PathWin(w1Path));

const w1Sheet = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', wkStats('72', 1)) + PathWin(w1Path), {
  overlay: Sheet('Set rollout budget', 'Due Thu 7 Jan · you',
    `<p class="text-[15px] leading-relaxed text-muted-foreground">How much you can spend on this rollout, in Naira. The plan uses it to pick what to pay for.</p>
     <div class="mt-3">${Input('₦250,000', 'Amount', 'wallet')}</div>` + SayIt('Our budget is 250k'),
    Button('Save and mark done', { icon: 'check', cls: 'w-full' }) + Button('Open in the plan', { v: 'ghost', cls: 'w-full' })),
});

const chat = Phone(`<div class="flex h-full flex-col gap-4 pb-24 pt-6">
  <div class="text-center font-mono text-[12px] text-muted-foreground">Wed 6 Jan</div>
  ${Said('you', 'Our budget for Sunday Light is 250k')}
  ${Said('chappi', 'Got it. That is the activity due tomorrow, so I can save it and tick it.')}
  ${Confirm('Set the rollout budget to ₦250,000?', 'Sunday Light. Ticks “Set rollout budget”, due Thu 7 Jan.')}
</div>`, { tab: 'chat' });

const lateStats = [['calendar-days', '67', 'days left'], ['list-todo', '1', 'late', 'text-warn'], ['footprints', '2/11', 'weeks']];
const lateNodes = WEEK(['done', 'done', 'done', 'now'], { 3: '1 day late' });
const late = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', lateStats) + PathWin(
  Folded('Your first visit', '4 of 4') + Divider('Last week', '3 of 4') +
  Node(lateNodes[2], 2) + Node(lateNodes[3], 3, { late: true, bubble: 'Do it now' }) +
  Divider('This week', 'Mon 11 to Sun 17 Jan') + nodes([
    { t: 'Brief designer on cover art', state: 'later', s: 'Tue 12 Jan' },
    { t: 'Plan content shoot day', state: 'later', s: 'Thu 14 Jan' },
  ]) + Node(finish('Fri 19 Mar'), 0)));

const wDoneCard = Card(`<div class="flex items-center gap-3 p-4"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-5')}</span><div class="min-w-0 flex-1"><div class="text-[15px] font-semibold">Week 1 done</div><div class="text-[13px] text-muted-foreground">Next week opens Mon 11 Jan. You can start early.</div></div></div>`, 'border-primary/40');
const w1Done = Phone(Head('Sunday Light', 'Single · out Fri 19 Mar', wkStats('70', 4)) + PathWin(
  Folded('Your first visit', '4 of 4') + Divider('This week', '4 of 4') + nodes(WEEK(['done', 'done', 'done', 'done'])) +
  Divider('Next week') + Node({ t: '5 activities', state: 'later', s: 'From Mon 11 Jan' }, 0) + Node(finish('Fri 19 Mar'), 1), 548, wDoneCard));

const relCard = Card(`<div class="flex flex-col items-center px-5 py-6 text-center">
  <span class="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground">${ic('flag', 'size-7')}</span>
  <div class="mt-3 text-[20px] font-semibold leading-tight">Sunday Light is out</div>
  <p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">11 weeks, 42 activities. Three weeks of follow-up are still on the plan.</p>
  ${Button('Add your next song', { icon: 'plus', cls: 'mt-4 w-full' })}
</div>`, 'border-primary/40');
const rel = Phone(Head('Sunday Light', 'Single · out today', [['flag', 'Out', 'today'], ['list-todo', '39/42', 'done'], ['footprints', '11/11', 'weeks']]) + PathWin(
  Folded('Your first visit', '4 of 4') + Folded('Weeks 1 to 10', '36 of 36') + Divider('Release week', '3 of 3') +
  nodes([{ t: 'Check the song is live everywhere', state: 'done' }, { t: 'Release day posts', state: 'done' }]) +
  Node({ t: 'Release day', state: 'done', icon: 'flag', s: 'Fri 19 Mar' }, 2) + Divider('Follow-up', '3 weeks') +
  Node({ t: '6 activities', state: 'later', s: 'From Mon 22 Mar' }, 3), 548, relCard));

const f1 = [
  Screen('1.1', 'Straight after adding the song', 'One job for this visit: a plan with a release day. The road runs up toward release day: the step in front of you is big, what is ahead gets smaller in the distance. Nothing ticked yet.', p1),
  Screen('1.2', 'Continue: pick a release day', 'The team picks the day. The three Fridays the app suggests sit on top and are marked in the calendar, and any other day can be tapped. The button goes on to the planner, so steps 1 and 2 are one move.', p1Sheet),
  Screen('1.3', 'Or say it', 'Tap Talk on the bar (or hold the mic) and say the date. Chappi asks before it changes anything, as it does today. Every step on the path works this way, by voice or typed.', voice),
  Screen('1.4', 'Back from the planner', 'Two steps ticked. The stat row now counts down to release day. Next: invite one person.', p2),
  Screen('1.5', 'Continue: invite one person', 'An email or a link, as invites work today. Not now moves on; the step comes back on the next visit.', p2Sheet),
  Screen('1.6', 'First visit done', 'The first activity was the plan\u2019s earliest one, so this week starts with a tick. Done in about 10 minutes.', p3),
];
const f2 = [
  Screen('2.1', 'Every visit after: this week', 'This week\u2019s activities lead up the road. Done ones pass below you; next week and release day sit far off. Swipe and the steps come toward you.', w1),
  Screen('2.2', 'Continue opens the activity', 'Do it here when it is small, like the budget. Open in the plan for the rest.', w1Sheet),
  Screen('2.3', 'Or type it to Chappi', 'The same activity from the Ask Chappi tab. Chappi finds the step it matches, asks, then saves and ticks it. The path shows the tick next time Home opens.', chat),
  Screen('2.4', 'Week done', 'All four ticked. Next week opens on Monday; a team that wants to can start early.', w1Done),
  Screen('2.5', 'Behind: a step from last week', 'A late activity stays the big step, in amber, until it is done. Nothing is hidden or skipped for the team.', late),
  Screen('2.6', 'Release day', 'The road reached release day. The card says the song is out; the follow-up weeks stay on the road above it.', rel),
];

// ---------- the computer ----------
function Desktop(content) {
  return `<div class="fit w-full"><div class="w-[1320px] overflow-hidden rounded-xl border border-zinc-300 text-foreground shadow-2xl dark:border-zinc-800">
    <div class="flex h-10 items-center gap-3 border-b border-black/10 bg-zinc-200 px-4 dark:border-white/10 dark:bg-zinc-900"><span class="flex gap-1.5"><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span></span><div class="mx-auto flex h-6 w-[420px] items-center justify-center gap-1.5 rounded-md bg-white/70 text-[12px] text-zinc-500 dark:bg-zinc-800">${ic('lock', 'size-3')}studio.urganize.app</div></div>
    <div class="wall relative h-[860px] overflow-hidden">
      <div class="band grid h-[72px] grid-cols-[1fr_auto_1fr] items-center px-8"><div class="flex items-center gap-2">${Logo('h-[20px]')}<span class="rounded-full bg-primary/15 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-primary">Beta</span></div>
        <nav class="flex items-center gap-1">${['Home', 'Ask Chappi', 'Opportunities'].map((l) => `<span class="inline-flex h-11 items-center rounded-full px-3.5 text-sm font-medium ${l === 'Home' ? 'bg-foreground/10 text-foreground' : 'text-muted-foreground'}">${l}</span>`).join('')}</nav>
        <div class="flex items-center justify-end gap-2"><span class="grid h-10 w-10 place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground">${ic('search', 'size-[18px]')}</span>${Avatar('h-8 w-8 text-[11px]')}</div></div>
      <div class="mx-auto max-w-[1100px] px-8 pt-8">${content}</div></div></div></div>`;
}
const DScreen = (n, title, why, frame) =>
  `<figure class="flex w-full flex-col gap-3"><figcaption class="mx-auto w-full max-w-[1320px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${frame}</figure>`;
const deskTop = (sub, stats) => `<div class="flex items-end justify-between gap-6"><div><h2 class="font-display text-[30px] leading-tight">Sunday Light</h2><div class="mt-0.5 text-[14px] text-muted-foreground">${sub}</div></div>${Stats(stats, 'w-[440px]')}</div>`;
const Panel = (kicker, title, sub, body, foot) => Card(`<div class="p-6">
  <div class="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-primary">${ic('footprints', 'size-3.5')}${kicker}</div>
  <div class="mt-1.5 text-[24px] font-semibold leading-tight">${title}</div>${sub ? `<div class="mt-1 font-mono text-[12px] text-muted-foreground">${sub}</div>` : ''}
  <div class="mt-4">${body}</div><div class="mt-5 flex gap-2">${foot}</div>
  <div class="mt-5 flex items-center gap-1 rounded-full border border-ctrl/50 p-1.5"><span class="min-w-0 flex-1 truncate px-3 text-[15px] text-muted-foreground">Or ask Chappi, or talk</span><span class="grid h-9 w-9 place-items-center rounded-full text-muted-foreground">${ic('mic')}</span><span class="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">${ic('audio-waveform')}</span></div></div>`, 'border-primary/40');

const d1 = Desktop(`${deskTop('Single · Tolu Brine', fvStats1)}
  <div class="mt-6 flex gap-12">
    <div class="pathwin noscroll relative w-[400px] shrink-0 overflow-y-auto fade-top" style="height:660px"><div class="flex min-h-full flex-col justify-end pb-10 pt-4">${road(Divider('Your first visit', '0 of 4') + nodes(FV(['now', 'later', 'later', 'later'], { 0: 'About 1 min' }), { width: 400, bubble: 'Now' }) + Divider('Then, week by week') + Node(finish('Your release day'), 0))}</div></div>
    <div class="min-w-0 flex-1">${Panel('Step 1 of 4', 'Pick a release day', 'New music goes out on Fridays. Any day works.', Quick(1) + `<div class="mt-3">${Cal(19)}</div>`, Button('Fri 19 Mar: make the plan', { iconRight: 'arrow-right', cls: 'flex-1' }))}</div>
  </div>`);

const d2 = Desktop(`${deskTop('Single · out Fri 19 Mar', wkStats('72', 1))}
  <div class="mt-6 flex gap-12">
    <div class="pathwin noscroll relative w-[400px] shrink-0 overflow-y-auto fade-top" style="height:660px"><div class="flex min-h-full flex-col justify-end pb-10 pt-4">${road(Folded('Your first visit', '4 of 4') + Divider('This week', 'Mon 4 to Sun 10 Jan') + nodes(WEEK(['done', 'now', 'later', 'later']), { bubble: 'Now' }) + Divider('Next week') + Node({ t: '5 activities', state: 'later', s: 'From Mon 11 Jan' }, 0) + Node(finish('Fri 19 Mar'), 1))}</div></div>
    <div class="min-w-0 flex-1 pt-24">${Panel('This week · 2 of 4', 'Set rollout budget', 'Due Thu 7 Jan · you', `<p class="text-[15px] leading-relaxed text-muted-foreground">How much you can spend on this rollout, in Naira. The plan uses it to pick what to pay for.</p><div class="mt-3">${Input('₦250,000', 'Amount', 'wallet')}</div>`, Button('Save and mark done', { icon: 'check', cls: 'flex-1' }) + Button('Open in the plan', { v: 'ghost' }))}</div>
  </div>`);

const fD = [
  DScreen('3.1', 'Computer: first visit', 'The path on the left, the step already open on the right, so there is one button to press. The bubble says Now instead of Continue.', d1),
  DScreen('3.2', 'Computer: a week in', 'The same page with this week\u2019s activity open.', d2),
];

// ---------- the page around the screens ----------
const principles = [
  ['The job', 'First visit: a plan with a release day. On 27 Nov, of 16 new accounts, none had picked a day and only 2 had a plan. After that: bring the team back each week until release day.'],
  ['What a step is', 'Something you can finish today in one sitting. Recording or mixing is not a step. Nothing starts ticked; every tick is earned.'],
  ['Where it lives', 'At the top of Home, phone and computer, while the team has a rollout before its release day. It takes the place of the getting-started bar on Home and the "Your first steps" card on the rollout.'],
  ['Three ways to do a step', 'Tap it, type it to Chappi, or say it. Chappi asks before it changes anything, and the path ticks the same way whichever you use.'],
  ['Where the ticks come from', 'Nothing new is saved. Release date set; plan saved; an invite sent or a second person on the team; a plan activity done. The weeks are the plan\u2019s own dated activities.'],
];
const changed = [
  ['v3: the app’s own menu', 'Home and Ask Chappi on top with your picture, the Ask Chappi bar at the bottom, and the app’s round buttons. On a computer, the top bar with the pills.'],
  ['v3: choose any release day', 'The three suggested Fridays plus a calendar. Any day can be picked.'],
  ['v3: by voice or chat', 'Every step can be said or typed to Chappi (screens 1.3 and 2.3).'],
  ['v3: depth', 'The road runs up toward release day and steps grow as they come near.'],
  ['4 steps, then the weeks', 'v1 had 13 steps mixing sign-up, the song and the rollout. v2 has 4 short first-visit steps, then each week\u2019s activities.'],
  ['No free ticks', 'v1 opened with 5 of 13 done. v2 opens at 0 of 4.'],
  ['Off the path', 'The song checklist stays on the project page and "Who is this team for" stays on the trial sheet. Steps that tick on their own (a date passing) are gone.'],
  ['Calmer screen', 'Labels under each node instead of squeezed beside it, thin dividers instead of banners, one stat row.'],
];
const asks = [
  ['Does the path show only my activities, or the whole team\u2019s?', 'Mine is my pick: Continue should be something I can do. Teammates get their own path.'],
  ['Can a solo artist skip "Invite one person" for good?', 'Yes is my pick: a "Just me" choice that never asks again. Today Not now only waits until the next visit.'],
  ['Big activities like "Shoot the video": one step anyway?', 'Yes is my pick for now: Continue opens it in the plan. Splitting them is later work.'],
];
const list = (items) => `<ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">${items.map(([b, t]) => `<li class="flex gap-2"><span class="mt-1 text-emerald-600">${ic('check', 'size-4')}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${t}</span></li>`).join('')}</ul>`;

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>First rollout path mocks v3</title>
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
  --warn: 166 92 10; --ctrl: 127 122 115;
}
[data-theme="dark"] {
  --background: 13 18 14; --foreground: 245 240 230;
  --card: 24 29 25; --card-foreground: 245 240 230;
  --primary: 127 217 154; --primary-foreground: 13 18 14;
  --muted: 28 33 29; --muted-foreground: 214 211 203;
  --accent: 36 42 37; --accent-foreground: 245 240 230;
  --border: 48 55 49; --input: 110 111 105; --ring: 127 217 154;
  --warn: 240 185 92; --ctrl: 110 111 105;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display, h1, h2 { font-weight: 700 !important; letter-spacing: -0.02em; }
.font-mono { font-family: 'DM Mono', ui-monospace, monospace; }
[data-theme="light"] .app-wordmark { filter: invert(1); }
.wall { background: linear-gradient(rgba(245,240,230,.25), rgba(245,240,230,.58) 45%, rgba(245,240,230,.7)), url('day.webp') center/cover; }
[data-theme="dark"] .wall { background: linear-gradient(rgba(2,4,10,.36), rgba(2,4,10,.52)), url('night-sky.webp') center/cover; }
.band { background: rgb(var(--background) / .42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .band { background: rgba(6,9,10,.34); }
.glass { background: rgb(var(--card) / .6); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); box-shadow: 0 6px 16px rgba(26,22,17,.06); }
[data-theme="dark"] .glass { background: rgba(13,18,14,.5); }
.glass70 { background: rgb(var(--card) / .7); -webkit-backdrop-filter: blur(40px); backdrop-filter: blur(40px); }
.glass95 { background: rgb(var(--card) / .92); -webkit-backdrop-filter: blur(40px); backdrop-filter: blur(40px); }
.voice { background: rgb(var(--background) / .94); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); }
.orb { background: radial-gradient(circle at 35% 30%, rgb(var(--primary) / .95), rgb(var(--primary) / .45) 60%, rgb(var(--primary) / .1)); box-shadow: 0 0 0 10px rgb(var(--primary) / .12), 0 0 0 22px rgb(var(--primary) / .06), 0 12px 40px rgb(var(--primary) / .35); }
.sheet { background: rgb(var(--card) / .94); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); }
.node-done { box-shadow: inset 0 -4px 0 rgb(0 0 0 / .18); }
.node-now { box-shadow: inset 0 -5px 0 rgb(0 0 0 / .2), 0 8px 24px rgb(var(--primary) / .3); }
.ring-now { box-shadow: 0 0 0 3px rgb(var(--primary) / .35); background: rgb(var(--primary) / .12); }
.ring-warn { box-shadow: 0 0 0 3px rgb(var(--warn) / .45); background: rgb(var(--warn) / .14); }
.noscroll { scrollbar-width: none; overscroll-behavior: contain; } .noscroll::-webkit-scrollbar { display: none; }
.pn { transform-origin: 50% 50%; will-change: transform; }
.fade-top { -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px); mask-image: linear-gradient(to bottom, transparent 0, #000 14px); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v3 · 18 Dec 2026 · issue #1614</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">A new team's first steps, as a path</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Redone from first principles. The first visit gets a team to a plan with a release day in about 10 minutes. After that, the path is each week's activities, with release day as the finish line. Names, dates and numbers are made up.</p>

    <div class="mt-8 flex flex-wrap items-center gap-2 text-sm">
      ${[['First visit', '4 steps, about 10 min'], ['Week 1', 'The plan\u2019s activities'], ['Week 2 and on', 'One week at a time'], ['Release day', 'The finish line']].map(([t, s], i, a) => `<div class="rounded-lg border px-3 py-2 ${i === a.length - 1 ? 'border-emerald-600/40 bg-emerald-600/10' : 'border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900'}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="text-[12.5px] text-zinc-500">${s}</div></div>${i < a.length - 1 ? `<span class="text-zinc-400">${ic('arrow-right', 'size-4')}</span>` : ''}`).join('')}
    </div>

    <div class="mt-8 text-xs font-semibold uppercase tracking-wider text-zinc-500">The principles</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${principles.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What changed</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${changed.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 3', 'Phone: the first visit', 'Tolu signs up on Mon 4 Jan and adds a single, Sunday Light. Home opens on the path.', f1)}
  ${Flow('Part 2 of 3', 'Phone: every visit after', 'From the next visit to release day, the path is the week.', f2)}
  <section class="mx-auto mt-20 max-w-[1340px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Part 3 of 3</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">Home on a computer has room to open the step beside the path.</p></div><div class="flex flex-col gap-14">${fD.join('')}</div></section>

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    ${list([
      ['Measured (27 Nov, issue #1412)', 'of 16 new accounts from 3 to 26 Nov, none picked a release day and only 2 had a plan.'],
      ['Read in the code (18 Dec)', 'the Pick a release day sheet (three Fridays, the middle one picked, Make the plan), invites by email or link, and the single plan\u2019s first-week activities, word for word.'],
      ['Assumed', 'that the first visit takes about 10 minutes, and that a weekly path brings teams back more than today\u2019s Home. Neither is measured; the minutes on screen are estimates.'],
    ])}
  </section>

<script>
document.querySelectorAll('.pathwin').forEach(function(w){
  var f=w.querySelector('.node-now')||w.querySelector('.node-done');
  if(!f)return;
  var card=w.parentElement.querySelector('[data-card] ~ div');
  var floor=w.clientHeight-(card?card.offsetHeight+170:185);
  if(w.classList.contains('fade-tab')){var end=w.clientHeight-(card?card.offsetHeight+84:74),m='linear-gradient(to bottom, transparent 0, #000 14px, #000 '+(end-28)+'px, transparent '+end+'px)';w.style.webkitMaskImage=m;w.style.maskImage=m;}
  var wt=w.getBoundingClientRect().top, bottom=f.getBoundingClientRect().bottom-wt;
  w.scrollTop=Math.max(0,bottom-floor);
});
// Depth: the path recedes toward the top of the screen, like stepping stones
// going off toward the horizon. Higher on screen = further away: smaller,
// closer to the middle, packed tighter and fainter. Swiping brings steps toward you.
function depth(w){
  var H=w.clientHeight-60, st=w.scrollTop;
  [].forEach.call(w.querySelectorAll('[data-snap]'),function(e){
    var y=e.offsetTop-st+e.offsetHeight/2, d=Math.max(0,Math.min(1,y/H));
    var s=0.7+0.36*d, x=(+e.dataset.x||0)*(0.25+0.75*d), ty=(1-d)*(1-d)*56;
    e.style.transform='translate('+x+'px,'+ty+'px) scale('+s+')';
    e.style.opacity=(0.55+0.45*Math.min(1,d*1.3)).toFixed(3);
  });
}
document.querySelectorAll('.pathwin').forEach(function(w){
  depth(w);
  w.addEventListener('scroll',function(){requestAnimationFrame(function(){depth(w)})},{passive:true});
});
function fit(){document.querySelectorAll('.fit').forEach(function(f){var inner=f.firstElementChild,s=Math.min(1,f.clientWidth/1320);inner.style.transformOrigin='top left';inner.style.transform='scale('+s+')';inner.style.marginLeft=Math.max(0,(f.clientWidth-1320*s)/2)+'px';f.style.height=Math.ceil(inner.offsetHeight*s)+'px';});}
fit(); addEventListener('resize',fit);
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
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn','ctrl'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`);
fs.writeFileSync(path.join(__dirname, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
const inline = (name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(PUB, 'wallpapers', name)).toString('base64');
const cssWithPictures = css.replace(/url\((['"]?)day\.webp\1\)/g, `url('${inline('day.webp')}')`).replace(/url\((['"]?)night-sky\.webp\1\)/g, `url('${inline('night-sky.webp')}')`);
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${cssWithPictures}</style>`));
for (const f of ['src.html', 'in.css', 'out.css', 'tailwind.config.js']) fs.rmSync(path.join(__dirname, f), { force: true });
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
