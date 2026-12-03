// Builds docs/mocks/team-chat-everywhere/mock.html (team chat on every page, issue 1504) from shadcn/ui (new-york) class strings,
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


// ---------- team chat pieces ----------
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

Object.assign(tones, {
  KA: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  TB: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  ZN: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  DY: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
});
const PEOPLE = { KA: 'Kemi', TB: 'Tobi', ZN: 'Zainab', DY: 'Dayo' };

// The AI's face: the brand mark, never a person's initials.
const AiFace = (size = 'h-7 w-7') => `<span class="grid ${size} shrink-0 place-items-center rounded-full bg-primary/15 text-primary">${ic('sparkles', 'size-3.5')}</span>`;

const Stack = (ids, more = 0) => `<span class="flex items-center">${ids.map((i, n) => `<span class="${n ? '-ml-2' : ''} rounded-full ring-2 ring-background">${Avatar(i, 'h-6 w-6 text-[10px]')}</span>`).join('')}${more ? `<span class="-ml-2 grid h-6 w-6 place-items-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-background">+${more}</span>` : ''}</span>`;

// THE button. Same look on every page: chat bubble, the word on a computer, the count when there is news.
const ChatIcon = (count, cls = '') => `<button aria-label="Team chat${count ? `, ${count} new` : ''}" class="relative grid h-11 w-11 shrink-0 place-items-center rounded-full glass-card ${cls}">${ic('message-circle', 'size-5')}${count ? `<span class="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 font-mono text-[10.5px] font-medium text-primary-foreground ring-2 ring-background">${count}</span>` : ''}</button>`;
const ChatButton = (count, { active = false } = {}) => `<button class="${btnBase} h-9 rounded-full border px-3.5 ${active ? 'border-primary bg-primary/10 text-primary' : 'border-input/60 bg-card/50 text-foreground shadow-sm'}">${ic('message-circle')}Team chat${count ? `<span class="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 font-mono text-[11px] text-primary-foreground">${count}</span>` : ''}</button>`;

const hl = (t) => t.replace(/@(Kemi|AI|everyone|Tobi|Zainab|Dayo)/g, '<span class="rounded bg-primary/15 px-1 font-medium text-primary">@$1</span>');

// One message. Others: face, name, time. Mine: on the right, soft green, no face.
const Msg = (who, text, time, { mine = false, failed = false } = {}) => mine
  ? `<div class="flex flex-col items-end gap-1"><div class="max-w-[82%] rounded-2xl rounded-br-md bg-primary/15 px-3.5 py-2.5 text-[14.5px] leading-relaxed">${hl(text)}</div>${failed ? `<button class="flex min-h-[32px] items-center gap-1.5 text-[12.5px] font-medium text-danger">${ic('circle-alert', 'size-3.5')}Didn’t send. Tap to try again</button>` : `<span class="font-mono text-[12px] text-muted-foreground">${time}</span>`}</div>`
  : `<div class="flex gap-2.5">${Avatar(who)}<div class="min-w-0 flex-1"><div class="flex items-baseline gap-2"><span class="text-[13px] font-semibold">${PEOPLE[who]}</span><span class="font-mono text-[12px] text-muted-foreground">${time}</span></div><div class="mt-0.5 text-[14.5px] leading-relaxed">${hl(text)}</div></div></div>`;

const AiMsg = (asker, text, time, extra = '') => `<div class="flex gap-2.5">${AiFace()}<div class="min-w-0 flex-1"><div class="flex items-baseline gap-2"><span class="text-[13px] font-semibold text-primary">AI</span><span class="text-[12px] text-muted-foreground">answering ${asker}</span><span class="font-mono text-[12px] text-muted-foreground">${time}</span></div><div class="mt-1 rounded-xl border border-primary/20 bg-primary/[.06] px-3.5 py-2.5 text-[14.5px] leading-relaxed">${text}</div>${extra}</div></div>`;

