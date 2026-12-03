// Builds docs/mocks/crm-users-and-types/mock.html from shadcn/ui (new-york) class strings,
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


// ================= NEW PIECES =================
const typeTone = { Manager: 'green', Label: 'violet', Artist: 'sky', Distributor: 'amber', Other: 'zinc' };
const Type = (t) => `<span class="inline-flex items-center rounded-full border border-ctrl/30 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><span class="mr-1 h-1.5 w-1.5 rounded-full ${{ green: 'bg-emerald-500', violet: 'bg-violet-500', sky: 'bg-sky-500', amber: 'bg-amber-500', zinc: 'bg-zinc-400' }[typeTone[t]]}"></span>${t}</span>`;
const FromApp = `<span class="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">${ic('sparkles', 'size-3')}From the app</span>`;
const Chips = (items, active) => `<div class="flex flex-wrap gap-1.5">${items.map((t, i) => `<span class="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-ctrl/40 glass text-foreground'}">${t}</span>`).join('')}</div>`;
const Row = (n, sub, right, i, extra = '') => `<div class="flex items-center gap-3 py-2.5 ${i ? 'border-t border-border' : ''}">${Av(n.split(' ').map((w) => w[0]).join('').slice(0, 2), 'zinc')}<div class="min-w-0 flex-1"><div class="flex items-center gap-1.5 truncate text-[14.5px] font-medium">${n}</div><div class="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-muted-foreground">${sub}</div></div>${right}${extra}</div>`;
const Split = (rows) => `<div class="flex flex-col">${rows.map(([l, n, sub], i) => `<div class="flex items-center gap-3 py-2 ${i ? 'border-t border-border' : ''}"><span class="flex-1 text-[14px]">${l}${sub ? `<div class="text-[12px] text-muted-foreground">${sub}</div>` : ''}</span><span class="font-mono text-[14px] tabular-nums">${n}</span></div>`).join('')}</div>`;

// ================= FLOW 1: on a phone =================
const f1 = [
  Screen(1, 'Bring in app users', 'In Bring in, take out. It shows what it will add before anything is saved: each team’s owner, at the stage their plan says.', Phone(`
    ${TopBar('CRM')}
    <h2 class="font-display text-[24px] leading-tight">Bring in, take out</h2>
    <div class="mt-4">${Card(`${CardHeader('People using Urganize', 'Each team’s owner, as a lead')}<div class="px-4 pb-4">
      ${Split([['Paying', '9', 'Go to Paying'], ['On a trial', '6', 'Go to Trial'], ['Stopped paying', '2', 'Go to Lost, reason “Stopped paying”'], ['Never paid', '24', 'Go to New']])}
      <div class="mt-3">${Alert('', '6 are already in the CRM. They get linked to their team, not copied. Our own accounts are left out.', { icon: 'info' })}</div>
      <div class="mt-4">${Button('Add 41 people', { cls: 'w-full h-11' })}</div>
      <div class="mt-2 text-center text-[12.5px] text-muted-foreground">Nothing is sent to them.</div></div>`)}</div>`)),

  Screen(2, 'Done, and undoable', 'One save, so one Undo takes it all back. Each person gets a note saying when they joined and on which plan.', Phone(`
    ${TopBar('CRM')}
    <h2 class="font-display text-[24px] leading-tight">Bring in, take out</h2>
    <div class="mt-4">${Card(`<div class="p-3.5"><div class="flex items-center justify-between"><div class="flex items-center gap-1.5 text-[15px] font-semibold">${ic('circle-check', 'size-4 text-primary')}Added 41 people</div><span class="text-[13px] font-medium text-primary">Undo</span></div><div class="mt-1 text-[13px] text-muted-foreground">6 more linked to their team.</div></div>`)}</div>
    <div class="mt-4 text-sm font-semibold">Just added</div>
    <div class="mt-2">${Card(`<div class="px-4">${[['Seyi Martins', `Northside Music · Paying`, 'Manager'], ['Halima Yusuf', `Arewa Sounds · Trial`, 'Label'], ['Tunde Ojo', `No company · New`, 'Artist'], ['Grace Eze', `Eze Music · Lost`, 'Manager']].map(([n, s, t], i) => Row(n, s, Type(t), i)).join('')}</div>`)}</div>
    <div class="mt-2 px-1 text-[12.5px] text-muted-foreground">Type is guessed from what they picked at sign-up. Change it on their page.</div>`)),

  Screen(3, 'A note says the type', 'Write “runs a label” or “manages 3 artists” and the type is filled in. It shows on what it saved, so you can fix it.', Phone(`
    ${CrmHead(0)}
    <div class="mt-4">${NoteBox('')}</div>
    <div class="mt-3">${Saved('Saved, new person', [
      Field('user', 'Person', 'Halima Yusuf'),
      Field('building-2', 'Company', 'Arewa Sounds'),
      Field('tag', 'Kind', Kind('Lead')),
      Field('shapes', 'Type', Type('Label')),
      Field('flag', 'Stage', 'Talking'),
      Field('calendar', 'Next', 'Call, Mon 7 Dec'),
    ], 'TO')}</div>`)),

  Screen(4, 'Filter by type', 'People, then the type chips. Counts show where the pipeline is: here, few labels.', Phone(`
    ${CrmHead(1)}
    <div class="mt-3">${Input('', { placeholder: 'Search people, companies, notes', icon: 'search' })}</div>
    <div class="mt-3">${Chips(['Every type', 'Manager 18', 'Label 6', 'Artist 21', 'Distributor 1'], 2)}</div>
    <div class="mt-3">${Card(`<div class="px-4">${[['Halima Yusuf', 'Arewa Sounds · Talking', 'TO'], ['Dayo', 'Bright Lane Records · New', 'OW'], ['Kemi Ade', 'Kora Records · Paying', 'KE'], ['Bola Peters', 'Southline · Trial', 'OW']].map(([n, s, w], i) => Row(n, s, Who(w), i)).join('')}</div>`)}</div>`)),
];

