// Builds docs/mocks/creative-portal/mock.html (creative portal, issue 1507) from shadcn/ui (new-york) class strings,
// the app's tokens, lucide icons, and Tailwind compiled inline.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0, then: node build.js
const OUT = path.join(__dirname, 'mock.html');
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

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-9 px-4 py-2', sm: 'h-8 rounded-md px-3 text-xs', lg: 'h-11 rounded-md px-8 text-[15px]', icon: 'h-9 w-9' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;

const badgeV = {
  default: 'border-transparent bg-primary text-primary-foreground shadow',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  outline: 'text-foreground border-border',
  success: 'border-transparent bg-primary/15 text-primary',
  warn: 'border-transparent bg-warn/15 text-warn',
};
const Badge = (label, v = 'secondary', icon) =>
  `<span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${badgeV[v]}">${icon ? ic(icon, 'size-3') : ''}${label}</span>`;

// The app's card over the wallpaper: shadcn Card's shape with the 60% glass fill.
const Card = (inner, cls = '') => `<div class="glass-card rounded-xl text-card-foreground ${cls}">${inner}</div>`;
const CardHeader = (title, desc, right = '') =>
  `<div class="flex items-start justify-between gap-3 p-4 pb-2"><div class="flex flex-col gap-0.5"><div class="font-semibold leading-none tracking-tight">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>${right}</div>`;

const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;

const Progress = (pct, cls = '') =>
  `<div class="relative h-1.5 w-full overflow-hidden rounded-full bg-primary/15 ${cls}"><div class="h-full bg-primary" style="width:${pct}%"></div></div>`;

const Separator = (cls = '') => `<div class="h-px w-full shrink-0 bg-border ${cls}"></div>`;

const tones = {
  AB: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  KO: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  TV: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  DJ: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  TA: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
};
const Avatar = (i, size = 'h-7 w-7 text-[11px]') =>
  `<span class="relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${tones[i] || 'bg-muted text-muted-foreground'}">${i}</span>`;

const Input = (value, { placeholder = '', icon, cls = '', suffix = '' } = {}) =>
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-9 w-full items-center rounded-lg bg-muted p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ${i === active ? 'bg-background text-foreground shadow' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : v === 'danger' ? 'border-danger/40 bg-danger/[.08] [&_svg]:text-danger' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};