// A change the AI offers. Only the asker sees the buttons; everyone else sees who it is waiting for.
const Change = (forMe) => `<div class="mt-2 rounded-xl border border-border bg-card/50 p-3"><div class="flex items-start gap-2 text-[14px]">${ic('calendar-days', 'size-4 mt-0.5 text-muted-foreground')}<span>Move <b class="font-semibold">Pitch to playlists</b> to <span class="font-mono text-[13px]">Wed 9 Dec</span>?</span></div>${forMe
  ? `<div class="mt-3 flex gap-2">${Button('Yes, move it', { s: 'sm', cls: 'h-9 flex-1' })}${Button('No', { v: 'outline', s: 'sm', cls: 'h-9 flex-1 bg-transparent' })}</div>`
  : `<div class="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">${ic('hourglass', 'size-3.5')}Waiting for Kemi to say yes</div>`}</div>`;

const Divider = (t) => `<div class="flex items-center gap-3 py-1 text-[12px] text-muted-foreground"><span class="h-px flex-1 bg-border"></span>${t}<span class="h-px flex-1 bg-border"></span></div>`;

const Composer = () => `<div class="flex flex-col gap-2"><div class="flex items-center gap-2"><button class="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-[13px] font-medium text-primary">${ic('sparkles', 'size-3.5')}Ask AI</button><span class="text-[12px] text-muted-foreground">Type @ to tag someone</span></div>
  <div class="flex min-h-[48px] items-center gap-2 rounded-full border border-input/60 bg-card/50 pl-4 pr-1.5"><span class="flex-1 text-[15px] text-muted-foreground">Message the team</span><button aria-label="Tag someone" class="grid h-10 w-10 place-items-center rounded-full text-muted-foreground">${ic('at-sign', 'size-[18px]')}</button><button aria-label="Send" class="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">${ic('arrow-up', 'size-[18px]')}</button></div></div>`;

const THREAD = (forMe) => `${Divider('Today')}
  ${Msg('TB', 'Mix is back from the engineer. It sounds big.', '10:02')}
  ${Msg('ZN', 'Cover v3 is up in the brief. @Kemi can you check it?', '10:15')}
  ${forMe ? Msg('KA', 'Love it. @AI what is left before we send it to the distributor?', '10:21', { mine: true }) : Msg('KA', 'Love it. @AI what is left before we send it to the distributor?', '10:21')}
  ${AiMsg('Kemi', '3 things: the songwriter credits, the genre, and the final cover file. All due by <span class="font-mono text-[13px]">Sat 12 Dec</span>. Playlists open after that, so I can move that task back a few days.', '10:21', Change(forMe))}
  ${Msg('TB', 'I’ll do the credits tonight.', '10:30')}${forMe ? Msg('KA', 'Thanks Tobi.', '', { mine: true, failed: true }) : ''}`;

// Phone frame with the app's top tabs.
const AppTabs = (active) => `<div class="glass-bar -mx-4 flex h-12 items-center justify-between px-4"><div class="flex gap-5 text-[15px] font-semibold">${['Home', 'Assistant'].map((t) => `<span class="${t === active ? 'text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>${Avatar('KA', 'h-8 w-8 text-[11px]')}</div>`;

const taskRow = (t, due, done = false) => `<div class="flex min-h-[48px] items-center gap-3 border-t border-border px-3.5 first:border-0">${done ? `<span class="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3')}</span>` : '<span class="h-5 w-5 rounded-full border border-input"></span>'}<span class="flex-1 truncate text-[14px] ${done ? 'text-muted-foreground line-through' : ''}">${t}</span><span class="font-mono text-[11.5px] text-muted-foreground">${due}</span></div>`;
const TASKS = [['Add the songwriter credits', 'Today'], ['Set the genre and language', 'Today'], ['Upload the final cover', '12 Dec'], ['Pitch to playlists', '10 Dec'], ['Send the master to the distributor', 'Done', true]];

