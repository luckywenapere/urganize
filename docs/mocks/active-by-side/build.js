// Builds docs/mocks/active-by-side/mock.html from shadcn/ui (new-york) class strings,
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
    <div class="glass70 absolute bottom-3 left-3 right-3 z-10 flex h-14 items-stretch gap-0.5 rounded-full border border-ctrl/40 px-1.5 py-1 shadow-lg">${[['layout-dashboard', 'Overview'], ['users', 'Teams'], ['contact-round', 'CRM'], ['mail', 'Emails'], ['ellipsis', 'More']].map(([i, l]) => `<span class="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-medium ${l === 'Overview' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}">${ic(i, 'size-[18px]')}${l}</span>`).join('')}</div>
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

// ================= Weekly active by side (made-up numbers) =================
const WALL = path.join(__dirname, '../founder-crm');
const weeks = ['14 Sep','21 Sep','28 Sep','5 Oct','12 Oct','19 Oct','26 Oct','2 Nov','9 Nov','16 Nov','23 Nov','30 Nov'];
const team = [41, 44, 47, 52, 55, 53, 50, 48, 46, 44, 42, 38];
const cur  = [ 6,  7,  6,  8,  7,  9,  8, 11, 13, 15, 17, 21];
const TEAM_C = 'bg-primary';
const CUR_C = 'bg-amber-500 dark:bg-amber-400';
const Dot = (c) => `<span class="h-2.5 w-2.5 shrink-0 rounded-[3px] ${c}"></span>`;

function Chart({ h = 180, compact = false, show = weeks.length } = {}) {
  const max = 70;
  const i0 = weeks.length - show;
  const cols = weeks.slice(i0).map((w, k) => {
    const i = i0 + k; const t = team[i], c = cur[i], tot = t + c; const last = i === weeks.length - 1;
    return `<div class="flex min-w-0 flex-1 flex-col items-center gap-1">
      <span class="font-mono text-[10.5px] tabular-nums ${last ? 'font-medium text-foreground' : 'text-muted-foreground'}">${tot}</span>
      <div class="flex w-full flex-col justify-end" style="height:${h}px">
        <div class="mx-auto flex w-full ${compact ? 'max-w-[18px]' : 'max-w-[34px]'} flex-col overflow-hidden rounded-[4px] ${last ? 'opacity-70 outline-dashed outline-1 outline-offset-1 outline-ctrl/60' : ''}">
          <div class="${CUR_C}" style="height:${(c / max) * h}px"></div>
          <div class="${TEAM_C}" style="height:${(t / max) * h}px"></div>
        </div>
      </div>
      <span class="whitespace-nowrap font-mono text-[10px] text-muted-foreground ${compact && k % 2 ? 'invisible' : ''}">${last ? 'Now' : compact ? w.split(' ')[0] + '/' + ({Sep:9,Oct:10,Nov:11}[w.split(' ')[1]]) : w}</span>
    </div>`;
  }).join('');
  return `<div class="flex items-end gap-1">${cols}</div>`;
}

const Change = (now, before) => {
  const d = now - before;
  if (d === 0) return `<span class="font-mono text-[12px] text-muted-foreground">same</span>`;
  return `<span class="inline-flex items-center gap-0.5 font-mono text-[12px] ${d < 0 ? 'text-warn' : 'text-primary'}">${ic(d < 0 ? 'arrow-down-right' : 'arrow-up-right', 'size-3.5')}${d < 0 ? d : '+' + d}</span>`;
};

const Legend = (cls = '') => `<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground ${cls}"><span class="flex items-center gap-1.5">${Dot(TEAM_C)}Artists, managers, labels</span><span class="flex items-center gap-1.5">${Dot(CUR_C)}Curators</span><span class="flex items-center gap-1.5"><span class="font-mono text-[11px] text-foreground">59</span>Total, on top</span></div>`;

const SideRow = (dot, label, now, before) => `<div class="flex items-center justify-between gap-3 py-2"><span class="flex items-center gap-2 text-[14px]">${Dot(dot)}${label}</span><span class="flex items-center gap-2"><span class="font-mono text-[18px] font-medium tabular-nums">${now}</span>${Change(now, before)}</span></div>`;

