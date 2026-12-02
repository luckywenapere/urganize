// Builds docs/mocks/trustpilot-reviews/mock.html from shadcn/ui (new-york) class strings,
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

const Card = (inner, cls = '') => `<div class="rounded-xl border border-border bg-card text-card-foreground shadow ${cls}">${inner}</div>`;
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
};
const Avatar = (i, size = 'h-7 w-7 text-[11px]') =>
  `<span class="relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${tones[i] || 'bg-muted text-muted-foreground'}">${i}</span>`;

const Input = (value, { placeholder = '', icon, cls = '', suffix = '' } = {}) =>
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-9 w-full items-center rounded-lg bg-muted p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ${i === active ? 'bg-background text-foreground shadow' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};

// ---------- app pieces ----------
function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 bg-background text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}<div class="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent"></div></div>
    ${bottom ? `<div class="shrink-0 border-t border-border bg-background/95 px-4 pb-6 pt-3 backdrop-blur">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}

const TopBar = (back, right = '') =>
  `<div class="flex h-11 items-center justify-between"><button class="${btnBase} ${btnV.ghost} h-10 -ml-2 px-2 text-muted-foreground">${ic('chevron-left')}${back}</button><div class="flex items-center gap-1">${right}</div></div>`;

const IconBtn = (name) => `<button class="${btnBase} ${btnV.ghost} h-10 w-10 text-muted-foreground">${ic(name)}</button>`;

const Cover = (seed, size = 'h-14 w-14', text = '') => {
  const g = {
    rain: 'from-sky-700 via-indigo-800 to-zinc-900',
    gbese: 'from-amber-600 via-rose-700 to-zinc-900',
    new: 'from-zinc-600 via-zinc-700 to-zinc-800',
    sun: 'from-orange-400 via-amber-600 to-rose-800',
  }[seed];
  return `<div class="relative ${size} shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${g} shadow-inner">${text ? `<span class="absolute inset-0 grid place-items-center text-white/80">${text}</span>` : ''}</div>`;
};

const Title = (cover, name, meta, badge = '') =>
  `<div class="mt-1 flex items-center gap-3.5">${cover}<div class="min-w-0 flex-1"><div class="flex items-center gap-2"><h2 class="truncate font-display text-[26px] leading-tight">${name}</h2></div><div class="mt-0.5 flex items-center gap-2 text-[13px] text-muted-foreground">${meta}${badge}</div></div></div>`;

// Stage stepper: a track with three nodes.
function Stepper(active, subs) {
  const names = ['Song', 'Release', 'Out'];
  const node = (i) => {
    const done = i < active, on = i === active;
    const dot = done
      ? `<span class="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span>`
      : on
        ? `<span class="grid h-6 w-6 place-items-center rounded-full border-2 border-primary bg-background"><span class="h-2 w-2 rounded-full bg-primary"></span></span>`
        : `<span class="h-6 w-6 rounded-full border-2 border-input bg-background"></span>`;
    return `<div class="relative z-10 flex flex-col items-center gap-1.5">${dot}<div class="text-center leading-tight"><div class="text-[13px] font-semibold ${on ? 'text-foreground' : done ? 'text-foreground' : 'text-muted-foreground'}">${names[i]}</div><div class="text-[11px] ${on ? 'text-primary' : 'text-muted-foreground'}">${subs[i]}</div></div></div>`;
  };
  const fill = active === 0 ? 0 : active === 1 ? 50 : 100;
  return `<div class="relative mt-5 flex justify-between px-3">
    <div class="absolute left-[34px] right-[34px] top-3 h-0.5 rounded bg-border"><div class="h-full rounded bg-primary" style="width:${fill}%"></div></div>
    ${node(0)}${node(1)}${node(2)}
  </div>`;
}

const TaskRow = ({ t, sub, who, done, date, first }) =>
  `<div class="flex items-center gap-3 py-2.5 ${first ? '' : 'border-t border-border'}">
    ${date || Checkbox(done)}
    <div class="min-w-0 flex-1"><div class="truncate text-[15px] ${done ? 'text-muted-foreground line-through decoration-muted-foreground/50' : ''}">${t}</div>${sub ? `<div class="truncate text-[12.5px] text-muted-foreground">${sub}</div>` : ''}</div>
    ${who ? Avatar(who) : ''}
  </div>`;