// P1: rollout on a phone, chat icon in the top bar
const pRollout = Phone(`<div class="flex h-full flex-col">${AppTabs('Home')}
  <div class="flex items-center gap-1 py-2"><button aria-label="Back" class="grid h-11 w-11 place-items-center -ml-3">${ic('chevron-left', 'size-6')}</button><span class="font-display flex-1 truncate text-[22px]">First Light <span class="font-mono text-[13px] font-normal text-muted-foreground">1/7</span></span>${ChatIcon(3)}<button aria-label="Rollout menu" class="grid h-11 w-11 place-items-center">${ic('menu', 'size-5')}</button></div>
  <div class="pb-3 text-[13.5px] text-muted-foreground">Tobi · Pre-release · drops <span class="font-mono text-[12.5px]">Sat 2 Jan</span></div>
  ${Card(`<div class="flex items-center justify-between px-3.5 pb-2 pt-3"><span class="text-[15px] font-semibold">Pre-release ${Badge('Now', 'success')}</span><span class="font-mono text-[12px] text-muted-foreground">1/6 done</span></div>${TASKS.map((t) => taskRow(...t)).join('')}`, 'overflow-hidden')}
  <div class="flex-1"></div>
  <div class="flex min-h-[48px] items-center gap-2 rounded-full glass-card pl-4 pr-1.5">${ic('sparkles', 'size-4 text-primary')}<span class="flex-1 text-[15px] text-muted-foreground">Ask AI, just you</span><span class="grid h-10 w-10 place-items-center rounded-full bg-muted text-muted-foreground">${ic('arrow-up', 'size-[18px]')}</span></div>
</div>`);

// P2: the team chat, full screen
const ChatHeader = (title, sub, back = true) => `<div class="glass-bar -mx-4 flex items-center gap-2 border-b border-border px-2 py-2">${back ? `<button aria-label="Back to the plan" class="grid h-11 w-11 place-items-center">${ic('chevron-left', 'size-6')}</button>` : ''}<div class="min-w-0 flex-1"><div class="truncate text-[16px] font-semibold">${title}</div><div class="text-[12.5px] text-muted-foreground">${sub}</div></div>${Stack(['TB', 'ZN', 'DY'], 1)}<span class="w-2"></span></div>`;
const pChat = Phone(`<div class="flex h-full flex-col">${ChatHeader('First Light', 'Team chat · 4 people')}
  <div class="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden py-3" style="-webkit-mask-image:linear-gradient(transparent,#000 48px);mask-image:linear-gradient(transparent,#000 48px)">${THREAD(true)}</div>
  ${Composer()}
</div>`);

// P3: a new project chat: empty, plus a message that did not send
const pEmpty = Phone(`<div class="flex h-full flex-col">${ChatHeader('Night Market', 'Team chat · 3 people')}
  <div class="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
    <span class="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">${ic('messages-square', 'size-7')}</span>
    <div class="font-display text-[20px]">Talk about Night Market here</div>
    <p class="text-[14px] leading-relaxed text-muted-foreground">Everyone on this project sees this chat. Tag <span class="font-medium text-foreground">@AI</span> or tap Ask AI when you want the AI’s help.</p>
  </div>
  ${Composer()}
</div>`);

