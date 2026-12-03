// Builds docs/mocks/team-chats/mock.html from shadcn/ui (new-york) class strings,
// the app's tokens, lucide icons, and Tailwind compiled inline.
const fs = require('fs');
const path = require('path');
const WALL = (n) => 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '../../../apps/web/public/images/wallpapers', n + '.webp')).toString('base64');
const { execSync } = require('child_process');

// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0, then: node build.js
const OUT = path.join(__dirname, 'mock.html');
const missing = new Set();
function ic(name, cls = 'size-4') {
  const p = path.join(__dirname, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) { missing.add(name); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '').replace('stroke-width="2"', 'stroke-width="1.7"')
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

const Card = (inner, cls = '') => `<div class="rounded-xl border border-border glass60 text-card-foreground ${cls}">${inner}</div>`;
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
  OW: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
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
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 phone-wall text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
    ${bottom ? `<div class="shrink-0 border-t border-border glass-band px-4 pb-6 pt-3">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}

const TopBar = (back, right = '') =>
  `<div class="flex h-11 items-center justify-between"><button class="${btnBase} ${btnV.ghost} h-10 -ml-2 px-2 text-muted-foreground">${ic('chevron-left')}${back}</button><div class="flex items-center gap-1">${right}</div></div>`;

const IconBtn = (name) => `<button class="${btnBase} ${btnV.ghost} h-10 w-10 text-muted-foreground">${ic(name)}</button>`;

function Drawer(inner) {
  return `<div class="absolute inset-0 z-20 bg-black/50"></div>
  <div class="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[14px] border-t border-border bg-background px-4 pb-7">
    <div class="mx-auto mb-4 mt-3 h-1.5 w-12 rounded-full bg-muted"></div>${inner}</div>`;
}

const Screen = (n, title, why, phone) =>
  `<figure class="flex w-[375px] max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${phone}</figure>`;

const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;
const Cover = (seed, size = 'h-14 w-14', text = '') => {

  const g = {
    rain: 'from-sky-700 via-indigo-800 to-zinc-900',
    gbese: 'from-amber-600 via-rose-700 to-zinc-900',
    new: 'from-zinc-600 via-zinc-700 to-zinc-800',
    sun: 'from-orange-400 via-amber-600 to-rose-800',
  }[seed];
  return `<div class="relative ${size} shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${g} shadow-inner">${text ? `<span class="absolute inset-0 grid place-items-center text-white/80">${text}</span>` : ''}</div>`;
};

const H = (t, cls = '') => `<h2 class="font-display text-[26px] leading-tight ${cls}">${t}</h2>`;
// ---------- chat pieces ----------
const UrgAvatar = (size = 'h-7 w-7') => `<span class="grid ${size} shrink-0 place-items-center rounded-full bg-primary/15 text-primary">${ic('sparkles', 'size-3.5')}</span>`;
const Stack = (who) => `<span class="flex shrink-0">${who.map((i, k) => `<span class="inline-flex rounded-full bg-background p-[2px] ${k ? '-ml-2' : ''}">${Avatar(i, 'h-6 w-6 text-[9px]')}</span>`).join('')}</span>`;

// Shared chat header: the rollout, who is in it, live.
const RoomHeader = (back, cover, title, sub, who, right = IconBtn('ellipsis')) =>
  `${TopBar(back, right)}<div class="mt-0.5 flex items-center gap-3">${Cover(cover, 'h-10 w-10')}<div class="min-w-0 flex-1"><div class="truncate text-[17px] font-semibold leading-tight">${title}</div><div class="flex items-center gap-1.5 truncate text-[12.5px] text-muted-foreground">${sub}</div></div>${Stack(who)}</div>`;

const nameTone = { KO: 'text-sky-700 dark:text-sky-300', TV: 'text-violet-700 dark:text-violet-300', AB: 'text-amber-700 dark:text-amber-300', DJ: 'text-rose-700 dark:text-rose-300', OW: 'text-emerald-700 dark:text-emerald-300' };
const mention = (t) => t.replace(/@(UrgAns|everyone|Kemi|Tobi|Ayo|Dami)/g, (m, n) => `<span class="rounded px-0.5 font-medium ${n === 'UrgAns' ? 'bg-primary/15 text-primary' : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'}">@${n}</span>`);
const Me = (t, time = '') => `<div class="flex flex-col items-end gap-1"><div class="max-w-[82%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[14.5px] leading-relaxed text-primary-foreground [&_span]:bg-primary-foreground/25 [&_span]:text-primary-foreground [&_span]:font-semibold">${mention(t)}</div>${time ? `<div class="font-mono text-[11px] text-muted-foreground">${time}</div>` : ''}</div>`;
const Them = (i, name, t) => `<div class="flex items-end gap-2">${Avatar(i, 'h-7 w-7 text-[10px]')}<div class="flex max-w-[80%] flex-col gap-1"><div class="text-[11.5px] font-semibold ${nameTone[i]}">${name}</div><div class="rounded-2xl rounded-bl-md border border-border glass60 px-3.5 py-2.5 text-[14.5px] leading-relaxed">${mention(t)}</div></div></div>`;
const Bot = (t, to = '') => `<div class="flex items-start gap-2">${UrgAvatar()}<div class="min-w-0 flex-1"><div class="text-[11.5px] font-semibold text-primary">UrgAns${to ? `<span class="font-normal text-muted-foreground"> · answering ${to}</span>` : ''}</div><div class="mt-1 rounded-2xl rounded-tl-md border border-border glass60 px-3.5 py-2.5 text-[14.5px] leading-relaxed">${mention(t)}</div></div></div>`;
const Day = (t) => `<div class="flex items-center gap-3 text-[11.5px] font-medium text-muted-foreground"><span class="h-px flex-1 bg-border"></span>${t}<span class="h-px flex-1 bg-border"></span></div>`;

// The change card: who asked decides.
const Change = ({ title, from, to, state, who = 'Tobi' }) => {
  const foot = state === 'mine'
    ? `<div class="flex gap-2 border-t border-border p-2.5">${Button('Not now', { v: 'ghost', cls: 'flex-1' })}${Button('Yes, move it', { cls: 'flex-1', icon: 'check' })}</div>`
    : state === 'waiting'
      ? `<div class="flex items-center gap-2 border-t border-border px-3.5 py-2.5 text-[12.5px] text-muted-foreground">${ic('hourglass', 'size-3.5')}Waiting for ${who} to say yes</div>`
      : `<div class="flex items-center gap-2 border-t border-border px-3.5 py-2.5 text-[12.5px] text-primary">${ic('circle-check', 'size-3.5')}${who} said yes · moved in the plan</div>`;
  return `<div class="ml-9 overflow-hidden rounded-xl border ${state === 'done' ? 'border-primary/40' : 'border-border'} glass60">
    <div class="flex items-start gap-3 p-3.5"><span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">${ic('calendar-clock', 'size-4')}</span><div class="min-w-0 flex-1"><div class="text-[14px] font-semibold">${title}</div><div class="mt-1 flex items-center gap-2 text-[13px]">${from ? `<span class="text-muted-foreground line-through decoration-muted-foreground/50">${from}</span>${ic('arrow-right', 'size-3.5 text-muted-foreground')}` : ''}<span class="font-medium">${to}</span></div></div></div>${foot}</div>`;
};

// Composer: a full-width box, with Ask UrgAns as the first chip above it.
const Composer = (text = '', { ph = 'Message the team', ask = false } = {}) =>
  `<div class="mb-2 flex items-center gap-2"><button class="${btnBase} ${ask ? 'bg-primary text-primary-foreground' : 'border border-primary/40 bg-primary/10 text-primary'} h-9 !rounded-full px-3.5 text-[13.5px]">${ic('sparkles', 'size-3.5')}Ask UrgAns</button></div>
  <div class="flex min-h-[44px] items-center gap-1 rounded-[22px] border ${text ? 'border-ring ring-1 ring-ring' : 'border-input'} glass60 py-1 pl-4 pr-1 shadow-sm"><span class="flex-1 py-1.5 text-[15px] ${text ? '' : 'text-muted-foreground'}">${text ? mention(text) + '<span class="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground"></span>' : ph}</span>${IconBtn('at-sign')}${IconBtn('paperclip')}<button class="${btnBase} ${text ? btnV.default : 'bg-muted text-muted-foreground'} h-9 w-9 !rounded-full">${ic('arrow-up')}</button></div>`;

const brief = (t) => `<div class="rounded-xl border border-border glass60 p-3.5">${t}</div>`;

// ================= the conversation, from Tobi's side and Kemi's side =================
const opening = `
  ${Day('Today')}
  ${Them('KO', 'Kemi', 'Cover won’t be ready Wednesday. Friday ok?')}`;

const asked = (mine) => `
  ${mine ? Me('@UrgAns move cover art to Friday', '10:42') : Them('TV', 'Tobi', '@UrgAns move cover art to Friday')}
  ${Bot('Here’s the change. It still lands before the distributor date.', 'Tobi')}`;

const f1 = [
  Screen(1, 'One chat for the rollout', 'Tobi opens Lagos Rain. The whole team talks here. He tags @UrgAns and it offers the change. Only Tobi gets the Yes button, because he asked.', Phone(`
    ${RoomHeader('Rollouts', 'rain', 'Lagos Rain', 'Ayo Banks · 5 people', ['KO', 'AB', 'DJ'])}
    <div class="mt-5 flex flex-col gap-4">
      ${opening}
      ${asked(true)}
      ${Change({ title: 'Move Cover art', from: 'Wed 13 Jan', to: 'Fri 15 Jan', state: 'mine' })}
    </div>`, { bottom: Composer() })),

  Screen(2, 'Kemi sees the same chat, live', 'Kemi is the manager. The same messages appear on her phone within a second. She sees the card too, but it says it is waiting for Tobi.', Phone(`
    ${RoomHeader('Rollouts', 'rain', 'Lagos Rain', 'Ayo Banks · 5 people', ['TV', 'AB', 'DJ'])}
    <div class="mt-5 flex flex-col gap-4">
      ${opening.replace(Them('KO', 'Kemi', 'Cover won’t be ready Wednesday. Friday ok?'), Me('Cover won’t be ready Wednesday. Friday ok?', '10:38'))}
      ${asked(false)}
      ${Change({ title: 'Move Cover art', from: 'Wed 13 Jan', to: 'Fri 15 Jan', state: 'waiting' })}
    </div>`, { bottom: Composer() })),

  Screen(3, 'Tobi says yes', 'The plan changes and everyone sees who decided. UrgAns tags the person the change affects, so she gets a notification.', Phone(`
    ${RoomHeader('Rollouts', 'rain', 'Lagos Rain', 'Ayo Banks · 5 people', ['KO', 'AB', 'DJ'])}
    <div class="mt-5 flex flex-col gap-4">
      ${asked(true)}
      ${Change({ title: 'Moved Cover art', from: 'Wed 13 Jan', to: 'Fri 15 Jan', state: 'done' })}
      ${Bot('Done. @Kemi, the distributor date is yours and it still works.')}
      ${Them('KO', 'Kemi', 'Perfect, thanks both')}
    </div>`, { bottom: Composer() })),
];

// ================= tagging, limits, coming back =================
const f2 = [
  Screen(4, 'Typing @', 'UrgAns is always first. A name sends that person a notification and an email. @everyone tells the whole team. A plain message tells nobody.', Phone(`
    ${RoomHeader('Rollouts', 'rain', 'Lagos Rain', 'Ayo Banks · 5 people', ['KO', 'AB', 'TV'])}
    <div class="mt-5 flex flex-col gap-4">
      ${Them('KO', 'Kemi', 'Perfect, thanks both')}
    </div>
    <div class="absolute inset-x-4 bottom-3 z-10 overflow-hidden rounded-xl border border-border glass-pop shadow-lg">
      <div class="px-3 pb-1 pt-2.5 text-[11.5px] font-medium text-muted-foreground">Tag someone</div>
      ${[[UrgAvatar('h-8 w-8'), 'UrgAns', 'Ask about this rollout', true], [`<span class="grid h-8 w-8 place-items-center rounded-full bg-muted text-muted-foreground">${ic('users', 'size-4')}</span>`, 'everyone', 'Tells all 5 people'], [Avatar('KO', 'h-8 w-8 text-[11px]'), 'Kemi Ola', 'Manager'], [Avatar('AB', 'h-8 w-8 text-[11px]'), 'Ayo Banks', 'Artist'], [Avatar('DJ', 'h-8 w-8 text-[11px]'), 'Dami Ade', 'Viewer']].map(([a, n, s, on]) => `<div class="flex items-center gap-3 px-3 py-2 ${on ? 'bg-accent' : ''}">${a}<div class="flex-1"><div class="text-[14.5px] font-medium">${n}</div><div class="text-[12px] text-muted-foreground">${s}</div></div>${on ? '<span class="text-[11px] text-muted-foreground">Enter</span>' : ''}</div>`).join('')}
    </div>`, { bottom: Composer('@') })),

  Screen(5, 'Someone asks for a change they can’t make', 'Dami is a viewer. She can talk and ask UrgAns anything, but viewers can’t change the plan. UrgAns says so and offers to tag the person who can.', Phone(`
    ${RoomHeader('Rollouts', 'rain', 'Lagos Rain', 'Ayo Banks · 5 people', ['KO', 'AB', 'TV'])}
    <div class="mt-5 flex flex-col gap-4">
      ${Day('Today')}
      ${Me('@UrgAns push the radio pitch to next week', '14:05')}
      ${Bot('Viewers can’t move tasks, so I can’t do that for you. Kemi owns the radio pitch. Want me to tag her?', 'Dami')}
      <div class="ml-9 flex gap-2">${Button('Tag Kemi', { v: 'outline', icon: 'at-sign' })}${Button('No thanks', { v: 'ghost' })}</div>
    </div>`, { bottom: Composer() })),

  Screen(6, 'Coming back to it', 'Plain messages buzz nobody. A dot shows which rollouts have new messages, and the morning brief says so once a day.', Phone(`
    ${H('Rollouts', 'mt-3')}
    <div class="mt-4">${Card(`<div class="px-4">${[['rain', 'Lagos Rain', 'Kemi: Perfect, thanks both', '10:51', 3], ['gbese', 'Gbese', 'UrgAns: Done. Mastering moved to Thu', 'Mon', 0], ['sun', 'Sunday Sessions EP', 'Ayo: Who played keys on track 2?', 'Sat', 1]].map(([c, t, s, w, n], i) => `<div class="flex items-center gap-3 py-3 ${i ? 'border-t border-border' : ''}">${Cover(c, 'h-11 w-11')}<div class="min-w-0 flex-1"><div class="text-[15px] ${n ? 'font-semibold' : 'font-medium'}">${t}</div><div class="truncate text-[13px] ${n ? 'text-foreground' : 'text-muted-foreground'}">${s}</div></div><div class="flex flex-col items-end gap-1.5"><span class="font-mono text-[11.5px] tabular-nums text-muted-foreground">${w}</span>${n ? `<span class="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 font-mono text-[11px] font-medium tabular-nums text-primary-foreground">${n}</span>` : '<span class="h-5"></span>'}</div></div>`).join('')}</div>`)}</div>
    <div class="mt-6 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Next morning, in your brief</div>
    <div class="mt-2">${brief(`<div class="flex items-start gap-2.5">${UrgAvatar()}<div class="text-[14px] leading-relaxed"><b>Good morning, Tobi.</b> 3 new messages in Lagos Rain and 1 in Sunday Sessions EP. Cover art is now due Fri 15 Jan.</div></div>`)}</div>`)),
];

// ================= projects and old chats =================
const f3 = [
  Screen(7, 'Projects work the same', 'A project in the making gets the same shared chat. Ayo is the artist and asks UrgAns about the record. Anyone on the team can read along.', Phone(`
    ${RoomHeader('Ayo Banks', 'sun', 'Sunday Sessions EP', 'Project · 4 people', ['KO', 'TV', 'OW'])}
    <div class="mt-5 flex flex-col gap-4">
      ${Day('Saturday')}
            ${Me('@UrgAns who played keys on track 2?', '16:20')}
      ${Bot('Femi Keys, from the 2nd session on 14 Nov. Add him to the credits for track 2?', 'Ayo')}
      ${Change({ title: 'Add a credit · Track 2', from: '', to: 'Femi Keys, keys', state: 'mine', who: 'Ayo' }).replace('Yes, move it', 'Yes, add it').replace("calendar-clock", "user-plus")}
    </div>`, { bottom: Composer() })),

  Screen(8, 'Your old private chats move to the Assistant tab', 'What you said to UrgAns on a rollout before today was private, and it stays private. It moves into your Assistant chat as an earlier page, read only. Nobody else sees it.', Phone(`
    ${TopBar('Home', IconBtn('ellipsis'))}
    <div class="mt-0.5 flex items-center gap-3">${UrgAvatar('h-10 w-10')}<div><div class="text-[17px] font-semibold leading-tight">Assistant</div><div class="text-[12.5px] text-muted-foreground">Just you and UrgAns</div></div>${Badge('Private', 'outline', 'lock')}</div>
    <div class="mt-5 flex flex-col gap-4">
      <div class="rounded-lg border border-dashed border-border glass60 px-3.5 py-3 text-[13px] text-muted-foreground"><div class="flex items-center gap-2 font-medium text-foreground">${ic('history', 'size-4')}Your old chat on Lagos Rain</div><div class="mt-1">Moved here on 3 Dec when Lagos Rain got a team chat. Only you can see it. Read only.</div></div>
      ${Me('What’s left before the cover is done?')}
      ${Bot('Two things: the designer’s final file, and Kemi’s sign-off. Both are due Wed 13 Jan.')}
      ${Day('Today')}
      ${Bot('<b>Good morning, Tobi.</b> 3 new messages in Lagos Rain and 1 in Sunday Sessions EP.')}
    </div>`, { bottom: `<div class="flex items-center gap-2 rounded-full border border-input glass60 py-1.5 pl-4 pr-1.5 shadow-sm"><span class="flex-1 text-[15px] text-muted-foreground">Ask UrgAns anything</span>${IconBtn('mic')}<button class="${btnBase} ${btnV.default} h-9 w-9 !rounded-full">${ic('arrow-up')}</button></div>` })),
];

const decisions = [
  ['One chat per rollout and project', 'The whole team and UrgAns in one place. It replaces today’s private rollout and project chats. Private chat with UrgAns lives only on the Assistant tab.'],
  ['UrgAns speaks when asked', 'Only when someone tags @UrgAns or taps Ask UrgAns. People talk to each other without it butting in or spending credits.'],
  ['Whoever asked decides', 'When UrgAns offers to change the plan, only the person who asked can say yes, and only if their role allows it. Everyone else sees “Waiting for Tobi”.'],
  ['Tags notify, the rest waits', '@Name and @everyone send a notification and an email. Plain messages show a dot and a line in the morning brief.'],
  ['Live', 'Messages appear for everyone within a second. UrgAns types out word by word only for the person who asked.'],
  ['Old private chats stay private', 'They move into each person’s Assistant chat as an earlier page, read only. They are never shown to the team.'],
];

const calls = [
  ['Who can post', 'Everyone who can open the rollout, viewers and guests included. Viewers can talk and ask, but can’t say yes to a change.'],
  ['What UrgAns reads when tagged', 'The rollout or project, plus the last 30 messages of the team chat. Never anyone’s Assistant chat.'],
  ['Credits', 'A tagged answer costs the same credits as today, from the team’s balance. Untagged messages cost nothing.'],
  ['Editing and deleting', 'You can edit or delete your own messages. The owner can delete any message.'],
  ['The old team chat', 'The people-only chat that was turned off on 16 Oct: its messages, if any, become the start of the new chat. They were already visible to the team.'],
  ['Who gets it first', 'Everyone, since your rule is no feature flags. It sits on the existing off switch, so turning it off is one line.'],
  ['How we judge it', 'Every week: how many rollouts have 2 or more people posting. After 4 weeks live, if it is under a third of active rollouts, we bring it to the Monday review to cut.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Team chat mocks</title>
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
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --border: 214 207 194; --input: 190 183 170; --ring: 20 100 58;
  --warn: 166 98 10;
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --border: 70 72 68; --input: 92 94 90; --ring: 127 217 154;
  --warn: 240 182 92;
}
/* The app's wallpaper with its scrim (globals.css), the 60% cards and the blurred bands. */
.phone-wall { background: linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)), url('${WALL('day')}') center/cover; }
[data-theme="dark"] .phone-wall { background: linear-gradient(rgba(6,12,8,.34),rgba(6,12,8,.5)), url('${WALL('forest')}') center/cover; }
.glass60 { background-color: rgb(250 245 236 / .6); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
[data-theme="dark"] .glass60 { background-color: rgba(13,18,14,.5); }
.glass-band { background-color: rgb(245 240 230 / .6); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-band { background-color: rgba(6,9,10,.34); }
.glass-pop { background-color: rgb(250 245 236 / .92); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-pop { background-color: rgba(23,23,25,.92); }
.font-display, h1, h2 { font-weight: 700; letter-spacing: -0.02em; }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mocks v3 · 3 Dec 2026 · issue #1483</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">One team chat per rollout, with UrgAns in it</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Every rollout and every project gets one chat the whole team shares. UrgAns sits in it and acts on the plan when someone asks. Your private chat with UrgAns is the Assistant tab. Built on the app’s look: the wallpaper (day in light, forest in dark), DM Sans and DM Mono, lucide icons at the app’s stroke, and 60% see-through cards. Names and numbers are made up.</p>

    <div class="mt-8 text-xs font-semibold uppercase tracking-wider text-zinc-500">What you decided</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Flow 1 of 3', 'Working together on a change', 'Lagos Rain is Ayo Banks’s next single. Kemi manages, Tobi runs the cover, Dami watches as a viewer.', f1)}
  ${Flow('Flow 2 of 3', 'Tagging, limits and coming back', 'How people get pulled in, what happens when someone asks for something they can’t do, and how nobody misses a message.', f2)}
  ${Flow('Flow 3 of 3', 'Projects, and the chats people already have', 'The same chat on a project in the making, and where today’s private rollout chats go.', f3)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Calls I made for you</h2>
    <p class="mt-1 text-[14.5px] text-zinc-600 dark:text-zinc-400">You asked me to decide the rest. Say which to change.</p>
    <ol class="mt-4 flex flex-col gap-2.5">${calls.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}.</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured in the code today:</b> every UrgAns chat today is private to the person who wrote it. The people-only rollout chat was built and turned off on 16 Oct; it had no UrgAns and no live updates. The notification bell already updates live, so the live part uses tech we run today.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that teams will talk here instead of WhatsApp. No real team has asked for this yet. The “a third of active rollouts” bar is my guess, not a number we have.</li>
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
    fontFamily: { display: ['"DM Sans"', 'sans-serif'], mono: ['"DM Mono"', 'ui-monospace', 'monospace'] },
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