function Group(name, done, total, rows, { open = true } = {}) {
  const complete = done === total;
  return `<div class="border-t border-border first:border-t-0">
    <div class="flex items-center justify-between py-3">
      <div class="flex items-center gap-2 text-sm font-semibold">${complete ? `<span class="text-primary">${ic('circle-check', 'size-4')}</span>` : ''}${name}</div>
      <div class="flex items-center gap-2 text-[13px] text-muted-foreground"><span class="tabular-nums">${done}/${total}</span>${ic(open ? 'chevron-up' : 'chevron-down', 'size-4')}</div>
    </div>
    ${open ? `<div class="pb-2">${rows.map((r, i) => TaskRow({ ...r, first: i === 0 })).join('')}</div>` : ''}
  </div>`;
}

const DatePill = (d, m, tone = '') =>
  `<span class="flex w-10 shrink-0 flex-col items-center rounded-md py-1 ${tone === 'warn' ? 'bg-warn/15 text-warn' : tone === 'today' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}"><span class="text-[15px] font-semibold leading-none tabular-nums">${d}</span><span class="mt-0.5 text-[10px] font-medium uppercase tracking-wide ${tone ? '' : 'text-muted-foreground'}">${m}</span></span>`;

function Drawer(inner) {
  return `<div class="absolute inset-0 z-20 bg-black/50"></div>
  <div class="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[14px] border-t border-border bg-background px-4 pb-7">
    <div class="mx-auto mb-4 mt-3 h-1.5 w-12 rounded-full bg-muted"></div>${inner}</div>`;
}

const Kpi = (icon, value, label, cap = '') =>
  `<div class="rounded-xl border border-border bg-card p-3.5 shadow"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic(icon, 'size-3.5')}${label}</div><div class="mt-1.5 text-[26px] font-semibold leading-none tracking-tight tabular-nums">${value}</div>${cap ? `<div class="mt-1.5 text-[12px] text-muted-foreground">${cap}</div>` : ''}</div>`;

const BarRow = (label, pct, dot) =>
  `<div class="flex items-center gap-3 py-1.5 text-sm"><span class="flex w-[104px] items-center gap-2"><span class="h-2 w-2 rounded-full ${dot}"></span>${label}</span><div class="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full rounded-full bg-primary" style="width:${pct}%"></div></div><span class="w-9 text-right text-[12.5px] tabular-nums text-muted-foreground">${pct}%</span></div>`;

const Source = (t) => `<div class="mt-3 flex items-center gap-1.5 text-[12px] text-muted-foreground">${ic('info', 'size-3')}${t}</div>`;

const H = (t, cls = '') => `<h2 class="font-display text-[26px] leading-tight ${cls}">${t}</h2>`;
const Muted = (t, cls = '') => `<p class="text-[14px] leading-relaxed text-muted-foreground ${cls}">${t}</p>`;

const StepDots = (n, of) =>
  `<div class="flex items-center gap-1.5">${Array.from({ length: of }, (_, i) => `<span class="h-1.5 rounded-full ${i < n ? 'w-6 bg-primary' : 'w-1.5 bg-input'}"></span>`).join('')}</div>`;

const OptionCard = (icon, title, desc, on) =>
  `<div class="flex items-center gap-3 rounded-xl border p-3.5 ${on ? 'border-primary bg-primary/[.07] ring-1 ring-primary' : 'border-border bg-card shadow-sm'}">
    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}">${ic(icon, 'size-5')}</span>
    <div class="min-w-0 flex-1"><div class="text-[15px] font-semibold">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>
    <span class="grid h-[18px] w-[18px] place-items-center rounded-full border ${on ? 'border-primary' : 'border-input'}">${on ? '<span class="h-2.5 w-2.5 rounded-full bg-primary"></span>' : ''}</span>
  </div>`;

const Screen = (n, title, why, phone) =>
  `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${phone}</figure>`;

const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;

// ================= Trustpilot reviews (issue #1486) =================
const tpStars = (n = 5, size = 'h-5 w-5') =>
  `<span class="inline-flex gap-[2px]">${Array.from({ length: 5 }, (_, i) => `<span class="grid ${size} place-items-center ${i < Math.floor(n) ? 'bg-[#00b67a]' : i < n ? 'bg-gradient-to-r from-[#00b67a] from-50% to-[#dcdce6] to-50%' : 'bg-[#dcdce6]'} text-white">${ic('star', 'size-3 fill-white stroke-white')}</span>`).join('')}</span>`;