// P4: a project in the making, chat icon on the cover row
const pProject = Phone(`<div class="flex h-full flex-col gap-3">${AppTabs('Home')}
  <div class="flex items-center gap-1"><button aria-label="Back" class="grid h-11 w-11 place-items-center -ml-3">${ic('chevron-left', 'size-6')}</button><span class="flex-1 text-[14px] text-muted-foreground">Tobi</span>${ChatIcon(2)}<button aria-label="More" class="grid h-11 w-11 place-items-center">${ic('ellipsis', 'size-5')}</button></div>
  <div class="relative flex h-[150px] flex-col justify-end rounded-2xl bg-gradient-to-br from-violet-700 to-rose-600 p-4 text-white"><div class="text-[13px] text-white/80">Tobi · EP</div><div class="font-display text-[28px] leading-tight">Night Market</div></div>
  <div class="flex items-center gap-2 text-[13px]"><span class="font-medium text-primary">● In the making</span><span class="h-px flex-1 bg-border"></span><span class="text-muted-foreground">Rollout</span><span class="h-px flex-1 bg-border"></span><span class="text-muted-foreground">Out</span></div>
  ${Card(`<div class="p-4"><div class="text-[15px] font-semibold">The idea</div><div class="mt-1 text-[14px] text-muted-foreground">Five songs about Lagos after dark.</div></div>`)}
  ${Card(`<div class="p-4"><div class="flex justify-between text-[15px] font-semibold">Songs <span class="font-mono text-[12px] font-normal text-muted-foreground">3</span></div><div class="mt-2 flex flex-col gap-2 text-[14px]">${['Danfo Lights', 'Third Mainland', 'Suya at 2am'].map((s) => `<div class="flex items-center gap-2">${ic('music', 'size-4 text-muted-foreground')}${s}</div>`).join('')}</div></div>`)}
</div>`);

// P5: the artist page, one icon opens this artist's chats
const sheetRow = (name, kind, n, last) => `<div class="flex min-h-[60px] items-center gap-3 border-t border-border py-2 first:border-0"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-[12px] font-semibold">${name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span><div class="min-w-0 flex-1"><div class="flex items-center gap-2 text-[15px] font-medium">${name}<span class="text-[12px] font-normal text-muted-foreground">${kind}</span></div><div class="truncate text-[13px] text-muted-foreground">${last}</div></div>${n ? `<span class="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 font-mono text-[11px] text-primary-foreground">${n}</span>` : ''}${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`;
const ARTIST_CHATS = [['First Light', 'Rollout', 3, 'Tobi: I’ll do the credits tonight.'], ['Night Market', 'In the making', 2, 'Zainab: Moodboard is up.'], ['Gold Dust', 'Out now', 0, 'Dayo: The blog wrote about it.']];
const pArtist = Phone(`<div class="flex h-full flex-col gap-3">${AppTabs('Home')}
  <div class="flex items-center gap-3 pt-1">${Avatar('TB', 'h-14 w-14 text-[18px]')}<div class="flex-1"><div class="font-display text-[26px] leading-tight">Tobi</div><div class="text-[13px] text-muted-foreground">Afrobeats · Lagos</div></div>${ChatIcon(5)}</div>
  ${Card(`<div class="p-4 text-[15px] font-semibold">Rolling out</div>`)}
  ${Card(`<div class="p-4 text-[15px] font-semibold">In the making</div>`)}
</div>`, { overlay: `<div class="absolute inset-0 top-11 bg-black/40"></div><div class="glass-card absolute inset-x-0 bottom-0 rounded-t-3xl px-4 pb-8 pt-2" style="background:rgb(var(--card)/.94)"><div class="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40"></div><div class="flex items-center justify-between pb-2"><div class="text-[17px] font-semibold">Tobi’s team chats</div><button aria-label="Close" class="grid h-11 w-11 place-items-center -mr-2">${ic('x', 'size-5')}</button></div>${ARTIST_CHATS.map((r) => sheetRow(...r)).join('')}</div>` });

// ---------- desktop ----------
const Browser = (inner, url) => `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>${inner}</div>`;
const TopNav = (active = 'Home') => `<div class="glass-bar flex h-14 items-center justify-between border-b border-border px-6">${Logo()}<div class="flex gap-1 text-[14px]">${['Home', 'Assistant', 'Opportunities'].map((t) => `<span class="rounded-full px-3.5 py-1.5 ${t === active ? 'bg-card/60 font-medium' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>${Avatar('TB', 'h-8 w-8 text-[11px]')}</div>`;