function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
    ${bottom ? `<div class="glass-bar shrink-0 border-t border-border px-4 pb-6 pt-3">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}


// ---------- form pieces ----------
const Radio = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-primary shadow"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span></span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-full border border-input shadow-sm"></span>`;

// A choice row: the whole row is the tap target (48px).
const Choice = (label, on, kind = 'radio', sub = '') =>
  `<label class="flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[15px] ${on ? 'border-primary bg-primary/[.10]' : 'border-input/60 bg-card/50'}">${kind === 'radio' ? Radio(on) : Checkbox(on)}<span class="flex-1"><span class="block">${label}</span>${sub ? `<span class="block text-[12.5px] text-muted-foreground">${sub}</span>` : ''}</span></label>`;

const Textarea = (value, placeholder, { rows = 3, cls = '' } = {}) =>
  `<div class="w-full rounded-md border border-input/60 bg-card/50 px-3 py-2 text-[15px] leading-relaxed shadow-sm ${cls}" style="min-height:${rows * 26 + 18}px"><span class="${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

const Q = (n, title, body, { required = false, hint = '', error = '' } = {}) =>
  `<fieldset class="glass-card flex flex-col gap-3 rounded-xl p-4 sm:p-5 ${error ? 'ring-1 ring-danger/70' : ''}">
    <legend class="float-left mb-3 flex w-full items-baseline gap-2 text-[16px] font-semibold leading-snug"><span class="font-mono text-[12px] text-muted-foreground">${n}</span><span>${title}${required ? ' <span class="text-danger" aria-hidden="true">*</span>' : ' <span class="font-normal text-muted-foreground">(optional)</span>'}</span></legend>
    ${hint ? `<div class="-mt-2 text-[13px] text-muted-foreground">${hint}</div>` : ''}
    ${body}
    ${error ? `<div class="flex items-center gap-1.5 text-[13px] font-medium text-danger">${ic('circle-alert', 'size-3.5')}${error}</div>` : ''}
  </fieldset>`;

// The real wordmark (apps/web/public/images/urganize-logo.png): cream, inverted on light like .app-wordmark.
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// ---------- creative portal pieces ----------
const naira = (n) => '₦' + n.toLocaleString('en-NG');
const FEE = 0.2; // the curator fee today (PITCH_PLATFORM_FEE_BPS = 2000)
const youGet = (n) => naira(Math.round(n * (1 - FEE)));

const TopBar = (title, { back = false, right = '' } = {}) =>
  `<div class="flex items-center justify-between gap-2 py-3">${back ? `<span class="grid h-11 w-11 -ml-2 place-items-center rounded-md">${ic('arrow-left', 'size-5')}</span>` : `<div class="px-1">${Logo()}</div>`}<div class="flex-1 ${back ? 'text-[15px] font-semibold' : ''}">${back ? title : ''}</div>${right}</div>`;

const TabBar = (active) => {
  const items = [['inbox', 'Requests'], ['briefcase', 'My jobs'], ['wallet', 'Earnings'], ['user', 'Profile']];
  return `<div class="grid grid-cols-4">${items.map(([i, t], k) => `<span class="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${k === active ? 'text-primary' : 'text-muted-foreground'}">${ic(i, 'size-5')}${t}</span>`).join('')}</div>`;
};

const KIND_ICON = { 'Cover art': 'palette', 'Content': 'clapperboard', 'PR': 'newspaper', 'Ads': 'megaphone', 'Video': 'video', 'Influencer': 'users' };

const RequestCard = ({ av, artist, title, kind, budget, due, seen = '', picked = false, mine = false }) =>
  Card(`<div class="flex flex-col gap-3 p-4 ${picked ? 'opacity-60' : ''}">
    <div class="flex items-center gap-2.5">${Avatar(av)}<div class="min-w-0 flex-1"><div class="truncate text-[13px] text-muted-foreground">${artist}</div></div>${Badge(kind, 'outline', KIND_ICON[kind])}</div>
    <div class="text-[15.5px] font-semibold leading-snug">${title}</div>
    <div class="flex items-end justify-between gap-3">
      <div><div class="font-display text-[20px] tabular-nums">${youGet(budget)}</div><div class="text-[12px] text-muted-foreground">You get, of ${naira(budget)}</div></div>
      <div class="text-right"><div class="font-mono text-[12.5px]">Due ${due}</div>${seen ? `<div class="text-[12px] text-muted-foreground">${seen}</div>` : ''}</div>
    </div>
    ${picked ? `<div class="flex items-center gap-1.5 text-[13px] text-muted-foreground">${ic('lock', 'size-3.5')}Picked by someone else</div>` : mine ? '' : Button('Look at it', { v: 'outline', s: 'lg', cls: 'w-full bg-card/50 px-4', iconRight: 'arrow-right' })}
  </div>`);

const KINDS = ['Cover art', 'Content', 'PR', 'Video', 'Ads', 'Influencer'];

// P1. Apply
const p1 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('')}
  <div class="px-1"><h1 class="font-display text-[26px] leading-tight">Work with music teams</h1><p class="mt-1 text-[14.5px] leading-relaxed text-muted-foreground">Teams post paid jobs for their releases. You pick the ones you want.</p></div>
  ${Card(`<div class="flex flex-col gap-3 p-4">${Label('What do you do?')}<div class="text-[12.5px] -mt-1.5 text-muted-foreground">Pick all that fit.</div>${ToggleGroup(KINDS, -1).replace(/border-input text-foreground shadow-sm">(Cover art|Content)</g, 'border-primary bg-primary/10 text-primary">$1<')}</div>`)}
  ${Card(`<div class="flex flex-col gap-3 p-4">${Label('Show us your work')}${Input('instagram.com/tolu.makes', { icon: 'link' })}${Label('Lowest job you take', 'mt-1')}${Input('40,000', { icon: 'banknote', suffix: '<span class="text-[13px] text-muted-foreground">₦</span>' })}</div>`)}
  ${Card(`<div class="flex flex-col gap-3 p-4">${Label('How we reach you')}${Input('+234 803 555 0199', { icon: 'phone' })}</div>`)}
</div>`, { bottom: Button('Send for review', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' }) });

// P1b. Sent
const p1b = Phone(`<div class="flex h-full flex-col">
  ${TopBar('')}
  <div class="flex flex-1 items-center"><div class="glass-card flex w-full flex-col items-center gap-4 rounded-xl px-5 py-8 text-center">
    <span class="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">${ic('clock', 'size-7')}</span>
    ${Badge('In review', 'warn')}
    <h2 class="font-display text-[26px] leading-tight">Thanks, Tolu</h2>
    <p class="text-[15px] leading-relaxed text-muted-foreground">We look at your work and reply on WhatsApp within 3 days. Once you are in, add your bank so we can pay you.</p>
    <div class="w-full rounded-lg bg-muted/60 p-3 text-left text-[13.5px]"><div class="flex justify-between"><span class="text-muted-foreground">You do</span><span>Cover art, Content</span></div><div class="mt-1 flex justify-between"><span class="text-muted-foreground">From</span><span class="tabular-nums">₦40,000</span></div></div>
  </div></div>
</div>`);

// P2. Requests list
const p2 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('', { right: `<span class="grid h-11 w-11 place-items-center">${ic('bell', 'size-5')}</span>` })}
  <div class="px-1"><h1 class="font-display text-[24px] leading-tight">Requests for you</h1><div class="text-[13px] text-muted-foreground">Cover art and Content · 3 open</div></div>
  ${RequestCard({ av: 'KO', artist: 'Kemi Olu · Lagos Rain', title: 'Cover art for a slow Afrobeats single, out 19 Dec', kind: 'Cover art', budget: 60000, due: '12 Dec', seen: 'Posted 2h ago' })}
  ${RequestCard({ av: 'DJ', artist: 'DJ Bayo · Owambe Season', title: '6 short videos for TikTok and Reels in release week', kind: 'Content', budget: 150000, due: '20 Dec', seen: 'Posted today' })}
  ${RequestCard({ av: 'TV', artist: 'Tems V. · Home', title: 'Lyric visual for the chorus', kind: 'Content', budget: 45000, due: '9 Dec', picked: true })}
</div>`, { bottom: TabBar(0) });

// P3. Request detail, pick it
const p3 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('Request', { back: true })}
  <div class="flex items-center gap-2.5 px-1">${Avatar('KO', 'h-10 w-10 text-[13px]')}<div><div class="text-[15px] font-semibold">Kemi Olu</div><div class="text-[13px] text-muted-foreground">Rainfall Music · Lagos Rain, out 19 Dec</div></div></div>
  ${Card(`<div class="flex flex-col gap-2 p-4"><div class="flex items-center gap-2">${Badge('Cover art', 'outline', 'palette')}<span class="font-mono text-[12.5px] text-muted-foreground">Due 12 Dec</span></div><div class="text-[16px] font-semibold leading-snug">Cover art for a slow Afrobeats single</div><p class="text-[14px] leading-relaxed text-muted-foreground">Rain at night in Lagos, warm colours, Kemi in it. We send 3 photos. Square 3000px, plus a 9:16 version for stories.</p><div class="flex items-center gap-1.5 text-[13px] text-primary">${ic('paperclip', 'size-3.5')}3 photos · listen to the song</div></div>`)}
  ${Card(`<div class="flex flex-col gap-2 p-4 text-[14px]"><div class="flex justify-between"><span class="text-muted-foreground">Team pays</span><span class="tabular-nums">₦60,000</span></div><div class="flex justify-between"><span class="text-muted-foreground">Urganize keeps 20%</span><span class="tabular-nums">−₦12,000</span></div>${Separator()}<div class="flex justify-between font-semibold"><span>You get</span><span class="font-display text-[18px] tabular-nums">₦48,000</span></div></div>`)}
  ${Alert('', 'The team pays before you start. We hold it and pay you when they approve your work, or 3 days after you deliver if they say nothing.', { icon: 'shield-check', v: 'success' })}
</div>`, { bottom: `<div class="flex gap-2">${Button('Pass', { v: 'outline', s: 'lg', cls: 'bg-card/50 px-5' })}${Button('Pick this job', { s: 'lg', cls: 'flex-1' })}</div>` });

// P4. Too late (error)
const p4 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('Request', { back: true })}
  ${Alert('Someone picked this first', 'Another creative picked this job a minute before you. It is off your list now.', { icon: 'circle-alert', v: 'warn' })}
  ${RequestCard({ av: 'TV', artist: 'Tems V. · Home', title: 'Lyric visual for the chorus', kind: 'Content', budget: 45000, due: '9 Dec', picked: true })}
  <div class="px-1 pt-2 text-[13px] font-semibold text-muted-foreground">Still open for you</div>
  ${RequestCard({ av: 'DJ', artist: 'DJ Bayo · Owambe Season', title: '6 short videos for TikTok and Reels in release week', kind: 'Content', budget: 150000, due: '20 Dec' })}
</div>`, { bottom: TabBar(0) });