const InfoI = () => `<span class="text-muted-foreground">${ic('info', 'size-3.5')}</span>`;

const ChartCard = ({ compact = false } = {}) => Card(`
  ${CardHeader(`<span class="flex items-center gap-1.5">Weekly active people, by side ${InfoI()}</span>`, 'Monday to Sunday, Lagos time. This week is not over yet, so its bar is lighter.')}
  <div class="px-4 pb-4">
    <div class="mb-3 rounded-lg border border-warn/30 bg-warn/[.08] px-3 py-2 text-[13.5px] leading-snug">${ic('trending-down', 'size-4 inline -mt-0.5 mr-1 text-warn')}Artists, managers, labels fell 6 weeks running. Curators rose 5 weeks running.</div>
    <div class="${compact ? '' : 'grid grid-cols-[1fr_230px] gap-6'}">
      <div>${Chart({ h: compact ? 140 : 190, compact, show: compact ? 8 : 12 })}${Legend('mt-3')}</div>
      <div class="${compact ? 'mt-4 border-t border-border pt-2' : 'border-l border-border pl-5'}">
        <div class="pb-1 text-[12px] font-medium text-muted-foreground">This week so far, against last week</div>
        ${SideRow(TEAM_C, 'Artists, managers, labels', 38, 42)}
        ${Separator()}
        ${SideRow(CUR_C, 'Curators', 21, 17)}
        ${Separator()}
        <div class="flex items-center justify-between py-2"><span class="text-[14px] font-medium">Total</span><span class="flex items-center gap-2"><span class="font-mono text-[18px] font-medium tabular-nums">59</span>${Change(59, 59)}</span></div>
      </div>
    </div>
  </div>`);

const CameBack = () => Card(`
  ${CardHeader(`<span class="flex items-center gap-1.5">Came back ${InfoI()}</span>`, 'Active 3 or more weeks in a row, up to this week or last week.')}
  <div class="px-4 pb-4">
    <div class="grid grid-cols-2 gap-3">
      <div class="rounded-lg border border-border bg-background/50 p-3"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${Dot(TEAM_C)}Artists, managers, labels</div><div class="mt-1.5 font-mono text-[26px] font-medium leading-none tabular-nums">14</div><div class="mt-1.5 text-[12px] text-muted-foreground">of 38 active this week</div></div>
      <div class="rounded-lg border border-border bg-background/50 p-3"><div class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${Dot(CUR_C)}Curators</div><div class="mt-1.5 font-mono text-[26px] font-medium leading-none tabular-nums">9</div><div class="mt-1.5 text-[12px] text-muted-foreground">of 21 active this week</div></div>
    </div>
  </div>`);

const curators = [
  ['Soundwave Spotlight', 'Tola A.', 9, 'Today', 'amber'],
  ['BLVK Radiodaily', 'Dayo K.', 6, 'Today', 'violet'],
  ['SoundRise Uncovered', 'Ife O.', 4, 'Yesterday', 'sky'],
  ['Afro Fresh Finds', 'Chidi N.', 2, '3 days ago', 'rose'],
  ['Lagos Late Night', 'Bisi M.', 1, '9 days ago', 'green'],
];
const pattern = (wk) => ({ 9: [0,1,1,0,1,1,1,1,0,1,1,1], 6: [0,0,0,1,0,1,0,1,1,0,1,1], 4: [0,0,0,0,0,0,1,0,0,1,1,1], 2: [0,0,0,0,0,0,0,0,0,0,1,1], 1: [0,0,0,0,0,0,0,0,0,0,1,0] }[wk]).map(Boolean);
const initials = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