// ================= FLOW 2: on a computer =================
const TCol = (name, n, cards) => `<div class="flex min-w-0 flex-1 flex-col gap-2"><div class="flex items-center justify-between px-0.5 text-[13px] font-semibold">${name}<span class="font-mono tabular-nums text-muted-foreground">${n}</span></div>${cards.map(([nm, co, who, type, next, late]) => `<div class="rounded-lg border border-ctrl/40 glass p-2.5"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="truncate text-[13.5px] font-medium">${nm}</div><div class="truncate text-[12px] text-muted-foreground">${co}</div></div>${Who(who, 'h-5 w-5 text-[9px]')}</div><div class="mt-2 flex items-center justify-between gap-2">${Type(type)}<span class="truncate font-mono text-[11.5px] ${late ? 'font-medium text-warn' : 'text-muted-foreground'}">${next}</span></div></div>`).join('')}</div>`;

const board = `
  <div class="flex items-end justify-between gap-4">
    <div><h1 class="font-display text-[28px] leading-tight">CRM</h1><div class="mt-1 flex items-center gap-2 text-[13px] text-muted-foreground">${Stack(['OW', 'TO', 'KE'])}<span>Oyin, Tobi and Kemi use this</span></div></div>
    ${Input('', { placeholder: 'Search people and notes', icon: 'search', cls: 'h-9 w-[260px] text-sm' })}
  </div>
  <div class="mt-5 grid grid-cols-5 gap-3">${[['users', '46', 'Managers and labels'], ['mic-vocal', '21', 'Artists'], ['flask-conical', '6', 'On a trial'], ['badge-check', '9', 'Paying'], ['alarm-clock', '1', 'Late']].map(([i, v, l]) => Kpi(i, v, l)).join('')}</div>
  <div class="mt-5 flex items-center justify-between gap-3"><div class="w-[400px]">${Tabs(['All', 'Leads', 'Investors', 'Partners', 'Press'], 1)}</div><div class="w-[180px]">${Tabs(['Everyone', 'Mine'], 0)}</div></div>
  <div class="mt-3">${Chips(['Every type', 'Manager 18', 'Label 6', 'Artist 21', 'Distributor 1', 'Other 3'], 0)}</div>
  <div class="mt-4 flex gap-2.5">
    ${TCol('New', 24, [['Tunde Ojo', 'No company', 'KE', 'Artist', 'No date'], ['Dayo', 'Bright Lane Records', 'OW', 'Label', 'No date']])}
    ${TCol('Talking', 8, [['Halima Yusuf', 'Arewa Sounds', 'TO', 'Label', 'Mon 7 Dec'], ['Ada Nwosu', 'Kora Sound', 'KE', 'Manager', '19d quiet', true]])}
    ${TCol('Demo booked', 3, [['Chidi Obi', 'Obi & Co', 'TO', 'Manager', '15:00']])}
    ${TCol('Trial', 6, [['Bola Peters', 'Southline', 'OW', 'Label', 'Ends Fri'], ['Ife Daniels', 'Self managed', 'KE', 'Artist', 'Ends Tue']])}
    ${TCol('Paying', 9, [['Seyi Martins', 'Northside Music', 'OW', 'Manager', 'Pro'], ['Kemi Ade', 'Kora Records', 'KE', 'Label', 'Label']])}
    ${TCol('Lost', 2, [['Grace Eze', 'Eze Music', 'OW', 'Manager', 'Stopped']])}
  </div>
  <div class="mt-3 text-[12.5px] text-muted-foreground">The tiles count leads by type. “Managers and labels” is who we sell to first.</div>`;

