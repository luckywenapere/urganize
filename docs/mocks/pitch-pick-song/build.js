// Builds docs/mocks/pitch-pick-song/mock.html (pick your song in Send to curators, issue 1501) from shadcn/ui (new-york) class strings,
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


// ---------- form pieces ----------
const Radio = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-primary shadow"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span></span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-full border border-input shadow-sm"></span>`;

// ---------- pitch pieces ----------
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
const Credit = (n) => `<span class="inline-flex items-center gap-1 tabular-nums">${n}${ic('coins', 'size-3.5')}</span>`;

// A flat initials tile stands in for cover art (never a gradient).
const Cover = (i, size = 'h-11 w-11 text-[13px]', tone = 'bg-amber-500/20 text-amber-800 dark:text-amber-200') =>
  `<span class="grid ${size} shrink-0 place-items-center rounded-lg font-semibold ${tone}">${i}</span>`;
const PlayDot = (cls = 'h-9 w-9') => `<span class="grid ${cls} shrink-0 place-items-center rounded-full bg-foreground text-background">${ic('play', 'size-4 fill-current')}</span>`;

const TopBar = (title, sub = 'Pitch') => `<div class="flex items-center gap-2 py-2">${ic('arrow-left', 'size-5')}<div class="min-w-0"><div class="truncate text-[15px] font-semibold leading-tight">${title}</div><div class="text-[12px] text-muted-foreground">${sub}</div></div></div>`;

const Heading = () => `<div class="mt-1"><div class="font-display text-[22px] leading-tight">Send to curators</div><div class="mt-0.5 text-[13px] text-muted-foreground">A listen and a written reply in 7 days, or your credits back.</div></div>`;

const Platforms = (active = 0) => `<div class="grid grid-cols-4 gap-0.5 rounded-[10px] bg-muted/70 p-0.5 text-[13px]">${['Spotify', 'Apple Music', 'Audiomack', 'YouTube'].map((p, i) => `<span class="grid h-9 place-items-center truncate rounded-[8px] px-1 ${i === active ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground'}">${p}</span>`).join('')}</div>`;

const CURATORS = [['TO', 'Tunde O.', 'Afro Vibes Daily', 100, true], ['AN', 'Ada N.', 'Naija Fresh Finds', 100, true], ['DJ', 'DJ Bayo', 'Owambe Mix', 0, false]];
const Curators = (rows = CURATORS) => Card(`<ul>${rows.map(([i, n, p, c, on], k) => `<li class="flex items-center gap-3 pl-4">
  <span class="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full ${on ? 'bg-primary text-primary-foreground' : 'ring-[1.5px] ring-inset ring-foreground/30'}">${on ? ic('check', 'size-3.5') : ''}</span>
  ${Avatar(i, 'h-11 w-11 text-[13px]')}
  <span class="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 ${k ? 'border-t border-border' : ''}"><span class="min-w-0 flex-1"><span class="block truncate text-[15px]">${n}</span><span class="block truncate text-[13px] text-muted-foreground">${p}</span></span><span class="text-[15px] text-muted-foreground">${c ? Credit(c) : 'Free'}</span></span></li>`).join('')}</ul>`);

// The new Song row: the picked song, playable, with Change.
const SongPicked = (title = 'Lagos Rain', meta = 'Version 2 · 3:12', i = 'LR') => `<div class="flex items-center gap-3 px-4 py-3">
  ${Cover(i)}
  <span class="min-w-0 flex-1"><span class="block text-[12px] text-muted-foreground">Song</span><span class="block truncate text-[15px] font-semibold">${title}</span><span class="block font-mono text-[12px] text-muted-foreground">${meta}</span></span>
  ${PlayDot()}${Button('Change', { v: 'ghost', s: 'sm', iconRight: 'chevron-down', cls: 'h-11 px-2 text-[13px]' })}</div>`;

const NOTE = 'Hi Tunde, this is Kemi’s new single. Afrobeats, 104 BPM. I think it fits Afro Vibes Daily.';
const NoteAndKit = () => `<div class="ml-4 border-t border-border pr-4 pt-3"><div class="text-[12px] text-muted-foreground">Note</div><div class="py-2 text-[15px] leading-relaxed">${NOTE}</div></div>
  <div class="ml-4 flex items-center gap-2 border-t border-border py-3 pr-4 text-[13px] text-muted-foreground"><span class="text-primary">${ic('check', 'size-3.5')}</span>Your kit goes with it</div>`;

const SongCard = (inner) => Card(inner, 'overflow-hidden');

const SendBar = (disabled = false) => `<div class="flex items-center gap-3"><div class="min-w-0 flex-1 text-[13px] leading-tight"><div class="font-semibold">${disabled ? 'Add your song to send' : '200 credits'}</div><div class="text-muted-foreground">You have 450</div></div>${Button('Send to 2', { s: 'lg', cls: `px-6 ${disabled ? 'opacity-40' : ''}`, icon: 'send' })}</div>`;

const Sheet = (inner) => `<div class="absolute inset-0 bg-black/40"></div><div class="absolute inset-x-0 bottom-0 rounded-t-[24px] border-t border-border bg-card px-4 pb-7 pt-2 shadow-2xl"><div class="mx-auto mb-3 h-1 w-9 rounded-full bg-foreground/20"></div>${inner}</div>`;

const PickRow = ({ i, title, meta, on = false, right = '', tone }) => `<div class="flex min-h-[60px] items-center gap-3 rounded-lg border px-3 py-2 ${on ? 'border-primary bg-primary/[.08]' : 'border-input/40'}">${Radio(on)}${Cover(i, 'h-10 w-10 text-[12px]', tone)}<span class="min-w-0 flex-1"><span class="block truncate text-[15px] font-semibold">${title}</span><span class="block text-[12.5px] text-muted-foreground">${meta}</span></span>${right}</div>`;

const T2 = 'bg-sky-500/20 text-sky-800 dark:text-sky-200';
const T3 = 'bg-violet-500/20 text-violet-800 dark:text-violet-200';
const PICK_ROWS = () => [
  PickRow({ i: 'LR', title: 'Lagos Rain', meta: '<span class="font-mono">Version 2 · 3:12</span>', on: true, right: PlayDot() }),
  PickRow({ i: 'OJ', title: 'Ojoro', meta: 'No file yet', tone: T2, right: Button('Upload', { v: 'outline', s: 'sm', icon: 'upload', cls: 'h-11 bg-card/60' }) }),
  PickRow({ i: 'SL', title: 'Sunday Light', meta: `<span class="inline-flex items-center gap-1">${ic('link', 'size-3')}Out · sends your smart link</span>`, tone: T3 }),
].join('');

const pickerSheet = Sheet(`<div class="flex items-start justify-between gap-3"><div><div class="font-display text-[20px] leading-tight">Which song?</div><div class="text-[13px] text-muted-foreground">Songs on Sunday Light EP</div></div>${ic('x', 'size-5 mt-1 text-muted-foreground')}</div>
  <div class="mt-4 flex flex-col gap-2">${PICK_ROWS()}</div>
  ${Button('Add another song', { v: 'ghost', icon: 'plus', cls: 'mt-2 h-11 w-full justify-start px-3 text-[15px]' })}
  <div class="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">Tap a song to pick it. Curators hear the version you pick. If you upload a new version later, pitches you already sent stay the same.</div>`);

const composer = (title, song, { note = true } = {}) => `<div class="flex h-full flex-col gap-3 overflow-hidden">${TopBar(title)}${Heading()}${Platforms()}${Curators()}${SongCard(song + (note ? NoteAndKit() : ''))}</div>`;

const emptySong = (wide = false) => `<div class="flex flex-col items-start gap-3 p-4">
  <div class="flex items-center gap-3"><span class="grid h-11 w-11 place-items-center rounded-lg bg-primary/10 text-primary">${ic('disc-3', 'size-5')}</span><div><div class="text-[15px] font-semibold">Add your song first</div><div class="text-[13px] text-muted-foreground">Curators play it right here. MP3 or WAV.</div></div></div>
  ${Button('Upload the song', { s: 'lg', icon: 'upload', cls: wide ? '' : 'w-full' })}
  <div class="${wide ? '' : 'w-full text-center'} text-[13px] text-muted-foreground">Once it is out, pitches send your smart link instead.</div></div>`;

const phone1 = Phone(composer('Sunday Light EP', SongPicked()), { bottom: SendBar() });
const phone2 = Phone(composer('Sunday Light EP', SongPicked()), { overlay: pickerSheet });
const phone3 = Phone(composer('Lagos Rain', emptySong(), { note: false }), { bottom: SendBar(true) });

const uploadSheet = (state) => Sheet(`<div class="flex items-start justify-between gap-3"><div><div class="font-display text-[20px] leading-tight">Upload your song</div><div class="text-[13px] text-muted-foreground">It joins Lagos Rain, so you upload it once.</div></div>${ic('x', 'size-5 mt-1 text-muted-foreground')}</div>
  <div class="mt-4 flex flex-col gap-2">${Label('Song name', 'text-[13px] text-muted-foreground font-normal')}${Input('Lagos Rain')}</div>
  <div class="mt-3 flex items-center gap-3 rounded-lg border border-input/40 px-3 py-3"><span class="grid h-10 w-10 place-items-center rounded-lg bg-muted text-muted-foreground">${ic('file-audio', 'size-5')}</span><span class="min-w-0 flex-1"><span class="block truncate text-[15px]">Lagos Rain final.wav</span><span class="block font-mono text-[12px] text-muted-foreground">48 MB · WAV</span></span><span class="text-[13px] font-semibold text-primary">Change</span></div>
  ${state === 'busy'
    ? `<div class="mt-4"><div class="mb-1.5 flex justify-between text-[13px]"><span>Making it lighter</span><span class="font-mono text-muted-foreground">62%</span></div>${Progress(62)}<div class="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">It becomes a light MP3 (about 9 MB) so it uploads fast on data. Your WAV stays on your phone.</div></div>
  ${Button('Uploading…', { s: 'lg', cls: 'mt-5 w-full opacity-60' })}`
    : `<div class="mt-4">${Alert('The upload stopped', 'Your network dropped at 70%. Try again keeps the file you picked.', { icon: 'circle-alert', v: 'danger' })}</div>
  ${Button('Try again', { s: 'lg', icon: 'refresh-cw', cls: 'mt-5 w-full' })}`}`);
const phone4 = Phone(composer('Lagos Rain', emptySong(), { note: false }), { overlay: uploadSheet('busy') });
const phone5 = Phone(composer('Lagos Rain', emptySong(), { note: false }), { overlay: uploadSheet('fail') });

const sent = Card(`<div class="flex flex-col items-center gap-3 px-5 py-7 text-center"><span class="grid h-12 w-12 place-items-center rounded-full bg-primary/15 text-primary">${ic('circle-check', 'size-6')}</span><div class="font-display text-[22px] leading-tight">Sent to 2 curators</div><div class="text-[14px] leading-relaxed text-muted-foreground">They will hear Lagos Rain, version 2. Replies come in 7 days, or your credits come back.</div>${Button('Pitch to more', { v: 'outline', s: 'lg', cls: 'mt-1 w-full bg-card/60' })}</div>`);
const phone6 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">${TopBar('Lagos Rain')}${Heading()}${Platforms()}${sent}</div>`);