const CuratorList = ({ compact = false, rows = curators } = {}) => Card(`
  ${CardHeader('Curators active in the last 2 weeks', `${rows.length} people, newest first. Draft email opens the email page. Nothing is sent until you press Send.`)}
  <div class="px-4 pb-2">
    ${compact ? '' : `<div class="grid grid-cols-[1fr_150px_130px_130px] gap-3 border-b border-border pb-2 text-[12px] font-medium text-muted-foreground"><span>Curator</span><span>Weeks active, of 12</span><span>Last active</span><span></span></div>`}
    ${rows.map(([page, who, wk, last, t], i) => compact
      ? `<div class="flex items-center gap-3 py-3 ${i ? 'border-t border-border' : ''}">${Av(initials(page), t)}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium">${page}</div><div class="font-mono text-[12px] text-muted-foreground">${wk} of 12 weeks · ${last}</div></div><button class="${btnBase} ${btnV.ghost} h-11 w-11 text-muted-foreground" aria-label="Draft email">${ic('mail')}</button></div>`
      : `<div class="grid grid-cols-[1fr_150px_130px_130px] items-center gap-3 py-2.5 ${i ? 'border-t border-border' : ''}"><span class="flex min-w-0 items-center gap-2.5">${Av(initials(page), t)}<span class="min-w-0"><span class="block truncate text-[14px] font-medium">${page}</span><span class="block truncate text-[12px] text-muted-foreground">${who}</span></span></span><span class="flex items-center gap-2"><span class="flex gap-[2px]">${pattern(wk).map((on) => `<span class="h-3 w-[5px] rounded-[1px] ${on ? CUR_C : 'bg-muted'}"></span>`).join('')}</span><span class="font-mono text-[12px] tabular-nums">${wk}</span></span><span class="font-mono text-[12.5px]">${last}</span><span class="text-right">${Button('Draft email', { v: 'outline', s: 'sm', icon: 'mail' })}</span></div>`).join('')}
  </div>`);

const EmptyCurators = () => Card(`${CardHeader('Curators active in the last 2 weeks', '')}<div class="px-4 pb-5 pt-2 text-center"><div class="mx-auto grid h-10 w-10 place-items-center rounded-full bg-muted text-muted-foreground">${ic('users')}</div><div class="mt-2 text-[14px] font-medium">No curator has been active in 2 weeks</div><div class="mt-0.5 text-[13px] text-muted-foreground">They show here as soon as one opens the app.</div></div>`);
const ErrorCard = () => Alert('Couldn’t work out the split', 'The rest of the Overview still loaded. It tries again in a minute.', { icon: 'triangle-alert', v: 'warn' });

// The rest of today's Overview, kept faint so the new part stands out.
const OldOverview = () => `<div class="opacity-45">
  <div class="grid grid-cols-6 gap-3">${[['Online now', '4'], ['Active today', '23'], ['Active yesterday', '31'], ['Total users', '412'], ['Visits today', '57'], ['Visits all time', '9,830']].map(([l, v]) => `<div class="rounded-xl border border-ctrl/40 glass p-3"><div class="text-[12px] text-muted-foreground">${l}</div><div class="mt-1 font-mono text-[20px]">${v}</div></div>`).join('')}</div>
  <div class="mt-4 grid grid-cols-2 gap-4">${Card('<div class="p-4"><div class="font-semibold">Today</div><div class="mt-2 h-16 rounded bg-muted/60"></div></div>')}${Card('<div class="p-4"><div class="font-semibold">This week</div><div class="mt-2 h-16 rounded bg-muted/60"></div></div>')}</div>