const TL2 = (icon, date, who, body) => `<div class="relative flex gap-3 pb-5"><span class="z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ctrl/40 glass text-muted-foreground">${ic(icon, 'size-3.5')}</span><div class="min-w-0 flex-1 pt-0.5"><div class="font-mono text-[12px] text-muted-foreground">${date} · ${who}</div><div class="mt-1 text-[14px] leading-relaxed">${body}</div></div></div>`;
const person = `
  <div class="flex items-center gap-2 text-[13px] text-muted-foreground">${ic('chevron-left', 'size-4')}CRM</div>
  <div class="mt-3 grid grid-cols-[minmax(0,1fr)_320px] gap-5">
    <div>
      <div class="flex items-center gap-3.5">${Av('HY', 'violet', 'h-14 w-14 text-[18px]')}<div class="min-w-0 flex-1"><h1 class="font-display text-[28px] leading-tight">Halima Yusuf</h1><div class="mt-0.5 flex items-center gap-2 text-[13px] text-muted-foreground">Arewa Sounds ${Kind('Lead')} ${Type('Label')}</div></div>${Button('Trial', { v: 'outline', iconRight: 'chevron-down' })}</div>
      <div class="mt-5">${Card(`${CardHeader('Next step', '')}<div class="flex items-center gap-3 px-4 pb-4">${Checkbox(false)}<div class="flex-1"><div class="text-[14px]">Call Halima before her trial ends</div><div class="font-mono text-[12px] text-muted-foreground">Mon 7 Dec</div></div>${Who('TO')}</div>`)}</div>
      <div class="mt-5 text-[13px] font-semibold">History</div>
      <div class="relative mt-3"><div class="absolute bottom-6 left-4 top-2 w-px bg-border"></div>
        ${TL2('pencil-line', '3 Dec', 'Tobi', 'Runs a small label, 4 artists. Trying it for the Harmattan EP.')}
        ${TL2('sparkles', '1 Dec', 'from the app', 'Started a trial as team Arewa Sounds.')}
        ${TL2('sparkles', '28 Nov', 'from the app', 'Joined the app as team Arewa Sounds. Picked “I manage artists” at sign-up.')}
      </div>
    </div>
    <div class="flex flex-col gap-4">
      ${Card(`${CardHeader('Details', '', '<span class="text-[13px] font-medium">Edit</span>')}<div class="px-4 pb-3">
        ${Field('shapes', 'Type', `<span class="flex items-center justify-between">${Type('Label')}<span class="text-[12px] font-normal text-muted-foreground">was Manager</span></span>`)}
        ${Field('user-round-check', 'Looks after', 'Tobi')}
        ${Field('mail', 'Email', 'halima@arewasounds.ng')}
        ${Field('map-pin', 'City', 'Kano')}
        ${Field('sparkles', 'Added', 'From the app, 28 Nov')}</div>`)}
      ${Card(`${CardHeader('In the app', '')}<div class="px-4 pb-4"><div class="flex items-center gap-3">${Av('AS', 'zinc')}<div class="flex-1"><div class="text-[14px] font-medium">Arewa Sounds</div><div class="text-[12.5px] text-muted-foreground">Trial, ends Fri · 2 people · 1 rollout</div></div></div><div class="mt-3 text-[13px] font-medium text-primary">Open in Teams</div></div>`)}
    </div>
  </div>`;