// P5. Empty
const p5 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('')}
  <div class="px-1"><h1 class="font-display text-[24px] leading-tight">Requests for you</h1><div class="text-[13px] text-muted-foreground">Cover art and Content · 0 open</div></div>
  <div class="flex flex-1 items-center"><div class="glass-card flex w-full flex-col items-center gap-3 rounded-xl px-5 py-8 text-center">
    <span class="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">${ic('inbox', 'size-6')}</span>
    <div class="text-[17px] font-semibold">No open requests right now</div>
    <p class="text-[14px] leading-relaxed text-muted-foreground">We send you a WhatsApp message when a team posts a Cover art or Content job.</p>
    ${Button('Change what I do', { v: 'outline', s: 'lg', cls: 'mt-1 w-full bg-card/50' })}
  </div></div>
</div>`, { bottom: TabBar(0) });

// P6. Delivered and paid
const step = (t, s, state) => `<div class="flex gap-3"><span class="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${state === 'done' ? 'bg-primary text-primary-foreground' : state === 'now' ? 'border-2 border-primary' : 'border border-input'}">${state === 'done' ? ic('check', 'size-3.5') : ''}</span><div class="pb-2.5"><div class="text-[14px] font-medium">${t}</div><div class="font-mono text-[12px] text-muted-foreground">${s}</div></div></div>`;
const p6 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${TopBar('My job', { back: true })}
  ${Card(`<div class="flex flex-col items-center gap-2 p-5 text-center"><span class="grid h-12 w-12 place-items-center rounded-full bg-primary/15 text-primary">${ic('banknote', 'size-6')}</span><div class="font-display text-[30px] tabular-nums">₦48,000</div><div class="text-[14px] text-muted-foreground">Sent to GTBank ••42 · arrives today</div></div>`)}
  ${Card(`<div class="p-4"><div class="mb-3 text-[15px] font-semibold">Cover art · Lagos Rain</div>${step('You picked it', '3 Dec', 'done')}${step('Team paid ₦60,000', '3 Dec', 'done')}${step('You delivered 2 files', '8 Dec', 'done')}${step('Kemi approved it, paid to you', '8 Dec', 'done')}</div>`)}
  ${Alert('', 'Kemi said: “Perfect, thank you.” Good ratings bring you more requests.', { icon: 'star' })}
</div>`, { bottom: TabBar(1) });

