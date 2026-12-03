// Builds docs/mocks/founder-crm/mock.html from shadcn/ui (new-york) class strings,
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

const Card = (inner, cls = '') => `<div class="rounded-xl border border-ctrl/40 glass text-card-foreground ${cls}">${inner}</div>`;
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
  `<div class="flex h-10 w-full items-center gap-2 rounded-full border border-ctrl/40 glass px-4 text-[15px] ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-10 w-full items-center rounded-full border border-ctrl/30 glass p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${i === active ? 'bg-card text-foreground shadow-[0_6px_16px_rgb(0_0_0/0.08)]' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};

// ---------- app pieces ----------
function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="wall relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="band flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-24">${content}</div>
    ${bottom ? `<div class="absolute inset-x-0 bottom-[84px] z-10 px-4">${bottom}</div>` : ''}
    <div class="glass70 absolute bottom-3 left-3 right-3 z-10 flex h-14 items-stretch gap-0.5 rounded-full border border-ctrl/40 px-1.5 py-1 shadow-lg">${[['layout-dashboard', 'Overview'], ['users', 'Teams'], ['contact-round', 'CRM'], ['mail', 'Emails'], ['ellipsis', 'More']].map(([i, l]) => `<span class="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-medium ${l === 'CRM' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}">${ic(i, 'size-[18px]')}${l}</span>`).join('')}</div>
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
  `<div class="rounded-xl border border-ctrl/40 glass p-3.5"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic(icon, 'size-3.5')}${label}</div><div class="mt-1.5 text-[26px] font-semibold leading-none tracking-tight tabular-nums">${value}</div>${cap ? `<div class="mt-1.5 text-[12px] text-muted-foreground">${cap}</div>` : ''}</div>`;

const BarRow = (label, pct, dot) =>
  `<div class="flex items-center gap-3 py-1.5 text-sm"><span class="flex w-[104px] items-center gap-2"><span class="h-2 w-2 rounded-full ${dot}"></span>${label}</span><div class="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full rounded-full bg-primary" style="width:${pct}%"></div></div><span class="w-9 text-right text-[12.5px] tabular-nums text-muted-foreground">${pct}%</span></div>`;

const Source = (t) => `<div class="mt-3 flex items-center gap-1.5 text-[12px] text-muted-foreground">${ic('info', 'size-3')}${t}</div>`;

const H = (t, cls = '') => `<h2 class="font-display text-[26px] leading-tight ${cls}">${t}</h2>`;
const Muted = (t, cls = '') => `<p class="text-[14px] leading-relaxed text-muted-foreground ${cls}">${t}</p>`;

const StepDots = (n, of) =>
  `<div class="flex items-center gap-1.5">${Array.from({ length: of }, (_, i) => `<span class="h-1.5 rounded-full ${i < n ? 'w-6 bg-primary' : 'w-1.5 bg-input'}"></span>`).join('')}</div>`;

const OptionCard = (icon, title, desc, on) =>
  `<div class="flex items-center gap-3 rounded-xl border p-3.5 ${on ? 'border-primary bg-primary/[.07] ring-1 ring-primary' : 'border-ctrl/40 glass'}">
    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}">${ic(icon, 'size-5')}</span>
    <div class="min-w-0 flex-1"><div class="text-[15px] font-semibold">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>
    <span class="grid h-[18px] w-[18px] place-items-center rounded-full border ${on ? 'border-primary' : 'border-input'}">${on ? '<span class="h-2.5 w-2.5 rounded-full bg-primary"></span>' : ''}</span>
  </div>`;

const Screen = (n, title, why, phone) =>
  `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${phone}</figure>`;

const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1340px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;

// ================= CRM pieces =================
const tone = {
  green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  zinc: 'bg-muted text-muted-foreground',
};
const Av = (i, t = 'zinc', size = 'h-8 w-8 text-[12px]') =>
  `<span class="flex ${size} shrink-0 items-center justify-center rounded-full font-semibold ${tone[t]}">${i}</span>`;

const kindTone = { Lead: 'sky', Investor: 'violet', Partner: 'amber', Press: 'rose' };
const Kind = (k) => `<span class="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${tone[kindTone[k] || 'zinc']}">${k}</span>`;

// ---- desktop frame ----
function Desktop(content, { url = 'studio.urganize.app/admin/crm', nav = 'CRM' } = {}) {
  const groups = [['', [['layout-dashboard', 'Overview'], ['users', 'Teams'], ['contact-round', 'CRM'], ['mail', 'Emails']]], ['Numbers', [['trophy', 'Scoreboard'], ['chart-line', 'Metrics'], ['route', 'Onboarding']]], ['Operations', [['inbox', 'Waitlist'], ['bug', 'Reports'], ['ellipsis', 'More']]]];
  return `<div class="w-full overflow-x-auto"><div class="mx-auto w-[1320px] overflow-hidden rounded-xl border border-zinc-300 text-foreground shadow-2xl dark:border-zinc-800">
    <div class="flex h-10 items-center gap-3 border-b border-black/10 bg-zinc-200 px-4 dark:border-white/10 dark:bg-zinc-900"><span class="flex gap-1.5"><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span><span class="h-3 w-3 rounded-full bg-zinc-400/60"></span></span><div class="mx-auto flex h-6 w-[420px] items-center justify-center gap-1.5 rounded-md bg-white/70 text-[12px] text-zinc-500 dark:bg-zinc-800">${ic('lock', 'size-3')}${url}</div></div>
    <div class="wall relative flex gap-8 px-6 pb-8 pt-8">
      <aside class="w-52 shrink-0"><div class="mb-4 flex items-center gap-2 px-3 text-[17px] font-bold tracking-tight">Admin</div>${groups.map(([g, items]) => `<div class="mt-3">${g ? `<div class="px-3 pb-1 text-xs font-semibold text-muted-foreground">${g}</div>` : ''}<div class="flex flex-col gap-0.5">${items.map(([i, l]) => `<span class="flex h-9 items-center gap-2 rounded-lg px-3 text-sm ${l === nav ? 'glass font-medium text-foreground' : 'text-muted-foreground'}">${ic(i, 'size-4')}${l}</span>`).join('')}</div></div>`).join('')}</aside>
      <div class="min-w-0 flex-1">${content}</div></div></div></div>`;
}
const DScreen = (n, title, why, frame) =>
  `<figure class="flex w-full flex-col gap-3"><figcaption class="mx-auto w-full max-w-[1320px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${frame}</figure>`;

// ---- the team (made up) ----
const team = { OW: ['OW', 'green', 'Oyin'], TO: ['TO', 'amber', 'Tobi'], KE: ['KE', 'violet', 'Kemi'] };
const Who = (k, size = 'h-6 w-6 text-[10px]') => Av(team[k][0], team[k][1], size);
const Stack = (keys) => `<div class="flex -space-x-1">${keys.map((k) => `<span class="rounded-full ring-2 ring-background">${Who(k, 'h-7 w-7 text-[10px]')}</span>`).join('')}</div>`;

