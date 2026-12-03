// Builds docs/mocks/crm-founder-view/mock.html from shadcn/ui (new-york) class strings,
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

const Split = (rows) => `<div class="flex flex-col">${rows.map(([l, n, sub], i) => `<div class="flex items-center gap-3 py-2 ${i ? 'border-t border-border' : ''}"><span class="flex-1 text-[14px]">${l}${sub ? `<div class="text-[12px] text-muted-foreground">${sub}</div>` : ''}</span><span class="font-mono text-[14px] tabular-nums">${n}</span></div>`).join('')}</div>`;

// ================= PIECES FOR THIS MOCK =================
const Type = (t) => `<span class="inline-flex items-center rounded-full border border-ctrl/30 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><span class="mr-1 h-1.5 w-1.5 rounded-full ${{ Manager: 'bg-emerald-500', Label: 'bg-violet-500', Artist: 'bg-sky-500' }[t] || 'bg-zinc-400'}"></span>${t}</span>`;
const srcIcon = { 'Waitlist': 'list-ordered', 'Feedback form': 'message-square-text', 'App sign-up': 'smartphone', 'Introduction': 'handshake', 'Event': 'ticket', 'Social media': 'at-sign', 'Our outreach': 'send', 'Other': 'circle-dashed' };
const Src = (s, extra = '') => `<span class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11.5px] font-medium text-muted-foreground">${ic(srcIcon[s] || 'circle-dashed', 'size-3')}${s}${extra ? ` <span class="opacity-70">· ${extra}</span>` : ''}</span>`;
const Health = (h) => {
  const m = { Healthy: ['bg-primary/15 text-primary', 'bg-primary'], Quiet: ['bg-warn/15 text-warn', 'bg-warn'], 'At risk': ['bg-rose-500/15 text-rose-700 dark:text-rose-300', 'bg-rose-500'] }[h];
  return `<span class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${m[0]}"><span class="h-1.5 w-1.5 rounded-full ${m[1]}"></span>${h}</span>`;
};
const Row = (n, sub, right, i, av = 'zinc') => `<div class="flex items-center gap-3 py-2.5 ${i ? 'border-t border-border' : ''}">${Av(n.split(' ').map((w) => w[0]).join('').slice(0, 2), av)}<div class="min-w-0 flex-1"><div class="truncate text-[14.5px] font-medium">${n}</div><div class="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">${sub}</div></div>${right}</div>`;
const Link = (t) => `<span class="font-medium text-primary underline decoration-primary/30 underline-offset-2">${t}</span>`;
const Stat = (v, l, cap = '', capTone = 'text-muted-foreground') => `<div class="rounded-xl border border-ctrl/40 glass p-3"><div class="text-[24px] font-semibold leading-none tracking-tight tabular-nums">${v}</div><div class="mt-1 text-[12.5px] text-muted-foreground">${l}</div>${cap ? `<div class="mt-1.5 font-mono text-[11.5px] ${capTone}">${cap}</div>` : ''}</div>`;
const Move = (n, from, to, who, when, up = true) => `<div class="flex items-center gap-3 py-2.5">${Av(n.split(' ').map((w) => w[0]).join('').slice(0, 2), 'zinc', 'h-7 w-7 text-[10px]')}<div class="min-w-0 flex-1"><div class="truncate text-[14px] font-medium">${n}</div><div class="mt-0.5 flex items-center gap-1 text-[12.5px] text-muted-foreground">${from}${ic('arrow-right', `size-3 ${up ? 'text-primary' : 'text-rose-500'}`)}<span class="${up ? 'text-foreground' : 'text-rose-700 dark:text-rose-300'} font-medium">${to}</span></div></div><span class="font-mono text-[11.5px] text-muted-foreground">${when}</span>${who ? Who(who, 'h-5 w-5 text-[9px]') : ''}</div>`;

// ================= FLOW 1: on a phone =================
const personPhone = (extra = '') => `
  ${TopBar('CRM', IconBtn('ellipsis'))}
  <div class="flex items-center gap-3">${Av('HY', 'violet', 'h-12 w-12 text-[15px]')}<div class="min-w-0"><div class="font-display text-[22px] leading-tight">Halima Yusuf</div><div class="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">Arewa Sounds ${Kind('Lead')} ${Type('Label')}</div></div></div>
  <div class="mt-3 flex gap-2">${Button('Talking', { v: 'outline', iconRight: 'chevron-down', cls: 'h-10 flex-1' })}${Button('Draft a follow-up', { icon: 'sparkles', cls: 'h-10 flex-1' })}</div>
  ${extra}`;