const Panel = (title, sub, body, composer = true) => `<aside class="glass-card flex w-[380px] shrink-0 flex-col rounded-xl" style="background:rgb(var(--card)/.72)"><div class="flex items-center gap-2 border-b border-border px-4 py-3"><div class="min-w-0 flex-1"><div class="text-[15px] font-semibold">${title}</div><div class="text-[12.5px] text-muted-foreground">${sub}</div></div>${Stack(['KA', 'ZN', 'DY'], 1)}<button aria-label="Close team chat" class="ml-1 grid h-9 w-9 place-items-center rounded-md text-muted-foreground">${ic('x', 'size-4')}</button></div><div class="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden px-4 py-4" style="-webkit-mask-image:linear-gradient(transparent,#000 40px);mask-image:linear-gradient(transparent,#000 40px)">${body}</div>${composer ? `<div class="border-t border-border p-3">${Composer()}</div>` : ''}</aside>`;

// D1: rollout with the panel open, seen by Tobi
const dRollout = Browser(`${TopNav()}<div class="flex gap-4 p-5" style="height:760px">
  <div class="flex min-w-0 flex-1 flex-col gap-4">
    <div class="flex items-center gap-3"><div class="flex flex-1 items-center gap-2 text-[14px]"><span class="text-muted-foreground">Home</span>${ic('chevron-right', 'size-3.5 text-muted-foreground')}<span class="font-display text-[18px]">First Light</span>${Badge('Pre-release', 'success')}</div><span class="font-mono text-[12.5px] text-muted-foreground">1 of 7 done</span>${ChatButton(0, { active: true })}${Button('New activity', { s: 'sm', icon: 'plus', cls: 'h-9 rounded-full' })}</div>
    ${Card(`<div class="flex items-center justify-between px-3.5 pb-2 pt-3"><span class="text-[15px] font-semibold">Pre-release ${Badge('Now', 'success')}</span><span class="font-mono text-[12px] text-muted-foreground">1/6 done</span></div>${TASKS.map((t) => taskRow(...t)).join('')}`, 'overflow-hidden')}
    ${Card(`<div class="flex items-center justify-between p-3.5"><span class="text-[15px] font-semibold">Release day</span><span class="font-mono text-[12px] text-muted-foreground">Sat 2 Jan</span></div>`)}
  </div>
  ${Panel('Team chat', 'First Light · 4 people', THREAD(false))}
</div>`, 'studio.urganize.app/dashboard?release=first-light');

// D2: project page, panel closed, the button in the header
const dProject = Browser(`${TopNav()}<div class="flex flex-col gap-4 p-6" style="height:360px">
  <div class="flex items-start gap-5"><div class="h-[120px] w-[120px] shrink-0 rounded-xl bg-gradient-to-br from-violet-700 to-rose-600"></div><div class="flex-1"><div class="text-[13px] text-muted-foreground">Tobi · EP</div><div class="font-display text-[34px] leading-tight">Night Market</div><div class="mt-2 text-[13px] font-medium text-primary">● In the making</div></div><div class="flex items-center gap-2">${ChatButton(2)}<button aria-label="More" class="grid h-9 w-9 place-items-center rounded-full border border-input/60 bg-card/50">${ic('ellipsis')}</button>${Button('Set a release day', { s: 'sm', cls: 'h-9 rounded-full' })}</div></div>
  <div class="grid grid-cols-2 gap-4">${Card(`<div class="p-4"><div class="text-[15px] font-semibold">The idea</div><div class="mt-1 text-[14px] text-muted-foreground">Five songs about Lagos after dark.</div></div>`)}${Card(`<div class="p-4"><div class="text-[15px] font-semibold">Making the songs</div><div class="mt-1 text-[14px] text-muted-foreground">2 of 6 steps done</div></div>`)}</div>
</div>`, 'studio.urganize.app/dashboard/tobi/records/night-market');