const Field = (icon, k, v) => `<div class="flex gap-2 py-1 text-[13px]"><span class="mt-0.5 text-muted-foreground">${ic(icon, 'size-3.5')}</span><span class="w-[80px] shrink-0 text-muted-foreground">${k}</span><span class="min-w-0 flex-1 font-medium">${v}</span></div>`;

// ---- phone pieces: the CRM inside the app ----
const CrmHead = (tab) => `<div class="flex h-11 items-center justify-between"><span class="font-display text-[24px] leading-none">CRM</span><div class="flex items-center gap-2">${Stack(['OW', 'TO', 'KE'])}${IconBtn('search')}</div></div>
  <div class="mt-2">${Tabs(['Today', 'People', 'Notes'], tab)}</div>`;

// The one box: write, paste or ask.
const NoteBox = (text, { focused = false, button = 'Save note', pasted = '' } = {}) => `<div class="rounded-2xl border ${focused ? 'border-ring ring-1 ring-ring' : 'border-ctrl/40'} glass p-3">
  <div class="min-h-[64px] text-[15px] leading-snug ${text ? '' : 'text-muted-foreground'}">${text || 'Write a note, paste a chat, or ask a question'}</div>${pasted}
  <div class="mt-3 flex items-center justify-between"><div class="flex items-center gap-1 text-muted-foreground">${IconBtn('clipboard-paste')}${IconBtn('at-sign')}</div>${Button(button, { s: 'sm', icon: button === 'Ask' ? 'search' : 'arrow-up' })}</div></div>`;

const Saved = (title, fields, by = 'OW', foot = '') => Card(`<div class="p-3.5"><div class="flex items-center justify-between"><div class="flex items-center gap-1.5 text-[15px] font-semibold">${ic('circle-check', 'size-4 text-primary')}${title}</div><span class="text-[13px] font-medium text-primary">Undo</span></div>
  <div class="mt-2 rounded-lg border border-border bg-background/60 px-2.5 py-1.5">${fields.join('')}</div>
  <div class="mt-2.5 flex items-center justify-between text-[12.5px] text-muted-foreground"><span class="flex items-center gap-1.5">${Who(by, 'h-5 w-5 text-[9px]')}Added by ${team[by][2]} · just now</span><span class="font-medium text-foreground">Fix</span></div>${foot}</div>`);

const Pasted = (lines) => `<div class="mt-2 max-h-[120px] overflow-hidden rounded-lg border border-dashed border-input bg-background/60 p-2.5 text-[12.5px] leading-relaxed text-muted-foreground">${lines.map((l) => `<div>${l}</div>`).join('')}</div>`;

const SrcIcon = { typed: 'pencil-line', pasted: 'clipboard-paste', app: 'sparkles' };