// Wider label column here: "Introduced by" must fit on one line.
const FieldW = (icon, k, v) => Field(icon, k, v).replace('w-[80px]', 'w-[104px]');
const f1 = [
  Screen(1, 'Where they came from, and who introduced them', 'Two new rows on every person. “Introduced by” is a person in the CRM, so you can tap through to them.', Phone(personPhone(`
    <div class="mt-4">${Card(`${CardHeader('Details', '', `<span class="text-[13px] font-medium">Edit</span>`)}<div class="px-4 pb-3">
      ${FieldW('compass', 'Came from', Src('Introduction'))}
      ${FieldW('handshake', 'Introduced by', `<span class="inline-flex items-center gap-1.5">${Av('SM', 'green', 'h-5 w-5 text-[9px]')}${Link('Seyi Martins')}</span>`)}
      ${FieldW('user-round-check', 'Looked after', `<span class="inline-flex items-center gap-1.5">${Who('TO', 'h-5 w-5 text-[9px]')}Tobi</span>`)}
      ${FieldW('mail', 'Email', 'halima@arewasounds.ng')}
      ${FieldW('map-pin', 'City', 'Kano')}</div>`)}</div>
    <div class="mt-3">${Card(`<div class="flex items-center gap-3 p-3.5">${Av('SM', 'green')}<div class="min-w-0 flex-1"><div class="text-[14px] font-medium">Seyi has introduced 3 people</div><div class="text-[12.5px] text-muted-foreground">1 paying, 2 talking</div></div>${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`)}</div>`))),

  Screen(2, 'A note fills them in', 'Write “Seyi introduced me to Halima” and both rows are filled. It shows on what it saved, so you can fix it.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('')}</div>
    <div class="mt-3">${Saved('Saved, new person', [
      FieldW('user', 'Person', 'Halima Yusuf'),
      FieldW('building-2', 'Company', 'Arewa Sounds'),
      FieldW('tag', 'Kind', `${Kind('Lead')} ${Type('Label')}`),
      FieldW('compass', 'Came from', Src('Introduction')),
      FieldW('handshake', 'Introduced by', 'Seyi Martins'),
      FieldW('calendar', 'Next', 'Call, Mon 7 Dec'),
    ], 'TO')}</div>`)),

  Screen(3, 'Waitlist and feedback come in by themselves', 'Checked when the CRM opens, like new sign-ups. Someone who asked for a call on the feedback form gets a follow-up for you.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4 flex items-baseline justify-between"><span class="text-sm font-semibold">Just added</span><span class="text-[12.5px] text-muted-foreground">Since yesterday</span></div>
    <div class="mt-2">${Card(`<div class="px-4">
      ${Row('Bola Peters', `${Src('Feedback form')}`, `<span class="font-mono text-[11.5px] text-warn">Call today</span>`, 0)}
      ${Row('Ngozi Eke', `${Src('Waitlist')}<span class="truncate">Manager, 2 artists</span>`, '', 1)}
      ${Row('Tayo Ade', `${Src('Waitlist')}<span class="truncate">Artist</span>`, '', 2)}
      ${Row('Dami Cole', `${Src('App sign-up', 'LinkedIn link')}`, '', 3)}</div>`)}</div>
    <div class="mt-3">${Card(`<div class="p-3.5"><div class="flex items-center gap-1.5 text-[13px] font-semibold">${ic('message-square-text', 'size-4 text-muted-foreground')}What Bola said on the form</div>
      <div class="mt-2 text-[13.5px] leading-relaxed">“Very disappointed” if Urganize went away. Main use: planning two releases at once. Happy to get on a call.</div>
      <div class="mt-2 font-mono text-[11.5px] text-muted-foreground">Saved as a note on Bola · 09:12</div></div>`)}</div>`)),

  Screen(4, 'Draft a follow-up', 'From their page. The AI writes from their notes. You copy it and send it yourself. Nothing is sent from the CRM.', Phone(personPhone(`
    <div class="absolute inset-0 z-20 bg-black/30"></div>`), { overlay: `<div class="glass70 absolute inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-ctrl/40 p-4 pb-8 shadow-2xl">
      <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-input"></div>
      <div class="flex items-center justify-between"><div class="text-[17px] font-semibold">Follow-up for Halima</div>${IconBtn('x')}</div>
      <div class="mt-2">${ToggleGroup(['WhatsApp', 'Email'], 0)}</div>
      <div class="mt-3 rounded-xl border border-ctrl/40 bg-background/50 p-3 text-[14px] leading-relaxed">Good afternoon ma. Thank you for your time on Tuesday. You said planning three releases at once is the hard part. I would like to show you how Arewa Sounds could run all three in Urganize. Is Monday at 11 good for a short call?</div>
      <div class="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">${ic('info', 'size-3')}From 4 notes. Check it before you send.</div>
      <div class="mt-3 flex gap-2">${Button('Write it again', { v: 'outline', icon: 'refresh-cw', cls: 'h-11 flex-1' })}${Button('Copy', { icon: 'copy', cls: 'h-11 flex-1' })}</div>
      <div class="mt-2 text-center text-[12.5px] text-muted-foreground">Nothing is sent. A note says you drafted it.</div></div>` })),

  Screen(5, 'How a paying team is doing', 'On a paying person’s page. Read from the app: last active, releases this month, renewal. The label says what to do.', Phone(`
    ${TopBar('CRM', IconBtn('ellipsis'))}
    <div class="flex items-center gap-3">${Av('GE', 'amber', 'h-12 w-12 text-[15px]')}<div class="min-w-0"><div class="font-display text-[22px] leading-tight">Grace Eze</div><div class="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">Eze Music ${Kind('Lead')} ${Type('Manager')}</div></div></div>
    <div class="mt-4">${Card(`${CardHeader('In the app', 'Team Eze Music · Pro', Health('At risk'))}<div class="px-4 pb-4">
      <div class="grid grid-cols-3 gap-2">${[['19 days', 'Last active', 1], ['0', 'Releases this month', 1], ['10 Dec', 'Renews', 0]].map(([v, l, bad]) => `<div class="rounded-lg border border-ctrl/30 bg-background/50 p-2.5"><div class="font-mono text-[15px] font-medium ${bad ? 'text-warn' : ''}">${v}</div><div class="mt-0.5 text-[11.5px] leading-tight text-muted-foreground">${l}</div></div>`).join('')}</div>
      <div class="mt-3">${Alert('Renews in 7 days, quiet for 19', 'Check in before the renewal. 2 of 4 teammates have not logged in this month.', { icon: 'triangle-alert', v: 'warn' })}</div>
      <div class="mt-3">${Button('Add a follow-up', { v: 'outline', icon: 'calendar-plus', cls: 'w-full h-11' })}</div></div>`)}</div>`)),

  Screen(6, 'This week, on a phone', 'The Monday review in one scroll. Tap a number to see the people behind it.', Phone(`
    ${TopBar('CRM')}
    <div class="flex items-end justify-between"><h2 class="font-display text-[24px] leading-tight">This week</h2><span class="font-mono text-[12px] text-muted-foreground">30 Nov to 6 Dec</span></div>
    <div class="mt-3 grid grid-cols-2 gap-2">${Stat('14', 'New leads', '+5 on last week', 'text-primary')}${Stat('9', 'Moved forward', '+2', 'text-primary')}${Stat('3', 'Trials started', 'same')}${Stat('2', 'Became paying', '₦44,000 a month')}</div>
    <div class="mt-3">${Alert('Biggest drop: Demo booked to Trial', 'Only 1 of 5 demos became a trial in 30 days. Leads wait 11 days in Demo booked.', { icon: 'trending-down', v: 'warn' })}</div>
    <div class="mt-3">${Card(`${CardHeader('Went quiet', '14 days or more, no note')}<div class="px-4 pb-1">${Row('Ada Nwosu', 'Talking · 19 days', Who('KE'), 0)}${Row('Chidi Obi', 'Demo booked · 15 days', Who('TO'), 1)}</div>`)}</div>`)),
];