// ---------- team side (desktop) ----------
const svcRow = (icon, t, s, right, on = false) => `<div class="flex items-center gap-3 rounded-lg border px-4 py-3 ${on ? 'border-primary bg-primary/[.07]' : 'border-input/60 bg-card/50'}"><span class="grid h-9 w-9 place-items-center rounded-md bg-muted">${ic(icon, 'size-4')}</span><div class="min-w-0 flex-1"><div class="text-[14px] font-semibold">${t}</div><div class="text-[12.5px] text-muted-foreground">${s}</div></div>${right}</div>`;

const desktopShell = (main, url) => `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
  <div class="glass-bar flex items-center justify-between border-b border-border px-6 py-3">${Logo()}<div class="flex items-center gap-2 text-[13px] text-muted-foreground">Rollouts ${ic('chevron-right', 'size-3.5')}<span class="font-medium text-foreground">Lagos Rain</span></div>${Avatar('KO')}</div>
  <div class="px-6 pt-4"><div class="max-w-[520px]">${Tabs(['Plan', 'Distribute', 'Services', 'Files'], 2)}</div></div>
  ${main}
</div>`;

const t1 = desktopShell(`<div class="grid gap-5 p-6 md:grid-cols-[1fr_1.25fr]">
  <div class="flex flex-col gap-2.5">
    <div class="px-1 text-[13px] font-semibold text-muted-foreground">Services for this rollout</div>
    ${svcRow('disc-3', 'Distribution', 'TRM · ready', Badge('Done', 'success', 'check'))}
    ${svcRow('list-music', 'Playlist pitching', '4 curators', Badge('2 replies', 'secondary'))}
    ${svcRow('megaphone', 'Marketing and PR', 'Hire a creative for this release', Badge('New', 'default'), true)}
    ${svcRow('link', 'Smart link', 'Altlink', Badge('Live', 'success'))}
  </div>
  ${Card(`${CardHeader('New request', 'Creatives who do this see it and can pick it.')}
    <div class="flex flex-col gap-4 p-4 pt-2">
      <div class="flex flex-col gap-2">${Label('What do you need?')}${ToggleGroup(KINDS, 0)}</div>
      <div class="flex flex-col gap-2">${Label('Tell them about it')}${Textarea('Rain at night in Lagos, warm colours, Kemi in it. We send 3 photos. Square 3000px, plus a 9:16 version for stories.', '', { rows: 3 })}</div>
      <div class="grid grid-cols-2 gap-3"><div class="flex flex-col gap-2">${Label('Budget')}${Input('60,000', { icon: 'banknote', suffix: '<span class="text-[13px] text-muted-foreground">₦</span>' })}</div><div class="flex flex-col gap-2">${Label('Needed by')}${Input('12 Dec', { icon: 'calendar' })}</div></div>
      <div class="flex items-center gap-2 text-[13px] text-primary">${ic('paperclip', 'size-3.5')}Attach 3 photos · song is added for you</div>
      ${Separator()}
      <div class="flex flex-wrap items-center justify-between gap-3"><span class="text-[13px] text-muted-foreground">14 cover art creatives will see it. You pay only when one picks it.</span>${Button('Post request', { s: 'lg', iconRight: 'send' })}</div>
    </div>`)}
</div>`, 'studio.urganize.app/dashboard/rollouts/lagos-rain/services');