const listen = (out) => `<div class="flex h-full flex-col gap-4 overflow-hidden pt-3"><div class="px-1">${Logo()}</div>
  ${Card(`<div class="flex flex-col items-center gap-3 p-5 text-center">${Cover('LR', 'h-44 w-44 text-[40px] rounded-xl')}<div><div class="font-display text-[24px] leading-tight">Lagos Rain</div><div class="text-[14px] text-muted-foreground">Kemi Ade · pitched to Afro Vibes Daily</div></div>
    <div class="flex w-full items-center gap-3">${PlayDot('h-12 w-12 [&_svg]:size-5')}<div class="flex-1">${Progress(34)}<div class="mt-1 flex justify-between font-mono text-[11.5px] text-muted-foreground"><span>1:05</span><span>3:12</span></div></div></div>
    ${out ? Button('Listen on Spotify', { v: 'outline', s: 'lg', icon: 'headphones', cls: 'w-full bg-card/60' }) : `<div class="font-mono text-[12px] text-muted-foreground">Not out yet · out on 16 Jan</div>`}</div>`)}
  ${Card(`<div class="p-4"><div class="text-[12px] text-muted-foreground">Note from Kemi’s team</div><div class="mt-1 text-[14.5px] leading-relaxed">${NOTE}</div></div>`)}
  ${Button('Reply in your inbox', { s: 'lg', cls: 'w-full' })}</div>`;