const typePicker = `
  <div class="mx-auto max-w-[460px] pt-10">${Card(`${CardHeader('Change type', 'Halima Yusuf')}<div class="flex flex-col gap-2 px-4 pb-4">
    ${[['briefcase', 'Manager', 'Runs one or more artists'], ['disc-3', 'Label', 'A record label, any size'], ['mic-vocal', 'Artist', 'Runs their own career'], ['truck', 'Distributor', 'Delivers music to stores'], ['circle-dashed', 'Other', 'Anyone else']].map(([i, t, d]) => OptionCard(i, t, d, t === 'Label')).join('')}
    <div class="mt-2 flex justify-end gap-2">${Button('Cancel', { v: 'ghost' })}${Button('Save')}</div></div>`)}</div>`;

const f2 = [
  DScreen(5, 'The Leads board, by type', 'Type chips above the board, and a type on every card. The first two tiles split who we sell to (managers and labels) from artists.', Desktop(board)),
  DScreen(6, 'A person who came from the app', 'The type sits next to the kind. History shows when they joined and when their trial started, written by the app.', Desktop(person)),
  DScreen(7, 'Change the type', 'From Edit on their page. One tap. Only leads have a type; investors, partners and press keep their role line.', Desktop(typePicker)),
];

// ================= PAGE =================
const decisions = [
  ['App users in the CRM', 'One button adds each team’s owner as a lead, linked to their team. Nothing is sent to them. One Undo takes it back.'],
  ['Stage from their plan', 'Paying goes to Paying, a trial to Trial, stopped paying to Lost, never paid to New. After that it moves by itself, as today.'],
  ['A type on every lead', 'Manager, Label, Artist, Distributor or Other. The AI fills it from notes; app users get a guess from what they picked at sign-up.'],
  ['Filter and count by type', 'Chips on the board and the People list, and tiles that split managers and labels from artists.'],
];
const uiChanges = [
  ['See before it saves', 'The bring-in card shows the split by stage before you tap.'],
  ['Type is a quiet chip', 'A dot and a word, so it reads without fighting the stage or the kind.'],
  ['Where it came from', '“From the app” on people added this way, so nobody wonders who typed them in.'],
];
const asks = [
  ['Type only on leads, with these five: Manager, Label, Artist, Distributor, Other?', 'Recommended: yes. Investors, partners and press keep their role line.'],
  ['Stages for app users: Paying, Trial, Lost (“Stopped paying”) and New, as on screen 1?', 'Recommended: yes.'],
  ['From now on, add every new sign-up as a New lead by itself?', 'Recommended: yes. It is checked when the CRM opens, like the trial and paying moves, so nothing new runs in the background.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CRM users and types</title>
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
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">CRM: app users, and a type on each lead</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Two additions to the CRM. Bring everyone already using Urganize in as leads, at the right stage. And say what each lead is: a manager, a label, an artist or a distributor. Names and numbers are made up.</p>


    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>

    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than today’s UI</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 2', 'On a phone', 'Admin, then CRM.', f1)}
  ${Flow('Part 2 of 2', 'On a computer', 'The Leads board and a person page.', f2)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured from the code:</b> sign-up asks each person what they are (artist, manager, artist and manager, team member), and every team has a plan state (paying, trial, stopped paying, never paid). Both are already stored.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not measured:</b> the real counts. 41, 9, 6 and so on are made up; the real numbers show on screen 1 when it runs.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> sign-up has no “label” answer, so labels start as Manager or Other until someone changes them or a note says so.</li>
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