const t2 = desktopShell(`<div class="grid gap-5 p-6 md:grid-cols-[1.25fr_1fr]">
  ${Card(`${CardHeader('Cover art · Lagos Rain', 'Posted 3 Dec · due 12 Dec', Badge('Delivered', 'warn', 'package-check'))}
    <div class="flex flex-col gap-4 p-4 pt-2">
      <div class="flex items-center gap-3 rounded-lg bg-muted/60 p-3">${Avatar('TA', 'h-10 w-10 text-[13px]')}<div class="flex-1"><div class="text-[14px] font-semibold">Tolu Adeyemi</div><div class="text-[12.5px] text-muted-foreground">Cover art · 12 jobs done · ${ic('star', 'size-3 inline -mt-0.5')} 4.9</div></div>${Button('Message', { v: 'outline', s: 'sm', icon: 'message-circle', cls: 'bg-card/50' })}</div>
      <div class="grid grid-cols-2 gap-3">${['lagos-rain-3000.png', 'lagos-rain-story.png'].map((f, i) => `<div class="overflow-hidden rounded-lg border border-border"><div class="aspect-square ${i ? 'bg-gradient-to-b from-indigo-900 via-amber-700 to-rose-900' : 'bg-gradient-to-br from-amber-600 via-rose-800 to-indigo-950'}"></div><div class="truncate px-2.5 py-1.5 font-mono text-[11.5px] text-muted-foreground">${f}</div></div>`).join('')}</div>
      <div class="flex flex-wrap justify-end gap-2">${Button('Ask for changes', { v: 'outline', s: 'lg', cls: 'bg-card/50' })}${Button('Approve and pay Tolu', { s: 'lg', icon: 'check' })}</div>
      <div class="text-right text-[12.5px] text-muted-foreground">If you say nothing, Tolu is paid on 11 Dec.</div>
    </div>`)}
  ${Card(`<div class="p-4"><div class="mb-3 text-[15px] font-semibold">Where it is</div>${step('Posted', '3 Dec, 09:10', 'done')}${step('Tolu picked it', '3 Dec, 11:42', 'done')}${step('You paid ₦60,000', '3 Dec, 11:50', 'done')}${step('Tolu delivered', '8 Dec, 16:05', 'done')}${step('You approve', 'waiting on you', 'now')}${step('Tolu is paid ₦48,000', '', '')}</div>`)}
</div>`, 'studio.urganize.app/dashboard/rollouts/lagos-rain/services/r-204');