const phone7 = Phone(listen(false));

const SONG_ROWS = [
  ['LR', 'Lagos Rain', 'Done', '<span class="font-mono">Version 2 · 3:12</span>', PlayDot(), undefined],
  ['OJ', 'Ojoro', 'Mixing', 'No file yet', Button('Upload', { v: 'outline', s: 'sm', icon: 'upload', cls: 'h-11 bg-card/60' }), T2],
  ['SL', 'Sunday Light', 'Out', `<span class="inline-flex items-center gap-1">${ic('link', 'size-3')}Out · smart link</span>`, Button('Open', { v: 'outline', s: 'sm', cls: 'h-11 bg-card/60' }), T3],
];
const phone8 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">${TopBar('Sunday Light EP', 'Project · Kemi Ade')}
  ${Card(`${CardHeader('Songs', '3 songs on this project')}<div class="flex flex-col px-4 pb-2">${SONG_ROWS.map(([i, t, st, m, r, tone], k) => `<div class="flex min-h-[64px] items-center gap-3 py-2 ${k ? 'border-t border-border' : ''}">${Cover(i, 'h-10 w-10 text-[12px]', tone)}<span class="min-w-0 flex-1"><span class="flex items-center gap-2"><span class="truncate text-[15px] font-semibold">${t}</span>${Badge(st, st === 'Mixing' ? 'warn' : 'success')}</span><span class="block text-[12.5px] text-muted-foreground">${m}</span></span>${r}</div>`).join('')}</div>`)}
  ${Alert('', 'The file you uploaded in Pitch is the same song here. Upload once, and it is ready for the project, the rollout and every pitch.', { icon: 'info' })}</div>`);

// ---------- desktop ----------
function Desk(inner, url, crumb) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 min-w-0 items-center gap-1.5 truncate rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
    <div class="glass-bar flex items-center gap-4 border-b border-border px-6 py-3">${Logo()}<span class="flex items-center gap-1 text-[13px] text-muted-foreground">Kemi Ade ${ic('chevron-right', 'size-3')} ${crumb} ${ic('chevron-right', 'size-3')} <b class="font-semibold text-foreground">Pitch</b></span></div>
    <div class="relative">${inner}</div></div>`;
}
const summary = Card(`<div class="flex flex-col gap-3 p-5"><div class="text-[13px] text-muted-foreground">Your pitch</div>
  <div class="flex items-center gap-3">${Cover('LR', 'h-12 w-12 text-[13px]')}<div class="min-w-0"><div class="truncate text-[15px] font-semibold">Lagos Rain</div><div class="font-mono text-[12px] text-muted-foreground">Version 2 · 3:12</div></div></div>${Separator()}
  <div class="flex justify-between text-[14px]"><span>2 curators</span>${Credit(200)}</div><div class="flex justify-between text-[14px] text-muted-foreground"><span>You have</span>${Credit(450)}</div>
  ${Button('Send to 2', { s: 'lg', icon: 'send', cls: 'mt-1 w-full' })}<div class="text-center text-[12px] text-muted-foreground">A listen and a written reply in 7 days, or your credits back.</div></div>`);