// D3: artist page, the button opens this artist's chats
const dArtist = Browser(`${TopNav()}<div class="relative flex flex-col gap-4 p-6" style="height:420px">
  <div class="flex items-center gap-4">${Avatar('TB', 'h-16 w-16 text-[20px]')}<div class="flex-1"><div class="font-display text-[32px] leading-tight">Tobi</div><div class="text-[13px] text-muted-foreground">Afrobeats · Lagos</div></div>${ChatButton(5, { active: true })}</div>
  <div class="grid grid-cols-3 gap-4">${['In the making', 'Rolling out', 'Out now'].map((t) => Card(`<div class="h-[120px] p-4 text-[15px] font-semibold">${t}</div>`)).join('')}</div>
  <div class="glass-card absolute right-6 top-[100px] w-[360px] rounded-xl p-3" style="background:rgb(var(--card)/.94)"><div class="px-1 pb-1 text-[13px] font-semibold text-muted-foreground">Tobi’s team chats</div>${ARTIST_CHATS.map((r) => sheetRow(...r)).join('')}</div>
</div>`, 'studio.urganize.app/dashboard/tobi');

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[60px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['One button, same place everywhere', 'A chat bubble sits in the top bar of every rollout, project and artist page. On a computer it says “Team chat”. A green number shows new messages.'],
  ['Phone: full screen. Computer: beside the plan', 'On a phone the chat opens full screen and Back returns to the plan. On a computer it opens on the right and the plan stays in view, so you can talk and tick off tasks together.'],
  ['The artist page lists that artist’s chats', 'An artist has no chat of their own. The button opens a list of the artist’s rollout and project chats, newest first, with their new counts.'],
  ['It looks like a team chat now', 'Every message shows a face and a name. The AI has its own green mark and says who it is answering. The panel is the usual see-through card.'],
];
const changes = [
  ['Rollout pages had no way in', 'Now: the bubble in the top bar, on both phone and computer.'],
  ['The phone box went to your private AI without saying so', 'Now it says “Ask AI, just you”, so it is clear the team does not see it.'],
  ['The ⋯ on every message showed all the time', 'Now it shows on a long press (phone) or on hover (computer).'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build it and show it to you before it goes live.'],
  ['The artist page:', 'a list of that artist’s chats (recommended), or a new chat for the whole artist?'],
  ['The phone box at the bottom of a rollout:', 'keep it as your private AI, labelled “just you” (recommended), or make it type into the team chat?'],
  ['Team chats in the Assistant tab:', 'leave them there for now (recommended, decide later), or take them out now that every page has the button?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Team chat everywhere mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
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
</style>
</head>
<body class="min-h-screen overflow-x-hidden bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 3 Dec 2026 · issue #1504</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Team chat on every page</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Open the team chat from inside a rollout, a project in the making, or an artist page, on a phone or a computer. Names, songs and messages below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What was weird, and the fix</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${changes.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. A rollout', 'The bubble in the top bar. The 3 means 3 new messages. Tap it to open the chat.', pRollout, 'phone')}
      ${Screen('2. The team chat', 'Full screen. Faces and names on every message. You asked the AI, so only you see Yes and No. Your last message did not send, so it says so.', pChat, 'phone')}
      ${Screen('3. A brand new chat', 'What a project chat says before anyone has written in it.', pEmpty, 'phone')}
      ${Screen('4. A project in the making', 'The same bubble, in the same spot, beside the ⋯ menu.', pProject, 'phone')}
      ${Screen('5. An artist page', 'The bubble opens a list of this artist’s chats, with what was said last.', pArtist, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    <div class="flex flex-col gap-12">
      ${Screen('6. A rollout with the chat open, as Tobi sees it', 'The chat sits on the right and the plan stays in view. Kemi asked the AI, so Tobi sees “Waiting for Kemi to say yes”.', dRollout)}
      ${Screen('7. A project in the making', 'Team chat sits first in the row of buttons at the top. The 2 means 2 new messages.', dProject)}
      ${Screen('8. An artist page', 'Team chat opens the list of this artist’s chats. Pick one to open it on the right.', dArtist)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> what is weird today, from screenshots of the live code on a test copy of the app (no way in from a rollout, the phone box going to the private AI, no names on messages).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that people look for the chat in the top bar. All names, songs and messages are made up.</li>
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
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Real app images, embedded so the mock works offline.
const PUB = path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(PUB, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
