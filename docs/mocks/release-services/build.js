// Builds docs/mocks/release-services/mock.html from shadcn/ui (new-york) class strings,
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
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 bg-background wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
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

// ================= Release services mock (#1484) =================
const Logo = (txt, tone) => `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[13px] font-bold ${tone}">${txt}</span>`;
const L = {
  trm: Logo('TRM', 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'),
  alt: Logo(ic('link', 'size-5'), 'bg-sky-500/15 text-sky-700 dark:text-sky-300'),
  pitch: Logo(ic('list-music', 'size-5'), 'bg-violet-500/15 text-violet-700 dark:text-violet-300'),
  mkt: Logo(ic('megaphone', 'size-5'), 'bg-amber-500/15 text-amber-700 dark:text-amber-300'),
  fan: Logo(ic('hand-coins', 'size-5'), 'bg-rose-500/15 text-rose-700 dark:text-rose-300'),
  opp: Logo(ic('briefcase', 'size-5'), 'bg-primary/15 text-primary'),
};

// One service row: logo, name, one line, status, one action.
const Svc = ({ logo, name, by, line, status = '', action = '', first, muted }) =>
  `<div class="flex items-center gap-3 py-3 ${first ? '' : 'border-t border-border'}">
    <span class="${muted ? 'opacity-50 grayscale' : ''}">${logo}</span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2"><span class="truncate text-[15px] font-semibold">${name}</span>${status}</div>
      <div class="truncate text-[12.5px] text-muted-foreground">${by ? `${by} · ` : ''}${line}</div>
    </div>
    ${action}
  </div>`;

const Section = (title, sub, rows) =>
  `<div class="mt-5"><div class="flex items-baseline justify-between"><div class="text-sm font-semibold">${title}</div><div class="text-[12px] text-muted-foreground">${sub}</div></div>
  <div class="mt-2">${Card(`<div class="px-4">${rows.map((r, i) => Svc({ ...r, first: i === 0 })).join('')}</div>`)}</div></div>`;

const Chev = `<span class="text-muted-foreground">${ic('chevron-right')}</span>`;

const RolloutHead = (tab) => `
  ${TopBar('Rollouts', IconBtn('ellipsis'))}
  ${Title(Cover('rain'), 'Lagos Rain', 'Ayo Banks · Single · Fri 22 Jan')}
  <div class="mt-4">${Tabs(['Plan', 'Services', 'Notes'], tab)}</div>`;

const rolloutRows = {
  out: [
    { logo: L.trm, name: 'Send to stores', by: 'TRM', line: 'Spotify, Apple and more', status: Badge('2 to fix', 'warn'), action: Chev },
    { logo: L.alt, name: 'Smart link', by: 'Altlink', line: 'One link, every store', status: Badge('Needs a UPC', 'outline'), action: Chev },
  ],
  heard: [
    { logo: L.pitch, name: 'Playlist pitching', line: '6 curators fit this song', action: Chev },
    { logo: L.mkt, name: 'Marketing and PR', line: 'Ads, press, radio, creators', action: Button('Ask', { v: 'outline', s: 'sm' }) },
  ],
  paid: [
    { logo: L.fan, name: 'Fan tips', by: 'Fanlly', line: 'Fans tip Ayo in naira', action: `<span class="text-muted-foreground">${ic('external-link')}</span>` },
  ],
};

const HubBody = (rows) =>
  Section('Get it out', 'Stores and links', rows.out) +
  Section('Get it heard', 'Pitching and promotion', rows.heard) +
  Section('Get paid', 'Money from fans', rows.paid);

// --- marketing request sheet ---
const Check = (t, on) => `<div class="flex items-center gap-2.5 py-1.5 text-[15px]">${Checkbox(on)}${t}</div>`;
const mktSheet = Drawer(`
  <div class="flex items-center gap-3">${L.mkt}<div><div class="text-lg font-semibold tracking-tight">Marketing and PR</div><div class="text-[13px] text-muted-foreground">For Lagos Rain · out Fri 22 Jan</div></div></div>
  ${Label('What do you need?', 'mt-5 mb-1.5')}
  ${Check('Social ads', true)}${Check('Press and blogs', true)}${Check('Radio', false)}${Check('Creators and TikTok', true)}
  ${Label('Budget', 'mt-4 mb-2')}${ToggleGroup(['Under ₦100k', '₦100k to ₦500k', 'Over ₦500k', 'Not sure'], 1)}
  <div class="mt-4">${Alert('', 'Vetted marketers on Urganize see this and reply with a plan and a price. Nothing is paid until you say yes.', { icon: 'shield-check' })}</div>
  <div class="mt-4">${Button('Send request', { cls: 'w-full h-11' })}</div>`);

// --- opportunities for this release ---
const OppRow = (kind, title, who, when, why, first) =>
  `<div class="py-3.5 ${first ? '' : 'border-t border-border'}">
    <div class="flex items-center gap-2">${Badge(kind, 'outline')}<span class="text-[12.5px] text-muted-foreground">${when}</span></div>
    <div class="mt-1.5 text-[15px] font-semibold">${title}</div>
    <div class="text-[12.5px] text-muted-foreground">${who}</div>
    <div class="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-primary">${ic('sparkles', 'size-3.5 mt-0.5')}${why}</div>
    <div class="mt-2.5 flex gap-2">${Button('Save', { s: 'sm', icon: 'bookmark' })}${Button('Not for us', { v: 'ghost', s: 'sm' })}</div>
  </div>`;

const f1 = [
  Screen(1, 'A Services tab on every rollout', 'Next to Plan. Everything that helps this song travel, in three groups. Each row shows where it stands and one action.', Phone(`
    ${RolloutHead(1)}
    ${HubBody(rolloutRows)}`)),
  Screen(2, 'Ask for marketing help', 'Tick what you need and a budget range. No price list, no checkout. Vetted marketers on Urganize reply.', Phone(`
    ${RolloutHead(1)}${HubBody(rolloutRows)}`, { overlay: mktSheet })),
  Screen(3, 'The request lives on the rollout', 'The row shows it was sent and when to expect a reply. A task goes into the plan, so the team sees it too.', Phone(`
    ${RolloutHead(1)}
    ${Section('Get it heard', 'Pitching and promotion', [
      rolloutRows.heard[0],
      { logo: L.mkt, name: 'Marketing and PR', line: '1 reply · more by Wed 4 Dec', status: Badge('1 reply', 'success'), action: Chev },
    ])}
    <div class="mt-4">${Alert('Added to the plan', '“Review marketing options” for Kemi, due Wed 4 Dec.', { icon: 'circle-check', v: 'success' })}</div>
    ${Section('Get paid', 'Money from fans', rolloutRows.paid)}`)),
];

// ================= FLOW 2: project =================
const projRows = {
  out: [
    { logo: L.trm, name: 'Send to stores', by: 'TRM', line: 'Needs a release day', action: `<span class="text-muted-foreground">${ic('lock', 'size-4')}</span>`, muted: true },
    { logo: L.alt, name: 'Smart link', by: 'Altlink', line: 'Needs a release day', action: `<span class="text-muted-foreground">${ic('lock', 'size-4')}</span>`, muted: true },
  ],
  heard: [
    { logo: L.mkt, name: 'Marketing and PR', line: 'Plan it early. Ask for help', action: Button('Ask', { v: 'outline', s: 'sm' }) },
  ],
  paid: [
    { logo: L.fan, name: 'Fan tips', by: 'Fanlly', line: 'Set it up before release', action: `<span class="text-muted-foreground">${ic('external-link')}</span>` },
  ],
};

const f2 = [
  Screen(4, 'The same tab on a project', 'Before a release day, the store rows wait with a lock and say why. Marketing and fan tips stay open.', Phone(`
    ${TopBar('Ayo Banks', IconBtn('ellipsis'))}
    ${Title(Cover('gbese'), 'Gbese', 'Ayo Banks · Song stage')}
    <div class="mt-4">${Tabs(['Checklist', 'Services', 'Notes'], 1)}</div>
    ${HubBody(projRows)}
    <div class="mt-5">${Button('Pick a release day', { v: 'secondary', icon: 'calendar', cls: 'w-full' })}</div>`)),
];

// ================= Desktop =================
const Desktop = (inner) => `<div class="w-[1100px] max-w-full overflow-hidden rounded-xl border border-zinc-300 bg-background text-foreground shadow-2xl dark:border-zinc-800">
  <div class="flex h-9 items-center gap-1.5 border-b border-border bg-muted px-3"><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="ml-3 text-[12px] text-muted-foreground">studio.urganize.app/dashboard/releases/lagos-rain?tab=services</span></div>
  <div class="wp p-8">${inner}</div></div>`;

const DeskCard = (logo, name, by, line, status, action) => Card(`<div class="flex h-full flex-col p-4">
  <div class="flex items-start justify-between gap-2">${logo}${status}</div>
  <div class="mt-3 text-[15px] font-semibold">${name}</div>
  <div class="text-[12.5px] text-muted-foreground">${by}</div>
  <div class="mt-2 flex-1 text-[13px] leading-relaxed text-muted-foreground">${line}</div>
  <div class="mt-4">${action}</div></div>`, 'h-full');

const desk = Desktop(`
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-4">${Cover('rain', 'h-16 w-16')}<div><h2 class="font-display text-[30px] leading-tight">Lagos Rain</h2><div class="text-[13px] text-muted-foreground">Ayo Banks · Single · Fri 22 Jan · 51 days to go</div></div></div>
    <div class="w-[320px]">${Tabs(['Plan', 'Services', 'Notes'], 1)}</div>
  </div>
  ${[['Get it out', 'Stores and links', [
      DeskCard(L.trm, 'Send to stores', 'Therealmusic Distro', 'Spotify, Apple Music, Audiomack, Boomplay and more. 2 things to fix first: songwriter credits and cover art size.', Badge('2 to fix', 'warn'), Button('Fix and send', { s: 'sm' })),
      DeskCard(L.alt, 'Smart link', 'Altlink', 'One link that opens every store, with pre-saves before release day. Comes once the release has a UPC.', '', Button('Add UPC', { v: 'outline', s: 'sm' })),
    ]], ['Get it heard', 'Pitching and promotion', [
      DeskCard(L.pitch, 'Playlist pitching', 'Urganize curators', '6 curators take Afrobeats singles this month. Paid per pitch, in credits.', '', Button('See curators', { v: 'outline', s: 'sm' })),
      DeskCard(L.mkt, 'Marketing and PR', 'Vetted marketers', 'Ads, press, radio and creators. Say what you need and a budget range. Marketers on Urganize reply with a plan and a price.', Badge('1 reply', 'success'), Button('See reply', { v: 'outline', s: 'sm' })),
    ]], ['Get paid', 'Money from fans', [
      DeskCard(L.fan, 'Fan tips', 'Fanlly', 'Fans pay Ayo directly by transfer or card. Ayo keeps 75% of every tip.', '', Button('Open Fanlly', { v: 'outline', s: 'sm', iconRight: 'external-link' })),
    ]]].map(([t, s, cards]) => `<div class="mt-7"><div class="flex items-baseline gap-3"><div class="text-sm font-semibold">${t}</div><div class="text-[12px] text-muted-foreground">${s}</div></div><div class="mt-2.5 grid grid-cols-2 gap-3">${cards.join('')}</div></div>`).join('')}
`);


// ================= BEFORE / AFTER =================
const MONO = 'text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground';
const Tick = `<span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3')}</span>`;
const Todo = `<span class="h-5 w-5 shrink-0 rounded-full border-2 border-warn"></span>`;
const BRow = (mark, t, d, first) => `<div class="flex items-center gap-3 py-2.5 ${first ? '' : 'border-t border-border'}">${mark}<div class="min-w-0 flex-1"><div class="text-[15px]">${t}</div><div class="truncate text-[12.5px] text-muted-foreground">${d}</div></div></div>`;
const PillTabs = (items, on) => `<div class="mt-4 flex gap-1 rounded-full bg-muted p-1">${items.map((t, i) => `<span class="flex-1 rounded-full px-3 py-2 text-center text-sm font-semibold ${i === on ? 'bg-foreground text-background' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>`;

const beforeDistribute = Phone(`
  <div class="mt-2 flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-full border border-border bg-card text-muted-foreground">${ic('arrow-left')}</span><div><div class="${MONO}">Ayo Banks</div><div class="font-display text-lg leading-tight">Lagos Rain</div></div></div>
  ${PillTabs(['Stores', 'Smart link', 'Numbers'], 0)}
  <h3 class="mt-6 font-display text-[26px] leading-tight">2 things before it can go.</h3>
  <div class="text-[13px] text-muted-foreground">Single · Fri 22 Jan · All stores</div>
  <div class="mt-5 ${MONO}">Blocking</div>
  <div class="mt-1">${BRow(Todo, 'Credits', 'Add the songwriter', true)}${BRow(Todo, 'Cover art', 'Needs 3000 by 3000')}</div>
  <div class="mt-4 ${MONO}">Ready</div>
  <div class="mt-1">${BRow(Tick, 'Details', 'Genre, language, explicit', true)}${BRow(Tick, 'Rights', 'Country of recording')}</div>
  <div class="mt-4 ${MONO}">Partners</div>
  <div class="mt-2 flex gap-2">${['Therealmusic Distro', 'Fanlly'].map((p) => `<span class="rounded-md border border-border bg-card px-2.5 py-1.5 text-[12.5px]">${p}</span>`).join('')}</div>`);

const beforeProject = Phone(`
  ${TopBar('Ayo Banks', IconBtn('ellipsis'))}
  ${Title(Cover('gbese'), 'Gbese', 'Ayo Banks · Song stage')}
  ${Stepper(0, ['Making it', 'No day yet', ''])}
  <div class="mt-5">${Card(`<div class="px-4">
    ${Group('Idea', 2, 2, [], { open: false })}
    ${Group('Recording', 1, 4, [{ t: 'Book the studio', who: 'KO', done: true }, { t: 'Record the vocals', who: 'AB' }, { t: 'Record the adlibs', who: 'AB' }])}
    ${Group('Finishing', 0, 4, [], { open: false })}
    ${Group('Paperwork', 0, 5, [], { open: false })}
  </div>`, 'solid')}</div>`);

const Pair = (n, title, beforeCap, afterCap, b, a, notes) => `
  <div class="mx-auto mt-16 max-w-[880px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div></div>
  <div class="mt-5 flex flex-wrap justify-center gap-x-10 gap-y-8">
    <figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[48px]"><span class="inline-flex items-center rounded-md bg-zinc-300 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">Before · today</span><div class="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${beforeCap}</div></figcaption>${b}</figure>
    <figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[48px]"><span class="inline-flex items-center rounded-md bg-emerald-600/15 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">After</span><div class="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${afterCap}</div></figcaption>${a}</figure>
  </div>
  <ul class="mx-auto mt-6 grid max-w-[880px] gap-2 sm:grid-cols-3">${notes.map((t) => `<li class="flex gap-2 rounded-xl border border-zinc-300 bg-white p-3 text-[13px] leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="mt-0.5 text-emerald-600 dark:text-emerald-400">${ic('arrow-right', 'size-3.5')}</span><span>${t}</span></li>`).join('')}</ul>`;

const whereRows = [
  ['Send to stores', 'Rollout menu, then Distribute, then Stores', 'Services, first row'],
  ['Smart link', 'Distribute, Smart link tab', 'Services, second row'],
  ['Playlist pitching', 'Its own page, away from the song', 'Services, with this song picked'],
  ['Marketing and PR', 'Nowhere', 'Services, vetted marketers reply (new)'],
  ['Opportunities', 'Paused, hidden since 27 Oct', 'Left out for now; added when it is back on'],
  ['Fan tips (Fanlly)', 'A logo under Stores', 'Services, its own row'],
  ['On a project', 'None of these', 'Services tab, store rows locked'],
];
const whereTable = `<div class="mx-auto mt-16 max-w-[880px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">Where each service lives</div>
  <div class="mt-3 overflow-hidden rounded-xl border border-zinc-300 bg-white text-[13.5px] dark:border-zinc-800 dark:bg-zinc-900">
  <div class="grid grid-cols-[1fr_1.3fr_1.3fr] gap-3 border-b border-zinc-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800"><span>Service</span><span>Before</span><span>After</span></div>
  ${whereRows.map(([a, b, c]) => `<div class="grid grid-cols-[1fr_1.3fr_1.3fr] gap-3 border-b border-zinc-100 px-4 py-2.5 last:border-0 dark:border-zinc-800/60"><span class="font-medium text-zinc-900 dark:text-zinc-100">${a}</span><span class="text-zinc-500">${b}</span><span class="text-zinc-800 dark:text-zinc-200">${c}</span></div>`).join('')}
  </div></div>`;

const Glass = (pct, rec) => `<figure class="flex w-[350px] max-w-full flex-col gap-2"><figcaption class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${pct}% fill ${rec ? '<span class="ml-1 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">the app’s level today</span>' : ''}</figcaption>
  <div class="wp overflow-hidden rounded-2xl p-4"><div class="rounded-xl border border-border text-card-foreground shadow glass-${pct}"><div class="px-4">${Svc({ ...rolloutRows.out[0], first: true })}${Svc({ ...rolloutRows.heard[1] })}</div></div></div></figure>`;
const chooser = `<section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">See-through cards</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">How much of the picture shows through</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">Cards lose their solid grey and let the wallpaper through, softly blurred. 60% is what the Home chat box and 35 other places already use (50% in dark). Every “after” screen in this page uses it. Switch Dark and Light to compare.</p></div>
  <div class="mt-6 flex flex-wrap justify-center gap-6">${Glass(40)}${Glass(60, true)}${Glass(80)}</div></section>`;

// ================= MARKETER SIDE =================
const Textarea = (v, cls = '') => `<div class="min-h-[84px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-[15px] leading-relaxed shadow-sm ${cls}">${v}</div>`;
const Need = (t) => `<span class="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[12px] font-medium">${t}</span>`;
const ReqCard = (cover, song, who, when, needs, budget, extra = '') => Card(`<div class="p-4">
  <div class="flex items-center gap-3">${Cover(cover, 'h-11 w-11')}<div class="min-w-0 flex-1"><div class="text-[15px] font-semibold">${song}</div><div class="text-[12.5px] text-muted-foreground">${who}</div></div><span class="text-[12px] text-muted-foreground">${when}</span></div>
  <div class="mt-3 flex flex-wrap gap-1.5">${needs.map(Need).join('')}</div>
  <div class="mt-2 text-[13px] text-muted-foreground">Budget ${budget}</div>${extra}</div>`);
const DeskTop = (tab) => `<div class="mt-2 flex items-center justify-between"><div class="flex items-center gap-2 text-[15px] font-semibold"><span class="grid h-8 w-8 place-items-center rounded-full bg-sky-500/15 text-[11px] font-semibold text-sky-700 dark:text-sky-300">TV</span>Tobi’s desk</div>${IconBtn('bell')}</div>
  <div class="mt-4">${Tabs(['To answer', 'Answered', 'Earnings'], tab)}</div>`;

const replySheet = Drawer(`
  <div class="text-lg font-semibold tracking-tight">Reply to Kemi</div>
  <div class="text-[13px] text-muted-foreground">Lagos Rain · Ayo Banks · out Fri 22 Jan</div>
  ${Label('What you’ll do', 'mt-5 mb-2')}${Textarea('Two weeks of Instagram and TikTok ads in Lagos and Accra, 6 creators on the hook, and 3 blog features in release week.')}
  <div class="mt-4 grid grid-cols-2 gap-3"><div>${Label('Your price', 'mb-2')}${Input('₦250,000')}</div><div>${Label('Starts', 'mb-2')}${Input('Mon 6 Jan')}</div></div>
  <div class="mt-4">${Alert('', 'Kemi sees your plan and price on the rollout and says yes or no.', { icon: 'info' })}</div>
  <div class="mt-4">${Button('Send reply', { cls: 'w-full h-11' })}</div>`);

const fm = [
  Screen(1, 'A marketer applies', 'Like curators: a public form, no account needed. You approve in the admin and they get a join link. Your first marketer gets the link straight away.', Phone(`
    <div class="mt-3 flex items-center gap-2 text-[15px] font-semibold">${ic('megaphone', 'size-5')}Urganize for marketers</div>
    ${H('Get music work from artist teams', 'mt-5')}
    ${Muted('Teams post what a release needs. You reply with a plan and a price.', 'mt-2')}
    ${Label('Your name or company', 'mt-6 mb-2')}${Input('Tobi Vibes Media')}
    ${Label('What you do', 'mt-5 mb-2')}${ToggleGroup(['Social ads', 'Press and blogs', 'Radio', 'Creators and TikTok'], 0)}
    ${Label('Work you’re proud of', 'mt-5 mb-2')}${Input('', { placeholder: 'A link to a campaign', icon: 'link' })}
    ${Label('Email or WhatsApp', 'mt-5 mb-2')}${Input('tobi@example.com')}`, { bottom: Button('Apply', { cls: 'w-full h-11' }) })),
  Screen(2, 'Their desk: requests to answer', 'Every request that matches what they do. The song, the date, what is needed and the budget. One tap to reply.', Phone(`
    ${DeskTop(0)}
    <div class="mt-4 flex flex-col gap-3">
      ${ReqCard('rain', 'Lagos Rain', 'Ayo Banks · Afrobeats single', 'Today', ['Social ads', 'Press', 'Creators'], '₦100k to ₦500k', `<div class="mt-3 flex gap-2">${Button('Reply', { s: 'sm' })}${Button('Pass', { v: 'ghost', s: 'sm' })}</div>`)}
      ${ReqCard('sun', 'Sunday Light', 'Dami O · Highlife EP', 'Yesterday', ['Radio'], 'Under ₦100k', `<div class="mt-3 flex gap-2">${Button('Reply', { s: 'sm' })}${Button('Pass', { v: 'ghost', s: 'sm' })}</div>`)}
    </div>`)),
  Screen(3, 'Reply with a plan and a price', 'Plain words, a price in naira and a start date. Nothing is charged here.', Phone(`
    ${DeskTop(0)}<div class="mt-4">${ReqCard('rain', 'Lagos Rain', 'Ayo Banks · Afrobeats single', 'Today', ['Social ads', 'Press', 'Creators'], '₦100k to ₦500k')}</div>`, { overlay: replySheet })),
  Screen(4, 'The team sees the reply', 'On the rollout’s Services tab. Say yes or not now. How the money moves is the next decision.', Phone(`
    ${TopBar('Services')}
    ${H('Marketing and PR')}
    ${Muted('For Lagos Rain · 1 reply so far', 'mt-1')}
    <div class="mt-4">${Card(`<div class="p-4">
      <div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-full bg-sky-500/15 text-[13px] font-semibold text-sky-700 dark:text-sky-300">TV</span><div class="flex-1"><div class="flex items-center gap-1.5 text-[15px] font-semibold">Tobi Vibes Media<span class="text-primary">${ic('badge-check', 'size-4')}</span></div><div class="text-[12.5px] text-muted-foreground">Vetted · Social ads, creators</div></div></div>
      <p class="mt-3 text-[14px] leading-relaxed">Two weeks of Instagram and TikTok ads in Lagos and Accra, 6 creators on the hook, and 3 blog features in release week.</p>
      <div class="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-[13px]"><div><div class="text-muted-foreground">Price</div><div class="text-[17px] font-semibold tabular-nums">₦250,000</div></div><div><div class="text-muted-foreground">Starts</div><div class="text-[17px] font-semibold">Mon 6 Jan</div></div></div>
      <div class="mt-4 flex gap-2">${Button('Say yes', { cls: 'flex-1' })}${Button('Not now', { v: 'outline', cls: 'flex-1' })}</div>
    </div>`)}</div>
    <div class="mt-4">${Alert('', 'Your request stays open until Wed 4 Dec, so more marketers can reply.', { icon: 'clock' })}</div>`)),
];

const decisions = [
  ['One tab, three groups', 'Get it out, Get it heard, Get paid. Every service sits in the group that says what it does for the song.'],
  ['Reuses what is built', 'Stores, smart link, pitching and Fanlly already work. The tab only brings them to the song. Opportunities joins when it is turned back on.'],
  ['Marketers join like curators', 'Vetted marketers apply, get approved, and answer requests from their own desk. One is ready on day one.'],
  ['Locked rows explain why', 'On a project, store rows wait for a release day and say so. Nothing is hidden.'],
];
const uiChanges = [
  ['Status on the row', 'Each service says where it stands (2 to fix, Sent, Needs a UPC) so you don’t open it to find out.'],
  ['One action per row', 'A single button or arrow. On a phone, the whole row is the tap target.'],
  ['Partner named once', 'Small grey “by” line, never a banner. The song stays the headline.'],
];
const asks = [
    ['How the money moves', 'when a team says yes: through Urganize with Paystack and our cut, or straight between them for now?'],
  ['Our cut on marketing', 'A referral fee from the provider, a margin on the price, or nothing for now?'],
  ['Keep the Distribute page', 'as it is, and link the Stores row to it? (Recommended: yes, no second store flow.)'],
];
const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Release services</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
:root, [data-theme="light"] {
  --background: 247 243 236; --foreground: 26 22 17;
  --card: 252 250 246; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 247 243 236;
  --secondary: 236 231 222; --secondary-foreground: 26 22 17;
  --muted: 236 231 222; --muted-foreground: 98 93 85;
  --accent: 233 228 218; --accent-foreground: 26 22 17;
  --border: 226 220 209; --input: 207 200 187; --ring: 20 100 58;
  --warn: 166 98 10;
  --board: 228 228 231;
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
  --board: 9 9 11;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mocks v1 · 2 Dec 2026 · issue #1484</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">Services on every rollout and project</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Each song gets a Services tab. It brings stores, smart link, pitching, marketing help, opportunities and fan tips to the song, so the team connects it to what it needs without leaving the page. Names and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than today’s UI</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>


  <section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Before and after</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Today vs the Services tab</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">“Before” is drawn from today’s code (the Distribute step with the send to TRM flow, and the project checklist), with the same wallpaper and colours as the app.</p></div>
  ${Pair(1, 'A rollout', 'Services are spread out. Distribute shows stores only; pitching is another page; there is no marketing help.', 'One tab next to Plan. Stores, link, pitching, marketing and fan tips, each with its status.', beforeDistribute, Phone(`${RolloutHead(1)}${HubBody(rolloutRows)}`), ['The store check stays: “2 to fix” opens the same TRM flow.', 'Pitching and fan tips move next to the song instead of somewhere else.', 'Marketing help is new: a request, not a checkout.'])}
  ${Pair(2, 'A project', 'A project has the checklist only. Nothing about stores, pitching or marketing until it becomes a rollout.', 'The same tab. Store rows wait for a release day; marketing and fan tips are open now.', beforeProject, Phone(`${TopBar('Ayo Banks', IconBtn('ellipsis'))}${Title(Cover('gbese'), 'Gbese', 'Ayo Banks · Song stage')}<div class="mt-4">${Tabs(['Checklist', 'Services', 'Notes'], 1)}</div>${HubBody(projRows)}`), ['The checklist is untouched; Services is a second tab.', 'Locked rows say why, so nothing feels missing.', 'Plan marketing before the song is finished.'])}
  ${whereTable}
  </section>

  ${chooser}
  ${Flow('Flow 1 of 3', 'On a rollout', 'Kemi manages Ayo Banks. “Lagos Rain” comes out on Fri 22 Jan.', f1)}
  ${Flow('Marketer side', 'Vetted marketers answer requests', 'Built like the curator side: apply, get approved, answer from a desk. Tobi is the first marketer.', fm)}
  ${Flow('Flow 2 of 3', 'On a project', '“Gbese” is still being made. No release day yet.', f2)}
  <section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Flow 3 of 3</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">The same three groups as cards, two to a row, with a line on each service and its one action.</p></div><div class="flex justify-center">${desk}</div></section>

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Built today:</b> the store step (Therealmusic Distro), smart link (Altlink), pitching, and the Fanlly link. Opportunities is built but paused.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">New:</b> the tab itself and the marketing request. Opportunities is paused in production, so it is left out.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that teams want marketing help through Urganize, and that someone can answer within 2 working days. No data on either yet.</li>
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
    fontFamily: { display: ['"DM Sans"', 'ui-sans-serif', 'sans-serif'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8') + fs.readFileSync(path.join(__dirname, 'wallpapers.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