const t1b = desktopShell(`<div class="p-6"><div class="mx-auto max-w-[560px]">${Card(`<div class="flex flex-col gap-4 p-5">
  <div class="flex items-center gap-3">${Avatar('TA', 'h-10 w-10 text-[13px]')}<div class="flex-1"><div class="text-[15px] font-semibold">Tolu Adeyemi picked your request</div><div class="text-[13px] text-muted-foreground">Cover art · 12 jobs done · 4.9 stars</div></div></div>
  <div class="flex flex-col gap-2 rounded-lg bg-muted/60 p-3.5 text-[14px]"><div class="flex justify-between"><span class="text-muted-foreground">Cover art for Lagos Rain</span><span class="tabular-nums">₦60,000</span></div><div class="text-[12.5px] text-muted-foreground">Tolu starts when you pay. We hold the money and pay Tolu only when you approve the work. Late or never delivered: you get it all back.</div></div>
  ${Alert('', 'Pay within 24 hours, or the request goes back to the list for others.', { icon: 'clock' })}
  <div class="flex flex-wrap justify-end gap-2">${Button('Let someone else', { v: 'outline', s: 'lg', cls: 'bg-card/50' })}${Button('Pay ₦60,000', { s: 'lg', icon: 'lock' })}</div>
</div>`)}</div></div>`, 'studio.urganize.app/dashboard/rollouts/lagos-rain/services/r-204');