</div>`;

const NewTag = `<span class="ml-2 rounded-md bg-primary/15 px-1.5 py-0.5 align-middle text-[11px] font-semibold text-primary">New</span>`;
const SectionHead = `<div class="mb-3 mt-8 flex items-center justify-between"><div class="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">Who is active, by side${NewTag}</div><span class="text-[12.5px] text-muted-foreground">Our own accounts left out</span></div>`;

const desktopMain = `<div class="flex items-center justify-between"><h2 class="font-display text-[28px]">Overview</h2><span class="font-mono text-[12px] text-muted-foreground">Updated 20s ago</span></div>
  <div class="mt-4">${OldOverview()}</div>
  ${SectionHead}
  ${ChartCard()}
  <div class="mt-4 grid grid-cols-[340px_1fr] gap-4 items-start">${CameBack()}${CuratorList()}</div>`;

const PhoneAdmin = (content) => Phone(content).replace("l === 'CRM'", "l === 'Overview'");
const phoneHead = `<div class="flex h-11 items-center justify-between"><span class="font-display text-[24px] leading-none">Overview</span><span class="font-mono text-[11px] text-muted-foreground">Updated 20s ago</span></div>`;

const f1 = [
  Screen(1, 'The chart', 'Under This week. Two colours, the total on top of each bar, and this week against last week below it. Phone shows the last 8 weeks.', Phone(`${phoneHead}<div class="mt-2 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Who is active, by side${NewTag}</div><div class="mt-2">${ChartCard({ compact: true })}</div>`).replace(/l === 'CRM'/, "l === 'Overview'")),
  Screen(2, 'Came back, and who to reach', 'Scroll on. People who keep coming back, then the curators to message, newest first. The mail button drafts an email.', Phone(`${phoneHead}<div class="mt-2">${CameBack()}</div><div class="mt-3">${CuratorList({ compact: true, rows: curators.slice(0, 4) })}</div>`)),
  Screen(3, 'Empty and error', 'No curator in 2 weeks says so plainly. If the numbers fail, the rest of the Overview still shows.', Phone(`${phoneHead}<div class="mt-3">${EmptyCurators()}</div><div class="mt-3">${ErrorCard()}</div>`)),
];

const f2 = [DScreen(4, 'On a computer', 'The same three parts under the Overview you have today (faded here). Chart full width, then Came back beside the curator list.', Desktop(desktopMain, { url: 'studio.urganize.app/admin', nav: 'Overview' }))];

const decisions = [
  ['Where it lives', 'The admin Overview, below This week. Phone and computer. Admin only, no customer sees it.'],
  ['What "active" means', 'The same as the Metrics weekly chart: did something, opened the app, signed in, or had it on screen. Monday to Sunday, Lagos time.'],
  ['Who is a curator', 'An account that only uses the curator side. Everyone else, including invited teammates, producers and people who never answered Who are you?, is in Artists, managers, labels.'],
  ['Who is left out', 'Our own accounts, the same list the Metrics chart leaves out.'],
];
const asks = [
  ['Curators who also run releases: count them on the artist side?', 'Yes (recommended): they can pay, so they belong with the paying side. The info icon says how many there are. No: count them as curators.'],
  ['"Came back" means a run of 3 or more weeks that is still going (ends this week or last)?', 'Yes (recommended). No: any run of 3 weeks in the last 12, even one that stopped.'],
  ['Approve the mock?', 'Yes and I build it behind a new flag, on.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekly active by side, mock</title>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 4 Dec 2026 · issue #1545</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">Who is active each week: curators or the paying side</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">A new part of the admin Overview. It splits weekly active people into Curators and Artists, managers, labels, shows who keeps coming back, and lists the curators to reach out to. Names and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Part 1 of 2', 'On a phone', 'Admin, Overview, scroll past This week.', f1)}
  ${Flow('Part 2 of 2', 'On a computer', 'The admin Overview at studio.urganize.app/admin.', f2)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured in the code:</b> the Metrics weekly chart already counts Monday to Sunday Lagos weeks with the wide meaning of active, and leaves out our own accounts by email. A curator-only account is marked by its account role, which is set when they join through the curator invite, so the curator split does not depend on anyone answering a question.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not measured yet:</b> how many active people have no Who are you? answer. I could not read the live database from this session. It does not change the two groups here, only a finer split into artist, manager and label.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> all numbers and names in these screens.</li>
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
const inline = (name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(WALL, name)).toString('base64');
const cssWithPictures = css.replace(/url\((['"]?)day\.webp\1\)/g, `url('${inline('day.webp')}')`).replace(/url\((['"]?)night-sky\.webp\1\)/g, `url('${inline('night-sky.webp')}')`);
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${cssWithPictures}</style>`));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