// ================= FLOW 2: on a computer =================
const funnel = [['New', 31, 4, ''], ['Talking', 18, 9, ''], ['Demo booked', 5, 11, 'drop'], ['Trial', 6, 7, ''], ['Paying', 9, null, '']];
const week = `
  <div class="flex items-end justify-between gap-4">
    <div><div class="flex items-center gap-1 text-[13px] text-muted-foreground">${ic('chevron-left', 'size-3.5')}CRM</div><h1 class="mt-1 font-display text-[28px] leading-tight">This week</h1></div>
    <div class="flex items-center gap-2">${Button('', { v: 'outline', icon: 'chevron-left', s: 'icon' })}<span class="font-mono text-[13px]">30 Nov to 6 Dec</span>${Button('', { v: 'outline', icon: 'chevron-right', s: 'icon' })}</div>
  </div>
  <div class="mt-5 grid grid-cols-6 gap-3">${Stat('14', 'New leads', '+5 on last week', 'text-primary')}${Stat('9', 'Moved forward', '+2', 'text-primary')}${Stat('4', 'Went quiet', '+1', 'text-warn')}${Stat('3', 'Trials started', 'same')}${Stat('2', 'Became paying', '₦44,000 a month')}${Stat('1', 'Lost', 'Stopped paying')}</div>
  <div class="mt-5 grid grid-cols-[minmax(0,1fr)_380px] gap-5">
    <div class="flex flex-col gap-5">
      ${Card(`${CardHeader('Where leads are, and how long they wait', 'Open leads by stage. Days is the middle wait in that stage, last 30 days.')}<div class="px-4 pb-4">
        <div class="mt-2 flex items-end gap-3">${funnel.map(([s, n, d, f]) => `<div class="flex flex-1 flex-col items-center gap-1.5"><span class="font-mono text-[13px] tabular-nums">${n}</span><div class="w-full rounded-md ${f ? 'bg-warn/70' : 'bg-primary/70'}" style="height:${n * 5 + 10}px"></div><span class="text-[12.5px] font-medium">${s}</span><span class="font-mono text-[11.5px] ${f ? 'font-medium text-warn' : 'text-muted-foreground'}">${d ? d + ' days' : 'stay'}</span></div>`).join('')}</div>
        <div class="mt-4">${Alert('Biggest drop: Demo booked to Trial', 'Only 1 of 5 demos became a trial in 30 days, and leads wait 11 days after a demo. Worth a look at what happens after the demo.', { icon: 'trending-down', v: 'warn' })}</div></div>`)}
      ${Card(`${CardHeader('Moved this week', '9 forward, 1 back')}<div class="grid grid-cols-2 gap-x-6 px-4 pb-2">
        <div class="divide-y divide-border">${Move('Bola Peters', 'Demo booked', 'Trial', 'OW', 'Mon')}${Move('Kemi Ade', 'Trial', 'Paying', 'KE', 'Tue')}${Move('Halima Yusuf', 'New', 'Talking', 'TO', 'Tue')}</div>
        <div class="divide-y divide-border">${Move('Seyi Martins', 'Trial', 'Paying', 'OW', 'Wed')}${Move('Ife Daniels', 'Talking', 'Demo booked', 'KE', 'Thu')}${Move('Grace Eze', 'Paying', 'Lost', '', 'Fri', false)}</div></div>
        <div class="px-4 pb-3 text-[13px] font-medium text-primary">See all 10</div>`)}
    </div>
    <div class="flex flex-col gap-5">
      ${Card(`${CardHeader('Where new leads came from', '14 this week')}<div class="px-4 pb-4">${[['Waitlist', 5], ['App sign-up', 4], ['Introduction', 2], ['Event', 2], ['Feedback form', 1]].map(([s, n]) => `<div class="flex items-center gap-3 py-1.5 text-[13.5px]"><span class="flex w-[124px] items-center gap-2 text-muted-foreground">${ic(srcIcon[s], 'size-3.5')}<span class="text-foreground">${s}</span></span><div class="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full rounded-full bg-primary" style="width:${n * 20}%"></div></div><span class="w-5 text-right font-mono text-[12.5px] tabular-nums">${n}</span></div>`).join('')}
        <div class="mt-2 text-[12.5px] text-muted-foreground">Paying, all time: 4 from introductions, 3 from the waitlist, 2 from events.</div></div>`)}
      ${Card(`${CardHeader('Went quiet', '14 days or more, no note')}<div class="px-4 pb-1">${Row('Ada Nwosu', 'Talking · 19 days', Who('KE'), 0)}${Row('Chidi Obi', 'Demo booked · 15 days', Who('TO'), 1)}${Row('Musa Bello', 'Trial · 14 days', Who('OW'), 2)}</div>`)}
    </div>
  </div>`;