const decisions = [
  ['Built on the curator portal', 'Same apply, review and approve path as curators (/curator/apply, Admin approves). A creative gets their own portal with Requests, My jobs, Earnings and Profile.'],
  ['Teams post requests, creatives pick', 'A team posts a job from the rollout’s Services tab (issue #1484), with a brief, a budget and a due date. Every approved creative who does that kind of work sees it. The first to pick it gets it.'],
  ['Paid automatically', 'The team pays through Paystack. Urganize keeps 20%, the same as curator pitches. The creative’s share goes to their bank with no one sending it by hand.'],
  ['Safe for both sides', 'The team pays before work starts, so the creative knows the money is real. The creative is paid on approval, so the team knows they get the work. Late or no work: the team gets it all back.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I write the plan for the build and show it to you first.'],
  ['When the creative is paid:', 'we hold the money and pay on approval, or 3 days after delivery if the team says nothing (recommended), or pay at once when the team pays, like curators?'],
  ['Our share:', '20%, the same as curators (recommended), or a different number?'],
  ['First kinds of work:', 'Cover art, Content, PR, Video, Ads, Influencer (recommended), or start with fewer?'],
  ['First to pick gets it (recommended),', 'or the team chooses from everyone who wants it?'],
];

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[52px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;
const H2 = (t) => `<h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${t}</h2>`;
const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Creative portal mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
__STYLE_PLACEHOLDER__
</head>
<body class="min-h-screen overflow-x-hidden bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 3 Dec 2026 · issue #1507</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Creative portal</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Designers, content creators, PR people and ad buyers join like curators do. Teams post paid requests for a release. Creatives pick the ones they want, deliver, and are paid automatically. Every name, price and date below is made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="${box}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    ${H2('The creative, on a phone: joining')}
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Apply', 'What they do, one link to their work, their lowest price, and a WhatsApp number. Same short form as curators.', p1, 'phone')}
      ${Screen('2. Sent', 'In review until you approve them in Admin. Bank details come after approval, not before.', p1b, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    ${H2('The creative, on a phone: picking and getting paid')}
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('3. Requests for you', 'Only the kinds of work they do. The big number is what they take home, not the budget.', p2, 'phone')}
      ${Screen('4. One request', 'The brief, the files, the money split line by line, and when they get paid. Pick or pass.', p3, 'phone')}
      ${Screen('5. Too late', 'Someone else picked it first. Said plainly, then the next open job.', p4, 'phone')}
      ${Screen('6. Nothing open', 'No dead end: we message them when a job fits.', p5, 'phone')}
      ${Screen('7. Paid', 'Approved and paid, with every step dated.', p6, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 flex max-w-[1040px] flex-col gap-14">
    <div>${H2('The team, on a computer')}
    ${Screen('8. Post a request from the Services tab', 'Marketing and PR sits beside Distribution and Pitching (issue #1484). Brief, budget, date. The song is attached for them.', t1)}</div>
    ${Screen('9. A creative picked it', 'The team sees who, and pays to start. Not paid in 24 hours: the job goes back on the list.', t1b)}
    ${Screen('10. Work delivered', 'Look at the files, then approve and pay, or ask for changes. Silence pays the creative after 3 days.', t2)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> curators apply at /curator/apply and you approve them in Admin; curator pitches pay through one Paystack split with Urganize keeping 20% (read from the code today). The Services tab is issue #1484, still a mock.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> holding the money until approval. Curator pitches never hold money; they pay the curator at once and refund on a missed reply. Holding needs Paystack payouts from our balance and a check that this is allowed for us. If not, we fall back to paying at once.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> 24 hours to pay, 3 days to approve, and the six kinds of work. All easy to change.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not in this mock:</b> the Admin approve screen (it reuses the curator one), ratings in detail, and changes back and forth.</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'dark');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;
const STYLE = `<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --warn: 166 98 10; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 127 217 154;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
/* The app's card over the wallpaper: 60% fill, blurred (globals.css, data-home-chat-box). */
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>`;
const htmlFull = html.replace('__STYLE_PLACEHOLDER__', STYLE);
fs.writeFileSync(path.join(__dirname, 'src.html'), htmlFull);
const cfg = `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = htmlFull.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Real app images, embedded so the mock works offline.
const PUB = path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(PUB, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, htmlFull.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