const tpMark = (cls = 'text-[13px]') => `<span class="inline-flex items-center gap-1 font-semibold ${cls}"><span class="text-[#00b67a]">${ic('star', 'size-4 fill-[#00b67a] stroke-[#00b67a]')}</span>Trustpilot</span>`;

const gMark = (cls = 'size-4') => `<svg class="${cls} shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>`;
const tpIcon = (cls = 'size-4') => `<span class="text-[#00b67a]">${ic('star', cls + ' fill-[#00b67a] stroke-[#00b67a]')}</span>`;

// Screen 1: the email, on a phone mail client.
const emailScreen = Phone(`
  ${TopBar('Inbox', IconBtn('archive') + IconBtn('ellipsis'))}
  <div class="mt-1 text-[19px] font-semibold leading-snug">How has Urganize been for you?</div>
  <div class="mt-3 flex items-center gap-2.5"><span class="grid h-9 w-9 place-items-center rounded-full bg-[#0d120e] text-[13px] font-bold text-[#7fd99a] ring-1 ring-border">U</span><div class="min-w-0 flex-1"><div class="text-[14px] font-medium">Urganize</div><div class="truncate text-[12.5px] text-muted-foreground">to Kemi · Fri 29 Jan</div></div></div>
  <div class="mt-4 rounded-xl border border-[#e4e9e5] bg-[#f6f8f6] p-3 text-[#33403a]">
    <div class="rounded-lg bg-white p-4 shadow-sm">
      <div class="text-[15px] font-bold tracking-tight text-[#0d120e]">urganize</div>
      <p class="mt-4 text-[14.5px] leading-relaxed">Hey Kemi,</p>
      <div class="mt-2 text-[19px] font-bold leading-snug text-[#0d120e]">Lagos Rain has been out a week.</div>
      <p class="mt-2 text-[14.5px] leading-relaxed">Other music teams want to know what Urganize is like to use. If you have two minutes, tell them in a review. Good or bad, we read every one.</p>
      <p class="mt-2 text-[14.5px] leading-relaxed">Pick whichever you use:</p>
      <div class="mt-3 flex flex-col gap-2">
        <span class="flex items-center justify-center gap-2 rounded-[10px] border border-[#cfd8d2] bg-white px-4 py-3 text-[15px] font-bold text-[#0d120e]">${gMark()}Review on Google</span>
        <span class="flex items-center justify-center gap-2 rounded-[10px] border border-[#cfd8d2] bg-white px-4 py-3 text-[15px] font-bold text-[#0d120e]">${tpIcon()}Review on Trustpilot</span>
      </div>
      <p class="mt-4 text-[12.5px] leading-relaxed text-[#6b7a72]">We ask every team once, after their first release is out. You won't get this email again.</p>
    </div>
    <div class="mt-3 text-center text-[11.5px] text-[#6b7a72]">Urganize Technologies Limited · Unsubscribe</div>
  </div>`);