const healthRows = [
  ['Grace Eze', 'Eze Music', 'Pro', '19 days', 0, '10 Dec', 'At risk', 'Renews in 7 days'],
  ['Musa Bello', 'Arewa Beats', 'Solo', '11 days', 1, '22 Dec', 'Quiet', ''],
  ['Seyi Martins', 'Northside Music', 'Pro', 'Today', 4, '3 Jan', 'Healthy', ''],
  ['Kemi Ade', 'Kora Records', 'Label', 'Yesterday', 6, '28 Dec', 'Healthy', ''],
  ['Bola Peters', 'Southline', 'Pro Plus', '2 days', 2, '15 Jan', 'Healthy', ''],
];
const health = `
  <div class="flex items-end justify-between gap-4">
    <div><h1 class="font-display text-[28px] leading-tight">CRM</h1><div class="mt-1 text-[13px] text-muted-foreground">Paying teams, most at risk first</div></div>
    <div class="w-[420px]">${Tabs(['Board', 'List', 'Paying teams'], 2)}</div>
  </div>
  <div class="mt-5 grid grid-cols-3 gap-3">${Stat('7', 'Healthy', 'Active in the last 7 days')}${Stat('1', 'Quiet', '8 to 20 days', 'text-warn')}${Stat('1', 'At risk', '21+ days, a failed payment, or quiet before renewal', 'text-rose-700 dark:text-rose-300')}</div>
  <div class="mt-5">${Card(`<table class="w-full text-left text-[13.5px]"><thead><tr class="border-b border-border text-[12px] text-muted-foreground">${['Person', 'Team', 'Plan', 'Last active', 'Releases this month', 'Renews', 'How they are doing'].map((h) => `<th class="px-4 py-2.5 font-medium">${h}</th>`).join('')}</tr></thead><tbody>${healthRows.map(([n, t, p, a, r, rn, h, why], i) => `<tr class="${i ? 'border-t border-border' : ''}"><td class="px-4 py-3"><div class="flex items-center gap-2.5">${Av(n.split(' ').map((w) => w[0]).join(''), 'zinc', 'h-7 w-7 text-[10px]')}<span class="font-medium">${n}</span></div></td><td class="px-4 py-3 text-muted-foreground">${t}</td><td class="px-4 py-3">${p}</td><td class="px-4 py-3 font-mono text-[12.5px] ${a.includes('days') && parseInt(a) > 7 ? 'text-warn' : ''}">${a}</td><td class="px-4 py-3 font-mono text-[12.5px] tabular-nums">${r}</td><td class="px-4 py-3 font-mono text-[12.5px]">${rn}</td><td class="px-4 py-3"><div class="flex items-center gap-2">${Health(h)}${why ? `<span class="text-[12px] text-muted-foreground">${why}</span>` : ''}</div></td></tr>`).join('')}</tbody></table>`)}</div>
  <div class="mt-3 text-[12.5px] text-muted-foreground">Read from the app when the CRM opens. Teams not yet in the CRM show after “Bring in app users”.</div>`;