const deskSong = `<div class="relative">${SongCard(`<div class="flex items-center gap-3 px-4 py-3">${Cover('LR')}<span class="min-w-0 flex-1"><span class="block text-[12px] text-muted-foreground">Song</span><span class="block text-[15px] font-semibold">Lagos Rain</span><span class="block font-mono text-[12px] text-muted-foreground">Version 2 · 3:12</span></span>${PlayDot()}${Button('Change', { v: 'outline', s: 'sm', iconRight: 'chevron-down', cls: 'h-9 ring-1 ring-ring' })}</div>${NoteAndKit()}`)}
  <div class="absolute right-3 top-[64px] z-10 w-[380px] max-w-[calc(100%-24px)] rounded-xl border border-border bg-card p-2 shadow-2xl"><div class="px-2 pb-2 pt-1 text-[12px] text-muted-foreground">Songs on Sunday Light EP</div><div class="flex flex-col gap-1.5">${PICK_ROWS()}</div>${Button('Add another song', { v: 'ghost', icon: 'plus', cls: 'mt-1 w-full justify-start' })}</div></div>`;
const deskGrid = (songBlock, right) => `<div class="grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_300px]"><div class="flex flex-col gap-4"><div><div class="font-display text-[30px] leading-tight">Send it to curators</div><div class="mt-1 text-[14px] text-muted-foreground">Pick curators, pick your song, say hi.</div></div><div class="max-w-[440px]">${Platforms()}</div>${Curators()}${songBlock}</div><div>${right}</div></div>`;
const desk1 = Desk(deskGrid(deskSong + '<div class="h-44"></div>', summary), 'studio.urganize.app/dashboard/rollouts/…?scene=pitch', 'Sunday Light EP');
const deskDialog = `<div class="absolute inset-0 grid place-items-center bg-black/40 p-6"><div class="w-full max-w-[460px] rounded-xl border border-border bg-card p-6 shadow-2xl">
  <div class="flex items-start justify-between"><div><div class="font-display text-[22px] leading-tight">Upload your song</div><div class="text-[13.5px] text-muted-foreground">It joins Lagos Rain, so you upload it once.</div></div>${ic('x', 'size-5 text-muted-foreground')}</div>
  <div class="mt-5 flex flex-col gap-2">${Label('Song name', 'text-[13px] text-muted-foreground font-normal')}${Input('Lagos Rain')}</div>
  <div class="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-input/70 bg-card/40 px-4 py-7 text-center"><span class="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">${ic('cloud-upload', 'size-5')}</span><div class="text-[15px] font-semibold">Drop the file here, or choose one</div><div class="text-[12.5px] text-muted-foreground">MP3 or WAV. A WAV becomes a light MP3 before it leaves your computer.</div>${Button('Choose file', { v: 'outline', cls: 'mt-1 bg-card/60' })}</div>
  <div class="mt-5 flex justify-end gap-2">${Button('Cancel', { v: 'ghost' })}${Button('Upload', { cls: 'opacity-40' })}</div></div></div>`;