// Screen 2: Home, the same ask as a quiet card.
const homeScreen = Phone(`
  <div class="flex h-11 items-center justify-between"><span class="font-display text-[22px]">Home</span><span class="flex items-center gap-1">${IconBtn('search')}${Avatar('KO')}</span></div>
  <div class="mt-2 text-[14px] text-muted-foreground">Good morning, Kemi. 2 things need you today.</div>
  <div class="mt-4">${Card(`<div class="px-4">${[
    [DatePill('29', 'Jan', 'today'), 'Share the Lagos Rain link again', 'Lagos Rain · Ayo Banks', 'AB'],
    [DatePill('30', 'Jan'), 'Send the playlist follow-ups', 'Lagos Rain · Ayo Banks', 'KO'],
  ].map(([d, t, s, w], i) => TaskRow({ date: d, t, sub: s, who: w, first: i === 0 })).join('')}</div>`)}</div>
  <div class="mt-4">${Card(`
    <div class="flex items-start gap-3 p-4">
      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">${ic('message-square-text', 'size-[18px]')}</span>
      <div class="min-w-0 flex-1">
        <div class="text-[15px] font-semibold leading-snug">How is Urganize working for you?</div>
        <div class="mt-1 text-[13px] leading-relaxed text-muted-foreground">Lagos Rain is out. Tell other music teams what it was like, good or bad. It takes two minutes.</div>
        <div class="mt-3 grid grid-cols-2 gap-2">${Button(gMark() + 'Google', { v: 'outline', cls: 'h-10' })}${Button(tpIcon() + 'Trustpilot', { v: 'outline', cls: 'h-10' })}</div>
        ${Button('Not now', { v: 'ghost', cls: 'mt-1 h-10 w-full text-muted-foreground' })}
      </div>
    </div>`)}</div>
  <div class="mt-5 text-sm font-semibold">Rollouts</div>
  <div class="mt-2">${Card(`<div class="flex items-center gap-3 p-4">${Cover('rain', 'h-11 w-11')}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">Lagos Rain</div><div class="text-[12.5px] text-muted-foreground">Out 22 Jan · 9 after-release tasks left</div></div>${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`)}</div>`);

// Screen 3: Settings, the link that is always there.
const settingsScreen = Phone(`
  ${TopBar('Settings')}
  <div class="font-display text-[26px] leading-tight">Help</div>
  <div class="mt-4">${Card(`<div class="px-4">${[
    ['book-open', 'Guides', 'How Urganize works', ''],
    ['mail', 'Email us', 'contact@urganize.app', ''],
    ['users', 'WhatsApp community', 'Ask other teams', ''],
    ['g', 'Review us on Google', 'Shows when people search for Urganize', 'on'],
    ['tp', 'Review us on Trustpilot', 'Shows on urganize.app', 'on'],
  ].map(([i, t, s, on], k) => `<div class="flex items-center gap-3 py-3.5 ${k ? 'border-t border-border' : ''}"><span class="grid h-9 w-9 place-items-center rounded-lg bg-muted text-muted-foreground">${i === 'g' ? gMark('size-[18px]') : i === 'tp' ? tpIcon('size-[18px]') : ic(i, 'size-[18px]')}</span><div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${t}</div><div class="text-[12.5px] text-muted-foreground">${s}</div></div>${ic(on ? 'external-link' : 'chevron-right', 'size-4 text-muted-foreground')}</div>`).join('')}</div>`)}</div>
  <div class="mt-4">${Alert('', 'Anyone can review us from here, any time. That keeps it fair: it is not only the people we pick.', { icon: 'info' })}</div>`);

// Screen 4: urganize.app, the score under the big quote.
const mk = {
  light: { bg: '#f7f4ee', surface: '#ffffff', text: '#171311', muted: '#5c544a', subtle: '#6d6459', border: '#ece4d8' },
  dark: { bg: '#0c0c0d', surface: '#171719', text: '#f4f2ee', muted: '#a9a7a2', subtle: '#a9a7a2', border: '#2a2a2d' },
};
const siteBlock = (t, state) => {
  const c = mk[t];
  const box = state === 'live'
    ? `<a class="mx-auto mt-10 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full border px-5 py-2.5" style="border-color:${c.border};background:${c.surface}"><span class="text-[15px] font-semibold" style="color:${c.text}">Excellent</span>${tpStars(4.5, 'h-[22px] w-[22px]')}<span class="text-[13px]" style="color:${c.muted}"><b style="color:${c.text}">4.6</b> out of 5 · 14 reviews</span><span style="color:${c.text}">${tpMark('text-[14px]')}</span></a>`
    : `<div class="mx-auto mt-10 max-w-[30rem] rounded-xl border border-dashed px-5 py-4 text-center text-[13px] leading-relaxed" style="border-color:${c.border};color:${c.subtle}">Nothing shows here until Trustpilot has 5 reviews.<br>Then the score appears, whatever it is.</div>`;
  return `<div class="overflow-hidden rounded-2xl border shadow-xl" style="background:${c.bg};border-color:${c.border}">
    <div class="flex items-center gap-1.5 border-b px-4 py-2.5" style="border-color:${c.border}"><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="ml-3 text-[12px]" style="color:${c.subtle}">urganize.app</span></div>
    <figure class="px-6 py-14 text-center sm:px-12">
      <p class="mx-auto max-w-[40rem] text-balance text-[22px] leading-[1.35] tracking-[-0.02em] sm:text-[28px]" style="color:${c.text}">“I open a release and see what’s done, what’s blocked and what’s due this week, without chasing anyone for an update. That’s a call I don’t have to make anymore.”</p>
      <figcaption class="mt-6 font-mono text-[11.5px] tracking-[0.18em]" style="color:${c.subtle}">TAMUNO-TEKENA AYAFA · A&amp;R</figcaption>
      <div class="text-center">${box}</div>
    </figure>
  </div>`;
};
const SiteFig = (n, title, why, state) =>
  `<figure class="flex w-[780px] max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>
  <div class="dark:hidden">${siteBlock('light', state)}</div><div class="hidden dark:block">${siteBlock('dark', state)}</div></figure>`;

const fA = [
  Screen(1, 'The email, 7 days after the first release', 'Sent once per team, only to the person who runs it (your call), a week after their first release is out. Google and Trustpilot get equal buttons.', emailScreen),
  Screen(2, 'The same ask on Home', 'Shows to everyone on the team at the same point. “Not now” hides it for good. Opening either review also hides it.', homeScreen),
  Screen(3, 'Always there in Help', 'Two rows in Settings, Help. Anyone can leave a review any time, so we never choose who gets asked.', settingsScreen),
];
const fB = [
  SiteFig(4, 'urganize.app: the score under the big quote', 'Trustpilot’s own small box, set to match the site’s light or dark look. Google stars stay on Google: they show when someone searches for Urganize. Numbers here are made up.', 'live'),
  SiteFig(5, 'Before we have 5 reviews', 'This box is for you only, as a note. On the live site nothing shows at all until the count reaches 5.', 'empty'),
];

const rules = [
  ['Everyone is asked, at the same point', 'Every team gets the same ask after its first release. We never ask only the happy ones.'],
  ['No reward for a review', 'No credits, discounts or free days. Google and Trustpilot both ban it.'],
  ['Plain, neutral words', '“Good or bad, we read every review.” No “if you love us”.'],
  ['The real score, or nothing', 'The site shows whatever Trustpilot says. We never pick which reviews to show.'],
];
const asks = [
  ['When:', '7 days after the first release is out (my pick), or on the day it’s out?'],
  ['The homepage score:', 'under the big quote (my pick), or in the footer only?'],
  ['Your two accounts:', 'a Trustpilot business account and a Google Business Profile, both as Urganize Technologies Limited with urganize.app. Send me the review link each one gives you.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Google and Trustpilot reviews</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root, [data-theme="light"] {
  --background: 247 243 236; --foreground: 26 22 17;
  --card: 252 250 246; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 247 243 236;
  --secondary: 236 231 222; --secondary-foreground: 26 22 17;
  --muted: 236 231 222; --muted-foreground: 98 93 85;
  --accent: 233 228 218; --accent-foreground: 26 22 17;
  --border: 226 220 209; --input: 207 200 187; --ring: 20 100 58;
  --warn: 166 98 10;
}
[data-theme="dark"] {
  --background: 12 16 13; --foreground: 245 240 230;
  --card: 20 25 21; --card-foreground: 245 240 230;
  --primary: 127 217 154; --primary-foreground: 12 16 13;
  --secondary: 30 36 31; --secondary-foreground: 245 240 230;
  --muted: 29 35 30; --muted-foreground: 160 160 151;
  --accent: 33 40 34; --accent-foreground: 245 240 230;
  --border: 36 43 37; --input: 55 62 56; --ring: 127 217 154;
  --warn: 240 182 92;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'Instrument Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
</style>
</head>
<body class="min-h-screen overflow-x-hidden bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mocks · 2 Dec 2026 · issue #1486</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">Google and Trustpilot reviews</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">One fair ask per team, after the first release is out, with a choice of Google or Trustpilot. Links anyone can use. Then the real Trustpilot score on urganize.app once there are 5 reviews. Names and numbers are made up.</p>
    <div class="mt-8 text-xs font-semibold uppercase tracking-wider text-zinc-500">The rules this follows (Google’s, Trustpilot’s, and ours)</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${rules.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 2', 'In the app: asking for a review', 'Kemi manages Ayo Banks. Their first release in Urganize, “Lagos Rain”, came out on Fri 22 Jan.', fA)}
  ${Flow('Part 2 of 2', 'On urganize.app: showing the score', 'One small Trustpilot box under the big customer quote. The quotes stay exactly as they are.', fB)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> nothing yet. Neither page is set up, and no one has been asked.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> Google Business Profile works for an online-only company (no shop front, address hidden). Google allows this for businesses that serve customers, but it may ask to verify by video.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the free plan gives 50 invites a month and 1 site box. Listing sites say so, but I couldn’t open Trustpilot’s own page to check. Our own link in the email and on Home does not use up invites.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> Trustpilot’s box can be made to match the site in light and dark. Its exact look is Trustpilot’s, not ours.</li>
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
fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"Young Serif"', 'Georgia', 'serif'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