// ================= FLOW 1: on a phone =================
const f1 = [
  Screen(1, 'Write it down', 'Open CRM and type it the way you would text a friend. To talk instead, use your phone keyboard’s mic. No new app, no extra cost.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('Met Seyi Martins at the Eko showcase. Manages 3 artists, runs it all on spreadsheets. Wants a demo next Tuesday 11am. seyi@northsidemusic.ng', { focused: true })}</div>
    <div class="mt-5 text-sm font-semibold">Today</div>
    <div class="mt-2">${Card(`<div class="px-4">${[['Send October numbers to Kola', '5 days late', true, 'OW'], ['Check in with Tunde Bakare', 'Trial day 1', false, 'TO']].map(([t, s, late, w], i) => `<div class="flex items-center gap-3 py-3 ${i ? 'border-t border-border' : ''}">${Checkbox(false)}<div class="min-w-0 flex-1"><div class="truncate text-[15px]">${t}</div><div class="text-[12.5px] ${late ? 'font-medium text-warn' : 'text-muted-foreground'}">${s}</div></div>${Who(w)}</div>`).join('')}</div>`)}</div>`)),

  Screen(2, 'It files itself', 'It finds the person, the company, the stage and the next date, and shows what it saved. Undo or Fix if it got something wrong.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('')}</div>
    <div class="mt-3">${Saved('Saved, new person', [
      Field('user', 'Person', 'Seyi Martins'),
      Field('building-2', 'Company', 'Northside Music'),
      Field('tag', 'Kind', `${Kind('Lead')} <span class="text-muted-foreground">manager, 3 artists</span>`),
      Field('flag', 'Stage', 'Demo booked'),
      Field('calendar', 'Next', 'Demo, Tue 8 Dec, 11:00'),
      Field('user-round-check', 'Looks after', 'You'),
    ])}</div>`)),

  Screen(3, 'Paste a chat or an email', 'Copy a WhatsApp chat or an email and paste it in. It pulls out the people and what was agreed. Tick what to keep.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('Investor. Wants a call after 50 paying teams.', { focused: true, button: 'Sort it', pasted: Pasted(['[1/12, 14:02] Femi Lawal: Good to meet you at the Lagos event…', '[1/12, 14:05] Femi Lawal: Once you are past 50 paying teams I’d like a proper call', '[1/12, 14:20] You: Will do. I’ll send numbers in 2 weeks']) })}</div>
    <div class="mt-3">${Card(`<div class="p-3.5"><div class="flex items-center justify-between text-[15px] font-semibold"><span>Found 3 things to save</span><span class="text-[12.5px] font-normal text-muted-foreground">from 3 messages</span></div>
      <div class="mt-2 flex flex-col">${[['Femi Lawal', `${Kind('Investor')} <span class="text-muted-foreground">Talking</span>`, true], ['Follow up with numbers', 'Tue 15 Dec · you', true], ['Note: met at the Lagos event', 'Saved to his history', true]].map(([t, s, on], i) => `<div class="flex items-center gap-3 py-2.5 ${i ? 'border-t border-border' : ''}">${Checkbox(on)}<div class="min-w-0 flex-1"><div class="text-[14.5px] font-medium">${t}</div><div class="text-[12.5px] text-muted-foreground">${s}</div></div></div>`).join('')}</div></div>`)}</div>`, {
    bottom: Button('Save 3 things', { s: 'lg', cls: 'w-full', icon: 'check' }),
  })),

  Screen(4, 'Not sure? It asks', 'It never guesses who you mean. Pick one and it saves.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('Tunde said yes to the trial')}</div>
    <div class="mt-4 text-[15px] font-semibold">Which Tunde?</div>
    <div class="mt-2 flex flex-col gap-2">
      ${OptionCard('building-2', 'Tunde Bakare', 'Bright Lane Records · Talking · Tobi', true)}
      ${OptionCard('mic-vocal', 'Tunde Ojo', 'Artist · New · met 12 Nov')}
      ${OptionCard('user-plus', 'Someone new', '')}
    </div>`, { bottom: Button('Move Tunde Bakare to Trial', { s: 'lg', cls: 'w-full' }) })),

  Screen(5, 'Ask it anything', 'Same box. It answers from the team’s notes only, and says when it doesn’t know.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('What did Seyi say last time?', { button: 'Ask' })}</div>
    <div class="mt-3">${Card(`<div class="p-3.5"><div class="flex items-center gap-2.5">${Av('SM', 'sky')}<div><div class="text-[15px] font-semibold">Seyi Martins</div><div class="text-[12.5px] text-muted-foreground">Northside Music · Demo booked</div></div></div>
      <div class="mt-3 flex flex-col gap-2.5 text-[14px] leading-snug"><div><span class="text-muted-foreground">8 Dec, demo · Tobi:</span> liked the plan builder. Worried his artists won’t log in. Asked about a phone app.</div><div><span class="text-muted-foreground">2 Dec, showcase · you:</span> 3 artists, all on spreadsheets.</div></div>
      <div class="mt-3 rounded-lg bg-muted px-3 py-2 text-[13.5px]"><b>Next:</b> send the Android link, Thu 10 Dec · Tobi</div>
      <div class="mt-2.5 text-[11.5px] text-muted-foreground">Written by AI from 3 notes</div></div>`)}</div>`, {
    bottom: Button('Open Seyi’s page', { v: 'outline', s: 'lg', cls: 'w-full', iconRight: 'arrow-right' }),
  })),

  Screen(6, 'Today, for each of you', 'Your follow-ups first, then the team’s. A free phone notification at 8am if you have any due.', Phone(`
    <div class="absolute inset-x-3 top-12 z-20 rounded-2xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur"><div class="flex items-center gap-2 text-[12px] text-muted-foreground"><span class="grid h-5 w-5 place-items-center rounded-md bg-primary font-display text-[11px] text-primary-foreground">U</span>Urganize<span class="ml-auto">08:00</span></div><div class="mt-1 text-[14px] font-semibold">3 follow-ups today</div><div class="text-[13px] text-muted-foreground">Seyi’s demo at 11:00, and 2 more</div></div>
    ${CrmHead(0)}
    <div class="mt-4 flex items-center justify-between text-sm font-semibold"><span>Yours</span><span class="text-[12.5px] font-normal text-muted-foreground">3</span></div>
    <div class="mt-2">${Card(`<div class="px-4">${[['Demo with Seyi Martins', '11:00', ''], ['Send October numbers to Kola', '5 days late', 'warn'], ['Follow up with Femi Lawal', 'Today', '']].map(([t, s, w], i) => `<div class="flex items-center gap-3 py-3 ${i ? 'border-t border-border' : ''}">${Checkbox(i === 1)}<div class="min-w-0 flex-1"><div class="truncate text-[15px] ${i === 1 ? 'text-muted-foreground line-through decoration-muted-foreground/50' : ''}">${t}</div><div class="text-[12.5px] ${w ? 'font-medium text-warn' : 'text-muted-foreground'}">${s}</div></div><span class="text-[13px] font-medium text-muted-foreground">Move</span></div>`).join('')}</div>`)}</div>
    <div class="mt-5 flex items-center justify-between text-sm font-semibold"><span>The team</span><span class="text-[12.5px] font-normal text-muted-foreground">2</span></div>
    <div class="mt-2">${Card(`<div class="px-4">${[['Check in with Tunde Bakare', 'Trial day 1', 'TO'], ['Call Ada Nwosu', '19 days quiet', 'KE']].map(([t, s, w], i) => `<div class="flex items-center gap-3 py-3 ${i ? 'border-t border-border' : ''}">${Who(w, 'h-7 w-7 text-[10px]')}<div class="min-w-0 flex-1"><div class="truncate text-[15px]">${t}</div><div class="text-[12.5px] text-muted-foreground">${team[w][2]} · ${s}</div></div></div>`).join('')}</div>`)}</div>`)),
  Screen(7, 'Hand it to a teammate', 'Type @ and a name. The follow-up becomes theirs and they get a phone notification.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('<span class="rounded bg-primary/15 px-1 font-medium text-primary">@Tobi</span> call Seyi on Thursday about the Android app. He’s the one who asked.', { focused: true })}</div>
    <div class="mt-3">${Saved('Handed to Tobi', [
      Field('user', 'Person', 'Seyi Martins'),
      Field('calendar', 'Next', 'Call about the Android app, Thu 10 Dec'),
      Field('user-round-check', 'Whose', 'Tobi'),
    ], 'OW', `<div class="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic('bell', 'size-3.5')}Tobi was notified</div>`)}</div>`)),

  Screen(8, 'Find anyone', 'People, as a list. Search names, companies and notes. Filter by kind, stage or who looks after them. People going quiet sit at the top.', Phone(`
    ${CrmHead(1)}
    <div class="mt-3">${Input('', { placeholder: 'Search people, companies, notes', icon: 'search' })}</div>
    <div class="mt-3 flex gap-2 overflow-hidden">${['Leads', 'Any stage', 'Anyone'].map((t, i) => `<span class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-[13px] font-medium ${i === 0 ? 'border-primary bg-primary/10 text-primary' : 'border-input'}">${t}${ic('chevron-down', 'size-3.5')}</span>`).join('')}</div>
    <div class="mt-4 flex items-center justify-between text-sm font-semibold"><span class="flex items-center gap-1.5 text-warn">${ic('clock-alert', 'size-4')}Going quiet</span><span class="text-[12.5px] font-normal text-muted-foreground">No note in 14 days</span></div>
    <div class="mt-2">${Card(`<div class="px-4">${[['AN', 'sky', 'Ada Nwosu', 'Kora Sound · Talking', '19 days', 'KE'], ['CO', 'sky', 'Chidi Obi', 'Obi & Co · Talking', '15 days', 'TO']].map(([i, t, n, s, d, w], k) => `<div class="flex items-center gap-3 py-2.5 ${k ? 'border-t border-border' : ''}">${Av(i, t)}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium">${n}</div><div class="truncate text-[12.5px] text-muted-foreground">${s}</div></div><span class="text-[12.5px] font-medium text-warn">${d}</span>${Who(w)}</div>`).join('')}</div>`)}</div>
    <div class="mt-4 text-sm font-semibold">Everyone else <span class="font-normal text-muted-foreground">· 24</span></div>
    <div class="mt-2">${Card(`<div class="px-4">${[['SM', 'sky', 'Seyi Martins', 'Northside Music · Demo booked', '1 day', 'OW'], ['TB', 'sky', 'Tunde Bakare', 'Bright Lane Records · Trial', '2 days', 'TO'], ['MB', 'sky', 'Musa Bello', 'Arewa Beats · Paying', '4 days', 'OW']].map(([i, t, n, s, d, w], k) => `<div class="flex items-center gap-3 py-2.5 ${k ? 'border-t border-border' : ''}">${Av(i, t)}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium">${n}</div><div class="truncate text-[12.5px] text-muted-foreground">${s}</div></div><span class="text-[12.5px] text-muted-foreground">${d}</span>${Who(w)}</div>`).join('')}</div>`)}</div>`)),
];

// ================= FLOW 2: on a computer =================
const Col = (name, n, cards) => `<div class="flex min-w-0 flex-1 flex-col gap-2"><div class="flex items-center justify-between px-0.5 text-[13px] font-semibold">${name}<span class="tabular-nums text-muted-foreground">${n}</span></div>${cards.map(([nm, co, who, next, late]) => `<div class="rounded-lg border border-ctrl/40 glass p-2.5"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="truncate text-[13.5px] font-medium">${nm}</div><div class="truncate text-[12px] text-muted-foreground">${co}</div></div>${Who(who, 'h-5 w-5 text-[9px]')}</div><div class="mt-2 truncate text-[12px] ${late ? 'font-medium text-warn' : 'text-muted-foreground'}">${next}</div></div>`).join('')}</div>`;

const DeskBox = `<div class="flex items-center gap-3 rounded-2xl border border-ctrl/40 glass p-2 pl-4"><span class="text-muted-foreground">${ic('sparkles')}</span><span class="flex-1 text-[15px] text-muted-foreground">Write a note, paste a chat or an email, or ask a question</span>${Button('', { v: 'ghost', s: 'icon', icon: 'clipboard-paste' })}${Button('Save note', { icon: 'arrow-up' })}</div>`;

const crmHome = `
  <div class="flex items-end justify-between gap-4">
    <div><h1 class="font-display text-[28px] leading-tight">CRM</h1><div class="mt-1 flex items-center gap-2 text-[13px] text-muted-foreground">${Stack(['OW', 'TO', 'KE'])}<span>Oyin, Tobi and Kemi use this</span></div></div>
    <div class="flex items-center gap-2">${Input('', { placeholder: 'Search people and notes', icon: 'search', cls: 'h-9 w-[260px] text-sm' })}</div>
  </div>
  <div class="mt-5">${DeskBox}</div>
  <div class="mt-5 grid grid-cols-5 gap-3">${[['calendar-check', '5', 'Due today'], ['alarm-clock', '1', 'Late'], ['messages-square', '14', 'Talking'], ['presentation', '2', 'Demos this week'], ['badge-check', '4', 'Leads now paying']].map(([i, v, l]) => Kpi(i, v, l)).join('')}</div>
  <div class="mt-5 grid grid-cols-[minmax(0,1fr)_300px] gap-5">
    <div>
      <div class="flex items-center justify-between gap-3"><div class="w-[400px]">${Tabs(['All', 'Leads', 'Investors', 'Partners', 'Press'], 1)}</div><div class="w-[180px]">${Tabs(['Everyone', 'Mine'], 0)}</div></div>
      <div class="mt-3 flex gap-2.5">
        ${Col('New', 6, [['Dayo', 'Bright Lane Records', 'OW', 'Waiting on intro'], ['Tunde Ojo', 'Artist', 'KE', 'No date']])}
        ${Col('Talking', 8, [['Ada Nwosu', 'Kora Sound', 'KE', '19 days quiet', true], ['Chidi Obi', 'Obi & Co', 'TO', 'Thu 10 Dec']])}
        ${Col('Demo booked', 3, [['Seyi Martins', 'Northside Music', 'OW', 'Today 11:00']])}
        ${Col('Trial', 4, [['Tunde Bakare', 'Bright Lane Records', 'TO', 'Today, trial day 1'], ['Ife Daniels', 'Self managed', 'KE', 'Ends Fri']])}
        ${Col('Paying', 4, [['Musa Bello', 'Arewa Beats', 'OW', 'Pro, since Oct']])}
      </div>
      <div class="mt-3 text-[12.5px] text-muted-foreground">Drag a card to change its stage. Investors have their own stages.</div>
    </div>
    <div class="flex flex-col gap-4">
      ${Card(`${CardHeader('Today', 'Yours first')}<div class="px-4 pb-3">${[['Demo with Seyi Martins', '11:00', false, 'OW'], ['Send October numbers to Kola', '5 days late', true, 'OW'], ['Check in with Tunde Bakare', 'Trial day 1', false, 'TO']].map(([t, s, late, w], i) => `<div class="flex items-center gap-3 py-2 ${i ? 'border-t border-border' : ''}">${Checkbox(false)}<div class="min-w-0 flex-1"><div class="truncate text-[14px]">${t}</div><div class="text-[12px] ${late ? 'font-medium text-warn' : 'text-muted-foreground'}">${s}</div></div>${Who(w)}</div>`).join('')}</div>`)}
      ${Card(`${CardHeader('Just added', 'By the team', Badge('1 to check', 'warn'))}<div class="px-4 pb-3">${[['TO', 'Seyi Martins', 'Demo went well', '14:05'], ['OW', 'Femi Lawal', 'Pasted chat, investor', '13:10'], ['KE', 'Ife Daniels', 'Started a trial', '10:42']].map(([w, t, s, time], n) => `<div class="flex items-center gap-3 py-2 ${n ? 'border-t border-border' : ''}">${Who(w, 'h-7 w-7 text-[10px]')}<div class="min-w-0 flex-1"><div class="truncate text-[14px] font-medium">${t}</div><div class="truncate text-[12px] text-muted-foreground">${team[w][2]} · ${s}</div></div><div class="flex flex-col items-end gap-0.5"><span class="text-[11.5px] text-muted-foreground">${time}</span><span class="text-[12px] font-medium text-primary">Undo</span></div></div>`).join('')}</div>`)}
    </div>
  </div>`;

const TL = (src, date, body, who) => `<div class="relative flex gap-3 pb-5"><span class="z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground">${ic(SrcIcon[src], 'size-3.5')}</span><div class="min-w-0 flex-1 pt-0.5"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${date}${who ? ` · ${team[who][2]}` : ' · from the app'}</div><div class="mt-1 text-[14px] leading-relaxed">${body}</div></div></div>`;

const personPage = `
  <div class="flex items-center gap-2 text-[13px] text-muted-foreground">${ic('chevron-left', 'size-4')}CRM</div>
  <div class="mt-3 grid grid-cols-[minmax(0,1fr)_320px] gap-6">
    <div>
      <div class="flex items-center gap-4">${Av('SM', 'sky', 'h-14 w-14 text-[18px]')}<div class="flex-1"><h1 class="font-display text-[28px] leading-tight">Seyi Martins</h1><div class="mt-1 flex items-center gap-2 text-[13.5px] text-muted-foreground">Northside Music ${Kind('Lead')} <span>Manager, 3 artists</span></div></div>
        <div class="flex items-center gap-2"><div class="flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm shadow-sm">Demo booked${ic('chevron-down', 'size-4 text-muted-foreground')}</div>${Button('', { v: 'outline', s: 'icon', icon: 'ellipsis' })}</div></div>
      <div class="mt-5 grid grid-cols-2 gap-3">
        ${Card(`<div class="p-4"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic('sparkles', 'size-3.5')}Where things stand</div><div class="mt-1.5 text-[14px] leading-relaxed">Keen, but worried his artists won’t log in. The phone app is what would tip him. Demo went well.</div><div class="mt-2 text-[11.5px] text-muted-foreground">Written by AI from 3 notes</div></div>`)}
        ${Card(`<div class="p-4"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic('calendar', 'size-3.5')}Next step</div><div class="mt-1.5 text-[15px] font-medium">Send the Android link</div><div class="flex items-center gap-1.5 text-[13px] text-muted-foreground">Thu 10 Dec · Tobi</div><div class="mt-3 flex gap-2">${Button('Done', { s: 'sm', icon: 'check' })}${Button('Move', { s: 'sm', v: 'outline' })}</div></div>`)}
      </div>
      <div class="mt-6 flex items-center justify-between"><div class="text-sm font-semibold">History</div>${Button('Add a note', { s: 'sm', v: 'ghost', icon: 'plus' })}</div>
      <div class="relative mt-3"><div class="absolute bottom-5 left-4 top-2 w-px bg-border"></div>
        ${TL('app', '9 Dec', '<span class="font-medium">Signed up</span> as team Northside Music. Linked by his email. When he starts a trial, his stage moves to Trial by itself.')}
        ${TL('typed', '8 Dec', 'Demo done. Liked the plan builder. Worried his artists won’t log in. Asked about a phone app.', 'TO')}
        ${TL('pasted', '3 Dec', 'Thanks for the chat at Eko. Tuesday 11am works. <span class="text-muted-foreground">(pasted email, 2 messages)</span>', 'OW')}
        ${TL('typed', '2 Dec', 'Met at the Eko showcase. Manages 3 artists, runs it all on spreadsheets. Wants a demo next Tuesday.', 'OW')}
      </div>
    </div>
    <div class="flex flex-col gap-4">
      ${Card(`${CardHeader('Details', '')}<div class="px-4 pb-3">${[['user-round-check', `Looked after by ${Who('OW', 'h-5 w-5 text-[9px]')} Oyin`], ['mail', 'seyi@northsidemusic.ng'], ['phone', '+234 803 000 0000'], ['map-pin', 'Lagos'], ['handshake', 'Met at Eko showcase']].map(([i, v], n) => `<div class="flex items-center gap-2.5 py-2 text-[14px] ${n ? 'border-t border-border' : ''}"><span class="text-muted-foreground">${ic(i, 'size-3.5')}</span><span class="flex items-center gap-1.5">${v}</span></div>`).join('')}</div>`)}
      ${Card(`${CardHeader('In the app', '')}<div class="px-4 pb-4"><div class="flex items-center gap-3">${Av('NM', 'green')}<div class="flex-1"><div class="text-[14px] font-medium">Northside Music</div><div class="text-[12px] text-muted-foreground">Signed up · 2 artists · no trial yet</div></div>${ic('arrow-up-right', 'size-4 text-muted-foreground')}</div><div class="mt-3 text-[12px] text-muted-foreground">Opens his team in Admin, Teams.</div></div>`)}
      ${Card(`${CardHeader('Linked people', '')}<div class="px-4 pb-3">${[['TB', 'Tunde Bakare', 'Knows him, Bright Lane'], ['KA', 'Kola Adeyemi', 'Same showcase']].map(([i, n, s], k) => `<div class="flex items-center gap-3 py-2 ${k ? 'border-t border-border' : ''}">${Av(i)}<div><div class="text-[14px] font-medium">${n}</div><div class="text-[12px] text-muted-foreground">${s}</div></div></div>`).join('')}</div>`)}
    </div>
  </div>`;

const needsLook = `
  <div class="flex items-end justify-between"><div><h1 class="font-display text-[28px] leading-tight">To check</h1><div class="mt-1 text-[13.5px] text-muted-foreground">Notes it would not save on its own. Nothing here changes anyone until someone chooses.</div></div>${Badge('2 waiting', 'warn')}</div>
  <div class="mt-5 flex flex-col gap-3">
    ${Card(`<div class="flex gap-4 p-4">${Who('KE', 'h-9 w-9 text-[12px]')}<div class="flex-1"><div class="text-[12.5px] text-muted-foreground">Kemi · typed · today 18:02</div><div class="mt-1 text-[15px]">“Call the guy from the radio station about the interview”</div><div class="mt-2 text-[13px] text-warn">No name. It doesn’t know who this is.</div></div><div class="flex items-start gap-2">${Button('Ignore', { s: 'sm', v: 'ghost' })}${Button('New person', { s: 'sm', v: 'outline', icon: 'user-plus' })}${Button('Pick a person', { s: 'sm', icon: 'user' })}</div></div>`)}
    ${Card(`<div class="flex gap-4 p-4">${Who('TO', 'h-9 w-9 text-[12px]')}<div class="flex-1"><div class="text-[12.5px] text-muted-foreground">Tobi · pasted email · today 15:40</div><div class="mt-1 text-[15px]">“This week in African music tech: 5 startups to watch…”</div><div class="mt-2 text-[13px] text-warn">Looks like a newsletter, not a note. 12 names in it.</div></div><div class="flex items-start gap-2">${Button('Save as one note', { s: 'sm', v: 'outline' })}${Button('Ignore', { s: 'sm' })}</div></div>`)}
    ${Alert('Why it holds these back', 'It never merges two people on a name alone, and never makes a person from a note with no name. Anyone on the team can sort these.', { icon: 'shield-check' })}
  </div>`;

// ---- more computer screens ----
const ICol = (name, n, cards) => `<div class="flex min-w-0 flex-1 flex-col gap-2"><div class="flex items-center justify-between px-0.5 text-[13px] font-semibold">${name}<span class="tabular-nums text-muted-foreground">${n}</span></div>${cards.map(([nm, co, who, amt, next]) => `<div class="rounded-lg border border-ctrl/40 glass p-2.5"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="truncate text-[13.5px] font-medium">${nm}</div><div class="truncate text-[12px] text-muted-foreground">${co}</div></div>${Who(who, 'h-5 w-5 text-[9px]')}</div><div class="mt-2 flex items-center justify-between"><span class="text-[13px] font-semibold tabular-nums">${amt}</span><span class="truncate text-[12px] text-muted-foreground">${next}</span></div></div>`).join('')}</div>`;

const investors = `<div class="pb-44">
  <div class="flex items-end justify-between gap-4"><div><h1 class="font-display text-[28px] leading-tight">CRM</h1><div class="mt-1 text-[13px] text-muted-foreground">Investors</div></div><div>${Input('', { placeholder: 'Search people and notes', icon: 'search', cls: 'h-9 w-[260px] text-sm' })}</div></div>
  <div class="mt-5">${Card(`<div class="flex items-center gap-6 p-4"><div><div class="text-[12.5px] text-muted-foreground">Pre-seed round</div><div class="mt-1 text-[26px] font-semibold leading-none tabular-nums">$60k <span class="text-[15px] font-normal text-muted-foreground">committed of $250k</span></div></div><div class="flex-1">${Progress(24)}<div class="mt-2 flex justify-between text-[12px] text-muted-foreground"><span>2 committed</span><span>$115k more in due diligence</span></div></div><div class="flex flex-col items-end gap-2"><div class="w-[96px]">${Tabs(['$', '₦'], 0)}</div>${Button('Edit round', { s: 'sm', v: 'outline' })}</div></div><div class="flex items-center gap-1.5 border-t border-border px-4 py-2.5 text-[12px] text-muted-foreground">${ic('arrow-left-right', 'size-3.5')}₦ uses ₦1,500 per $1, the rate in Admin, More, Runway, updated 1 Dec by Oyin.<span class="ml-1 font-medium text-foreground">Change it</span></div>`)}</div>
  <div class="mt-5 flex items-center justify-between"><div class="w-[400px]">${Tabs(['All', 'Leads', 'Investors', 'Partners', 'Press'], 2)}</div><div class="w-[180px]">${Tabs(['Everyone', 'Mine'], 0)}</div></div>
  <div class="mt-3 flex gap-2.5">
    ${ICol('New', 4, [['Bisi Oke', 'Angel', 'OW', '$10k', 'No date']])}
    ${ICol('Talking', 5, [['Femi Lawal', 'Angel', 'OW', '$25k', 'Tue 15 Dec'], ['Halo Ventures', 'Fund', 'TO', '$50k', 'Fri 11 Dec']])}
    ${ICol('Due diligence', 2, [['Kola Adeyemi', 'Angel', 'OW', '$40k', '5 days late'], ['Seed Lagos', 'Fund', 'OW', '$75k', 'Mon 14 Dec']])}
    ${ICol('Committed', 2, [['Ngozi Ade', 'Angel', 'OW', '$35k', 'Money in'], ['Delta Angels', 'Syndicate', 'TO', '$25k', 'Signing']])}
    ${ICol('Passed', 3, [['Rock Capital', 'Fund', 'TO', 'No amount', 'Too early']])}
  </div>
  <div class="absolute inset-0 z-20 bg-black/40"></div>
  <div class="absolute left-1/2 top-[290px] z-30 w-[440px] -translate-x-1/2 rounded-xl border border-border bg-background p-6 shadow-2xl">
    <div class="text-lg font-semibold tracking-tight">Why did Halo Ventures pass?</div>
    <div class="mt-1 text-[13.5px] text-muted-foreground">One tap. It helps you see why rounds stall.</div>
    <div class="mt-4 flex flex-wrap gap-2">${['Too early', 'Not their sector', 'Cheque size', 'Stopped replying', 'Other'].map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === 0 ? 'border-primary bg-primary/10 text-primary' : 'border-input shadow-sm'}">${t}</span>`).join('')}</div>
    ${Label('Anything to add', 'mt-5 mb-2')}${Input('Wants to see 6 months of revenue first', { cls: 'text-sm' })}
    <div class="mt-5 flex justify-end gap-2">${Button('Cancel', { v: 'outline' })}${Button('Move to Passed')}</div>
  </div></div>`;

const company = `
  <div class="flex items-center gap-2 text-[13px] text-muted-foreground">${ic('chevron-left', 'size-4')}CRM</div>
  <div class="mt-3 grid grid-cols-[minmax(0,1fr)_320px] gap-6">
    <div>
      <div class="flex items-center gap-4"><span class="grid h-14 w-14 place-items-center rounded-xl bg-muted text-muted-foreground">${ic('building-2', 'size-6')}</span><div class="flex-1"><h1 class="font-display text-[28px] leading-tight">Bright Lane Records</h1><div class="mt-1 text-[13.5px] text-muted-foreground">Label · Lagos · 6 artists</div></div>${Button('Add a note', { v: 'outline', icon: 'plus' })}</div>
      <div class="mt-5 text-sm font-semibold">People here</div>
      <div class="mt-2">${Card(`<div class="px-4">${[['TB', 'Tunde Bakare', 'A&R lead', 'Trial', 'TO', 'Check in, Mon 14 Dec'], ['DA', 'Dayo', 'Head of label', 'New', 'OW', 'Waiting on Kola’s intro']].map(([i, n, r, st, w, next], k) => `<div class="flex items-center gap-3 py-3 ${k ? 'border-t border-border' : ''}">${Av(i, 'sky')}<div class="min-w-0 flex-1"><div class="text-[15px] font-medium">${n} <span class="font-normal text-muted-foreground">· ${r}</span></div><div class="text-[12.5px] text-muted-foreground">${next}</div></div>${Badge(st, 'outline')}${Who(w)}</div>`).join('')}</div>`)}</div>
      <div class="mt-6 text-sm font-semibold">History, everyone here</div>
      <div class="relative mt-3"><div class="absolute bottom-5 left-4 top-2 w-px bg-border"></div>
        ${TL('typed', '7 Dec', '<b>Tunde:</b> said yes to the trial. Wants to try it on 2 artists first.', 'TO')}
        ${TL('typed', '5 Dec', '<b>Dayo:</b> Kola will introduce us. Dayo signs off on tools.', 'OW')}
        ${TL('pasted', '28 Nov', '<b>Tunde:</b> asked for pricing for 6 artists. <span class="text-muted-foreground">(pasted chat, 9 messages)</span>', 'TO')}
      </div>
    </div>
    <div class="flex flex-col gap-4">
      ${Card(`<div class="p-4"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic('sparkles', 'size-3.5')}Where things stand</div><div class="mt-1.5 text-[14px] leading-relaxed">Tunde is trying it. Dayo decides. Get the intro from Kola before Tunde’s trial ends.</div><div class="mt-2 text-[11.5px] text-muted-foreground">Written by AI from 5 notes</div></div>`)}
      ${Card(`${CardHeader('In the app', '')}<div class="px-4 pb-4"><div class="flex items-center gap-3">${Av('BL', 'green')}<div class="flex-1"><div class="text-[14px] font-medium">Bright Lane Records</div><div class="text-[12px] text-muted-foreground">Pro trial · day 2 of 3</div></div>${ic('arrow-up-right', 'size-4 text-muted-foreground')}</div></div>`)}
    </div>
  </div>`;

const sameTwice = `
  <div class="flex items-end justify-between"><div><h1 class="font-display text-[28px] leading-tight">To check</h1><div class="mt-1 text-[13.5px] text-muted-foreground">Same person twice? It only suggests. Someone on the team decides.</div></div>${Badge('1 waiting', 'warn')}</div>
  <div class="mt-5">${Card(`<div class="p-5"><div class="flex items-center gap-2 text-[14px] font-semibold">${ic('copy', 'size-4 text-warn')}These look like the same person<span class="font-normal text-muted-foreground">· same phone number</span></div>
    <div class="mt-4 grid grid-cols-2 gap-3">${[['Ada Nwosu', 'Kora Sound · Talking', 'ada@korasound.ng', '+234 802 000 0000', '6 notes · Kemi', true], ['Adaeze N.', 'No company · New', 'No email', '+234 802 000 0000', '1 note · Tobi', false]].map(([n, s, e, p, c, keep]) => `<div class="rounded-lg border ${keep ? 'border-primary ring-1 ring-primary' : 'border-border'} p-4"><div class="flex items-center justify-between"><div class="text-[15px] font-semibold">${n}</div>${keep ? Badge('Keep this one', 'success') : ''}</div><div class="text-[13px] text-muted-foreground">${s}</div><div class="mt-3 flex flex-col gap-1.5 text-[13.5px]"><div class="flex items-center gap-2">${ic('mail', 'size-3.5 text-muted-foreground')}${e}</div><div class="flex items-center gap-2 font-medium">${ic('phone', 'size-3.5 text-muted-foreground')}${p}</div><div class="flex items-center gap-2">${ic('notebook-pen', 'size-3.5 text-muted-foreground')}${c}</div></div></div>`).join('')}</div>
    <div class="mt-4 flex items-center justify-between"><div class="text-[13px] text-muted-foreground">All 7 notes move to Ada Nwosu. The phone number shows once.</div><div class="flex gap-2">${Button('Not the same', { v: 'outline' })}${Button('Merge them', { icon: 'merge' })}</div></div></div>`)}</div>`;

const settings = `
  <div class="flex items-center gap-2 text-[13px] text-muted-foreground">${ic('chevron-left', 'size-4')}CRM</div>
  <h1 class="mt-3 font-display text-[28px] leading-tight">Bring in, take out</h1>
  <div class="mt-5 grid grid-cols-2 gap-5">
    ${Card(`${CardHeader('Bring in a list', 'A spreadsheet, Google Contacts or your LinkedIn connections, as a CSV file')}<div class="px-4 pb-4">
      <div class="mt-2 flex items-center gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-[13.5px]">${ic('file-spreadsheet', 'size-4 text-primary')}<span class="flex-1 font-medium">linkedin-connections.csv</span><span class="text-muted-foreground">142 rows</span></div>
      <div class="mt-4 text-[13px] font-semibold">Columns it matched</div>
      <div class="mt-2 flex flex-col text-[13.5px]">${[['First Name + Last Name', 'Name'], ['Company', 'Company'], ['Email Address', 'Email'], ['Position', 'Saved as a note']].map(([a, b], i) => `<div class="flex items-center gap-2 py-1.5 ${i ? 'border-t border-border' : ''}"><span class="flex-1 text-muted-foreground">${a}</span>${ic('arrow-right', 'size-3.5 text-muted-foreground')}<span class="w-[130px] font-medium">${b}</span></div>`).join('')}</div>
      <div class="mt-4">${Alert('', '131 new people as New, kind Lead. 9 are already in the CRM and will be added to, not copied. 2 have no name and are skipped.', { icon: 'info' })}</div>
      <div class="mt-4 flex justify-end">${Button('Bring in 131 people')}</div></div>`)}
    <div class="flex flex-col gap-5">
      ${Card(`${CardHeader('Take it out', 'Everything, any time. It is our data.')}<div class="flex items-center justify-between px-4 pb-4"><div class="text-[13.5px] text-muted-foreground">168 people, 412 notes, as a CSV file</div>${Button('Download', { v: 'outline', icon: 'download' })}</div>`)}
      ${Card(`${CardHeader('Remove a person', 'When someone asks us to forget them')}<div class="px-4 pb-4"><div class="text-[13.5px] leading-relaxed text-muted-foreground">Deletes the person and every note about them, for good. It is on each person’s page under the ••• menu, and it asks you to type their name first.</div></div>`)}
      ${Card(`${CardHeader('Stages and kinds', '')}<div class="px-4 pb-4 text-[13.5px] leading-relaxed"><div><b>Leads:</b> New, Talking, Demo booked, Trial, Paying, Lost</div><div class="mt-1"><b>Investors:</b> New, Talking, Due diligence, Committed, Passed</div><div class="mt-1"><b>Partners, Press:</b> New, Talking, Working together, Ended</div></div>`)}
    </div>
  </div>`;

const f2 = [
  DScreen(7, 'The CRM page', 'The same box at the top. The board shows where everyone is and who looks after them. Today and what the team just added sit on the right.', Desktop(crmHome)),
  DScreen(8, 'A person', 'Everything about one person in one place, with who wrote each note. When they sign up, their team shows up here by itself.', Desktop(personPage, { url: 'studio.urganize.app/admin/crm/seyi-martins' })),
  DScreen(9, 'To check', 'Where the unsure notes wait, for anyone on the team to sort.', Desktop(needsLook, { url: 'studio.urganize.app/admin/crm/check' })),
  DScreen(10, 'Investors and the round', 'Investors get their own stages and an amount. The top shows how much of the round is committed. Moving someone to Passed or Lost asks why, in one tap.', Desktop(investors)),
  DScreen(11, 'A company', 'Several people at one label or fund, on one page. Who you’re talking to, who decides, and everything said by anyone there.', Desktop(company, { url: 'studio.urganize.app/admin/crm/company/bright-lane-records' })),
  DScreen(12, 'Same person twice', 'When two people share an email or phone, it suggests merging. Nothing merges until someone presses Merge.', Desktop(sameTwice, { url: 'studio.urganize.app/admin/crm/check' })),
  DScreen(13, 'Bring in, take out', 'Start from the lists you already have. Download everything any time. Remove someone for good when they ask.', Desktop(settings, { url: 'studio.urganize.app/admin/crm/settings' })),
];

// ================= PAGE =================
const decisions = [
  ['One box for everything', 'Write a note, paste a WhatsApp chat or an email, or ask a question. It saves the person, company, stage and next date, and shows what it did.'],
  ['The whole team uses it', 'Everyone with Admin access. Everyone sees everyone. Every note shows who wrote it, and @name hands a follow-up to a teammate.'],
  ['It asks when unsure', 'Same name, no name, a newsletter or the same person twice: it asks instead of guessing. Every save can be undone.'],
  ['Joined to the app', 'When a lead signs up with the same email, their team appears on their page. When that team starts a trial or pays, the stage moves by itself.'],
];
const uiChanges = [
  ['A board, not a spreadsheet', 'Stages as columns, with who looks after each person. Drag to move.'],
  ['History as a timeline', 'Every note with who wrote it and how: typed, pasted, or from the app.'],
  ['AI text is labelled', 'Summaries say they were written by AI from your notes. Facts come from what was written.'],
  ['One action per card', 'Next step has Done and Move. Nothing else competes for the tap.'],
  ['Yours first', 'Today shows your own follow-ups above the team’s, so you know what is on you.'],
  ['Kind has a colour', 'Lead, investor, partner and press each get one, so a mixed list is easy to scan.'],
];
const decided = [
  ['Who uses it', 'everyone with Admin access.'],
  ['Who sees what', 'everyone sees everyone, with a Mine filter.'],
  ['Stages', 'Leads: New, Talking, Demo booked, Trial, Paying, Lost. Investors: New, Talking, Due diligence, Committed, Passed. Partners and Press: New, Talking, Working together, Ended.'],
  ['Kinds', 'Lead, Investor, Partner, Press.'],
  ['Cost', 'no WhatsApp, no new email address, no new service.'],
  ['8am reminder', 'weekdays only, skipped when nothing is due.'],
  ['The round', 'kept in dollars, with a $ / ₦ switch. Naira uses the rate typed in Admin, More, Runway, so there is one rate to update.'],
];
const added = [
  ['Hand it to a teammate', '@name makes a follow-up theirs and notifies them (screen 7).'],
  ['Find anyone', 'a People list with search and filters, and a Going quiet list (screen 8).'],
  ['Investors and the round', 'an amount per investor and how much of the round is committed (screen 10).'],
  ['Why it was lost', 'one tap when someone moves to Lost or Passed (screen 10).'],
  ['Companies', 'several people at one label or fund, on one page (screen 11).'],
  ['Same person twice', 'a merge suggestion, never automatic (screen 12).'],
  ['Bring in, take out, remove', 'import a CSV, download everything, delete someone for good when they ask (screen 13).'],
  ['Stage moves by itself', 'when a linked team starts a trial or pays.'],
];
const asks = [
  ['Nothing left to decide.', 'Approve these mocks and I start building. It is Admin only, so no customer sees it.'],
];
const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Founder CRM mocks</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 228 223 212; --accent-foreground: 26 22 17;
  --border: 221 214 201; --input: 127 122 115; --ring: 20 100 58;
  --warn: 126 72 10; --ctrl: 127 122 115;
}
[data-theme="dark"] {
  --background: 13 18 14; --foreground: 245 240 230;
  --card: 24 29 25; --card-foreground: 245 240 230;
  --primary: 127 217 154; --primary-foreground: 13 18 14;
  --secondary: 28 33 29; --secondary-foreground: 245 240 230;
  --muted: 28 33 29; --muted-foreground: 214 211 203;
  --accent: 36 42 37; --accent-foreground: 245 240 230;
  --border: 48 55 49; --input: 110 111 105; --ring: 127 217 154;
  --warn: 240 185 92; --ctrl: 110 111 105;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display, h1, h2 { font-weight: 700 !important; letter-spacing: -0.02em; }
.font-mono { font-family: 'DM Mono', ui-monospace, monospace; }
/* The wallpaper, as in the app: day picture in light, night sky in dark, with the app's scrims. */
.wall { background: linear-gradient(rgba(245,240,230,.25), rgba(245,240,230,.58) 45%, rgba(245,240,230,.7)), url('day.webp') center/cover; }
[data-theme="dark"] .wall { background: linear-gradient(rgba(2,4,10,.36), rgba(2,4,10,.52)), url('night-sky.webp') center/cover; }
.band { background: rgb(var(--background) / .42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .band { background: rgba(6,9,10,.34); }
.glass { background: rgb(var(--card) / .6); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); box-shadow: 0 6px 18px rgb(0 0 0 / .06); }
.glass70 { background: rgb(var(--card) / .7); -webkit-backdrop-filter: blur(40px); backdrop-filter: blur(40px); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mocks v4 · 3 Dec 2026 · issue #1485</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">Our CRM: write a note, it files itself</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">For the whole team, inside Admin. Anyone writes a note, pastes a chat or an email, or asks a question. The AI saves the person, the company, the stage and the next follow-up, and shows what it did. Nothing new to pay for. Names and numbers are made up.</p>

    <div class="mt-8 flex flex-wrap items-center gap-2 text-sm">
      ${[['You write or paste', 'In the CRM, phone or computer'], ['It files', 'Person, stage, next date'], ['It shows you', 'What it saved, undo'], ['Today', 'Yours, then the team\u2019s'], ['Board', 'Where everyone is']].map(([t, s], i, a) => `<div class="rounded-lg border px-3 py-2 ${i === a.length - 1 ? 'border-emerald-600/40 bg-emerald-600/10' : 'border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900'}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="text-[12.5px] text-zinc-500">${s}</div></div>${i < a.length - 1 ? `<span class="text-zinc-400">${ic('arrow-right', 'size-4')}</span>` : ''}`).join('')}
    </div>

    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>

    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than today’s UI</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 2', 'On a phone', 'Admin, then CRM. The same page as on a computer, stacked.', f1)}
  ${Flow('Part 2 of 2', 'On a computer', 'A new CRM tab in the Admin hub, beside Teams and Emails.', f2)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Decided</h2><ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">${decided.map(([b, t]) => `<li class="flex gap-2"><span class="mt-1 text-emerald-600">${ic('check', 'size-4')}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${t}</span></li>`).join('')}</ul><h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Added in v3</h2><ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">${added.map(([b, t]) => `<li class="flex gap-2"><span class="mt-1 text-emerald-600">${ic('check', 'size-4')}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${t}</span></li>`).join('')}</ul><h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Built already:</b> Admin sign-in, the chat and email sorter from Bring your notes, free phone notifications, and team records to link to. No WhatsApp number, no new email address, no new service.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed, not measured:</b> each note the AI sorts uses a small amount of the AI we already pay for. Talking uses your phone keyboard’s own mic, which is free.</li>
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
    fontFamily: { display: ['"DM Sans"', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn','ctrl'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Put the wallpapers inside the file, so the mock shows them wherever it is opened.
const inline = (name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, name)).toString('base64');
const cssWithPictures = css.replace(/url\((['"]?)day\.webp\1\)/g, `url('${inline('day.webp')}')`).replace(/url\((['"]?)night-sky\.webp\1\)/g, `url('${inline('night-sky.webp')}')`);
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${cssWithPictures}</style>`));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