const desk2 = Desk(`${deskGrid(SongCard(emptySong(true)), Card('<div class="p-5 text-[14px] text-muted-foreground">Add your song to see your pitch here.</div>'))}${deskDialog}`, 'studio.urganize.app/dashboard/rollouts/…?scene=pitch', 'Lagos Rain');

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[84px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['You pick the song, no pasting', 'The link box becomes a Song row. It lists the rollout’s songs. Tap one to pick it, tap play to check it is the right one.'],
  ['No file yet? Upload it there', 'A song with no file says so, with an Upload button. A rollout with no song at all shows “Add your song first”.'],
  ['One song, everywhere', 'It is the same song on the project page and the rollout. Upload once in Pitch and the project has it too.'],
  ['What the curator gets', 'A link to a page that plays the song. No sign-in, no download. Their inbox Listen button opens the same page. Once the song is out, they get your smart link instead.'],
  ['The version is fixed', 'A pitch keeps the version you sent. A new upload later does not change what curators already have.'],
  ['Masters stay with you', 'A WAV is made into a light MP3 on your phone before upload. Old pitches keep their old links.'],
  ['Out songs use your smart link', 'A song that is out is pitched with the rollout’s smart link (Altlink), never a pasted link. No smart link yet? We show you where to set it up.'],
];
const asks = [
  ['Decided 3 Dec:', 'songs that are out are pitched with the Altlink smart link; play and Upload go on the project page too. Building now.'],
];

const card = (t, d) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`;
const H2 = (t) => `<h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${t}</h2>`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pick your song mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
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
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 3 Dec 2026 · issue #1501</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Pick your song, don’t paste a link</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Send to curators asks you to pick the song from your rollout. If the song is not in Urganize yet, you upload it right there. The curator gets a page that plays it. Names, songs and credit prices below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${decisions.map(([t, d]) => card(t, d)).join('')}</div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    ${H2('On a phone')}
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. The song is picked', 'The link box is gone. The Song row shows the song, its version and length. Play checks it. Change opens the list.', phone1, 'phone')}
      ${Screen('2. Which song? (an EP)', 'Every song on the rollout. One with no file has Upload. One that is out goes with your smart link.', phone2, 'phone')}
      ${Screen('3. No song yet', 'A single with no song in Urganize. One button: Upload the song. Send waits until it is there.', phone3, 'phone')}
      ${Screen('4. Uploading', 'The name comes from the rollout. A WAV is made lighter first, with the size shown, so it works on data.', phone4, 'phone')}
      ${Screen('5. Upload stopped', 'Plain words and Try again. The file you picked is kept.', phone5, 'phone')}
      ${Screen('6. Sent', 'Says which song and which version went out.', phone6, 'phone')}
      ${Screen('7. What the curator opens', 'From the email or the inbox Listen button. Plays in the page, no sign-in, no download. Songs that are out do not use this page: the curator gets your smart link.', phone7, 'phone')}
      ${Screen('8. The same song on the project', 'The project page shows the file you uploaded in Pitch, with play and Upload.', phone8, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    ${H2('On a computer')}
    <div class="flex flex-col gap-12">
      ${Screen('9. Change opens the song list', 'Same list as the phone, as a menu under the Song row. Your pitch on the right shows the song before you send.', desk1)}
      ${Screen('10. Upload on a computer', 'Drop the file or choose it. Same rules as the phone.', desk2)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured (production, 3 Dec):</b> 25 pitches sent, every one a pasted link (11 Spotify, 14 SoundCloud). 9 songs on projects, none with a file.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Checked with Google’s AI (Gemini):</b> it agreed with fixing the version on a pitch and one song for project and rollout, and said not to make hidden projects. Full notes on issue #1501.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> names, songs, curators, prices and the WAV to MP3 size (about 5 times smaller) are examples.</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'light');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;
fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: ['./src.html'] /* relative: a Windows absolute path breaks the config */,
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