const states = `
  <div class="grid grid-cols-3 gap-5 pt-2">
    ${Card(`${CardHeader('This week', 'Before anything has moved')}<div class="px-4 pb-5 pt-2 text-center"><div class="mx-auto grid h-11 w-11 place-items-center rounded-full bg-muted text-muted-foreground">${ic('calendar-range', 'size-5')}</div><div class="mt-3 text-[15px] font-semibold">Nothing has moved yet</div><div class="mt-1 text-[13px] text-muted-foreground">Moves are counted from the day this page is added. Last week’s numbers show from next Monday.</div></div>`)}
    ${Card(`${CardHeader('Draft a follow-up', 'When the AI cannot answer')}<div class="px-4 pb-4 pt-1">${Alert('', 'Could not write a draft just now. Your notes are safe. Try again in a minute.', { icon: 'circle-alert' })}<div class="mt-3 flex gap-2">${Button('Close', { v: 'ghost', cls: 'flex-1' })}${Button('Try again', { cls: 'flex-1' })}</div></div>`)}
    ${Card(`${CardHeader('Came from', 'Pick one')}<div class="flex flex-wrap gap-1.5 px-4 pb-4 pt-1">${Object.keys(srcIcon).map((s, i) => `<span class="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium ${s === 'Event' ? 'border-primary bg-primary/10 text-primary' : 'border-ctrl/40 glass'}">${ic(srcIcon[s], 'size-3.5')}${s}</span>`).join('')}<div class="mt-2 w-full text-[12.5px] text-muted-foreground">Waitlist, Feedback form and App sign-up are set by themselves.</div></div>`)}
  </div>`;

const f2 = [
  DScreen(7, 'This week, for the Monday review', 'New page, from a “This week” button on the CRM. Week by week with the arrows. Every number opens the people behind it.', Desktop(week, { url: 'studio.urganize.app/admin/crm/week' })),
  DScreen(8, 'Paying teams, at a glance', 'A third view next to Board and List. Most at risk first, so the team knows who to call before they stop paying.', Desktop(health)),
  DScreen(9, 'Empty, error and picking a source', 'The week page before any moves are counted, a failed draft, and the source picker in Edit.', Desktop(states)),
];

// ================= PAGE =================
const decisions = [
  ['1. Where each lead came from', 'One of eight sources on every person. Waitlist, feedback form and app sign-up set themselves; the AI reads the rest from notes.'],
  ['2. Waitlist and feedback flow in', 'Checked when the CRM opens. Waitlist people come in as New leads. A feedback answer becomes a note; “happy to get on a call” adds a follow-up.'],
  ['3. What moved this week', 'A page for the Monday review: new leads, moves, quiet people, trials, paying, where leads wait longest, and the biggest drop.'],
  ['4. Draft a follow-up', 'The AI writes a WhatsApp or email message from their notes. You copy it. Nothing is ever sent from the CRM.'],
  ['5. Health of paying teams', 'Last active, releases this month and renewal date, read from the app. Healthy, Quiet or At risk, most at risk first.'],
  ['6. Introduced by', 'Points at a person in the CRM. Their page counts who they introduced and how many pay.'],
];
const uiChanges = [
  ['Numbers you can open', 'Every count on This week opens the people behind it, so the review ends with names, not just totals.'],
  ['The page says what to do', '“Renews in 7 days, quiet for 19” instead of raw numbers you have to read into.'],
  ['One action per screen', 'Draft, then Copy. Health, then Add a follow-up. No send button anywhere.'],
];
const asks = [
  ['Sources: Waitlist, Feedback form, App sign-up, Introduction, Event, Social media, Our outreach, Other?', 'Recommended: yes. The first three set themselves; the rest the AI fills from notes or you pick in Edit.'],
  ['Waitlist and feedback answers come into the CRM by themselves, and “happy to get on a call” makes a follow-up for you (Oyin)?', 'Recommended: yes. Someone already in the CRM gets a note, not a copy.'],
  ['This week runs Monday to Sunday, Lagos time, and counts moves only from the day it is added?', 'Recommended: yes. The CRM keeps no record of past moves today, so earlier weeks cannot be rebuilt.'],
  ['The follow-up draft costs nothing to anyone but our own AI use, and is never sent?', 'Recommended: yes. A note on the person says a draft was made.'],
  ['Health rules: Healthy = active in 7 days; Quiet = 8 to 20 days; At risk = 21+ days, a failed payment, or renewing in 7 days while quiet?', 'Recommended: yes.'],
  ['Introduced by must be a person already in the CRM (or one it adds as New)?', 'Recommended: yes. Then the introducer’s page can count who they brought.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CRM founder view</title>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 3 Dec 2026 · issue #1485</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">CRM: what a founder needs from it</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Six additions so the CRM answers the founder’s questions: where leads come from, who brought them, what moved this week, how paying teams are doing, and what to send next. Nothing is ever sent from the CRM. Names and numbers are made up.</p>


    <div class="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>

    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than today’s UI</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 2', 'On a phone', 'Admin, then CRM. Screens 1 to 6.', f1)}
  ${Flow('Part 2 of 2', 'On a computer', 'This week, paying teams, and the empty and error states.', f2)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured from the code:</b> the waitlist keeps a source and a role for each person (marketing database). Feedback answers are in our own table, with who ticked “a call”. App sign-ups through a short link record which link. Teams have a renewal date and a plan state. The CRM does not record stage moves today.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not measured:</b> every count on these screens. They are made up. Last active and releases this month are not yet read per team in the CRM; they would be.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the waitlist lives in a different database, so the CRM reads it when it opens, the same way the Admin waitlist page does. An app sign-up with no short link shows “App sign-up” with no detail.</li>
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
