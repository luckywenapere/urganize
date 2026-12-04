// Builds docs/mocks/projects/mock.html (projects as their own objects, issue 1389) from shadcn/ui (new-york) class strings,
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



// The real wordmark (apps/web/public/images/urganize-logo.png): cream, inverted on light like .app-wordmark.
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// ---------- projects pieces ----------
const TYPE = {
  idea: ['Idea', 'lightbulb'], song: ['Song', 'music'], release: ['Release', 'disc-3'],
  video: ['Music video', 'clapperboard'], show: ['Show', 'mic-vocal'], deal: ['Brand deal', 'handshake'],
};
const TypeBadge = (t, extra = '') => Badge(`${TYPE[t][0]}${extra}`, 'outline', TYPE[t][1]);
const TypeIcon = (t) => `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-card/50 text-foreground">${ic(TYPE[t][1], 'size-[18px]')}</span>`;

// Stage track: done stages filled, the current one named.
const Stages = (names, at) => `<div class="flex flex-col gap-1.5">
  <div class="flex gap-1">${names.map((_, i) => `<span class="h-1.5 flex-1 rounded-full ${i <= at ? 'bg-primary' : 'bg-primary/15'}"></span>`).join('')}</div>
  <div class="flex justify-between text-[11.5px] text-muted-foreground">${names.map((n, i) => `<span class="${i === at ? 'font-semibold text-foreground' : ''}">${n}</span>`).join('')}</div>
</div>`;

// The shared bottom half of every project page.
const ShellTabs = (first) => Tabs(first === 'Chat' ? ['Chat', 'Files', 'Tasks'] : [first, 'Files', 'Chat', 'Team'], 0);
const TaskList = (items) => Card(`<div class="flex flex-col px-4 py-1">${items.map((t, i) => `<div class="flex min-h-[44px] items-center gap-3 ${i ? 'border-t border-border' : ''}">${Checkbox(false)}<span class="flex-1 text-[14.5px]">${t[0]}</span>${t[1] ? `<span class="font-mono text-[12px] text-muted-foreground">${t[1]}</span>` : ''}</div>`).join('')}</div>`);
const Stat = (label, value, sub = '') => Card(`<div class="p-3"><div class="text-[12.5px] text-muted-foreground">${label}</div><div class="font-display mt-0.5 text-[18px] tabular-nums">${value}</div>${sub ? `<div class="text-[12px] text-muted-foreground">${sub}</div>` : ''}</div>`);
const BackBtn = () => Button('', { v: 'outline', s: 'icon', icon: 'arrow-left', cls: 'h-10 w-10 rounded-full bg-card/50' });
const PageTop = (t, title, extra = '') => `<div class="flex items-center gap-3 pt-3">${BackBtn()}${TypeBadge(t, extra)}</div>
  <h2 class="font-display text-[26px] leading-tight">${title}</h2>`;
const Ink = (inner) => `<div class="rounded-xl bg-zinc-950 p-4 text-zinc-50 shadow">${inner}</div>`;
const Wave = (h = 'h-7') => `<div class="${h} flex-1" style="background:repeating-linear-gradient(90deg,rgba(250,250,250,.8) 0 2px,transparent 2px 5px);-webkit-mask:linear-gradient(90deg,#000 45%,rgba(0,0,0,.35) 45%);mask:linear-gradient(90deg,#000 45%,rgba(0,0,0,.35) 45%)"></div>`;

const Row = (t, title, sub) => `<div class="flex min-h-[56px] items-center gap-3 border-t border-border py-2 first:border-0">${TypeIcon(t)}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-semibold">${title} <span class="font-normal text-muted-foreground">· ${TYPE[t][0]}</span></div><div class="truncate text-[13px] text-muted-foreground">${sub}</div></div><span class="text-muted-foreground">${ic('chevron-right')}</span></div>`;
const Group = (t) => `<div class="pt-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">${t}</div>`;

// Screen 1: artist page, one Projects list
const s1 = Phone(`<div class="flex h-full flex-col gap-3 pt-3">
  <div class="flex items-center justify-between px-1">${Logo()}${Avatar('BD')}</div>
  ${Ink(`<div class="font-mono text-[11px] uppercase tracking-wider text-zinc-400">Up next</div><div class="mt-1 text-[16px] font-semibold">Lagos show is in 9 days</div><div class="text-[13px] text-zinc-300">₦1.5M still to collect</div>`)}
  ${Card(`${CardHeader('Projects', '', Button('New project', { v: 'outline', s: 'sm', icon: 'plus', cls: 'h-9 bg-card/50' }))}
    <div class="flex flex-col px-4 pb-2">
      ${Group('Now')}
      ${Row('song', 'Ohema', 'Mixing · splits 2 of 3 signed · 4 new notes')}
      ${Row('video', 'Ohema video', 'Shoot 14 Dec · ₦2.1M of ₦3.5M spent')}
      ${Row('show', 'Eko Hotel, Lagos', '13 Dec · half the fee paid')}
      ${Row('deal', 'Pulse drink', 'Draft reel due tomorrow')}
      ${Row('idea', 'Amapiano thing?', '1 voice note')}
      ${Group('Out')}
      ${Row('release', 'Honest', 'Out 28 days ago · 23 of 24 done')}
    </div>`)}
</div>`);

// Screen 2: New project sheet
const s2 = Phone(`<div class="flex h-full flex-col pt-3 opacity-40">${Card('<div class="h-[300px]"></div>')}</div>`, { overlay: `<div class="glass-card absolute inset-x-0 bottom-0 flex flex-col gap-4 rounded-t-[28px] px-4 pb-8 pt-3">
  <span class="mx-auto h-1 w-10 rounded-full bg-foreground/20"></span>
  <div class="font-display text-[20px]">What are we working on?</div>
  ${Input('Ohema video', { cls: 'h-12 text-[16px]' })}
  ${Label('What is it?')}
  ${ToggleGroup(['Just an idea', 'Song', 'Release', 'Music video', 'Show', 'Brand deal'], 3)}
  <div class="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-input/60 bg-card/50 px-3.5 text-[14.5px]"><span class="text-muted-foreground">For which song?</span><span class="flex items-center gap-1 font-semibold">Ohema ${ic('chevron-right', 'size-3.5')}</span></div>
  ${Button('Start the project', { s: 'lg', cls: 'w-full' })}
</div>` });

// Screen 3: Song
const s3 = Phone(`<div class="flex h-full flex-col gap-3">
  ${PageTop('song', 'Ohema')}
  ${Ink(`<div class="flex items-center gap-3"><span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zinc-50 text-zinc-950">${ic('play', 'size-4')}</span>${Wave()}</div><div class="mt-2 text-[13px] text-zinc-300">Mix 4 · yesterday · <span class="font-mono">3:12</span></div>`)}
  <div class="grid grid-cols-2 gap-2">${Stat('Tempo and key', '114 · F♯ min')}${Stat('Splits', '2 of 3 signed')}</div>
  ${Card(`<div class="p-3.5">${Stages(['Idea', 'Writing', 'Recording', 'Mixing', 'Mastered'], 3)}</div>`)}
  ${Card(`<div class="flex items-center justify-between gap-3 p-3.5"><div><div class="font-semibold">Get feedback</div><div class="text-[13px] text-muted-foreground">4 listened to mix 4 · 4 new notes</div></div>${Button('Share', { v: 'outline', s: 'sm', icon: 'share-2', cls: 'h-10 bg-card/50' })}</div>`)}
  ${ShellTabs('Tasks 3')}
  ${TaskList([['Send mix 4 to Sarz', 'Fri'], ['Get Kel to sign the split', '']])}
</div>`, { bottom: Button('Plan the release', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' }) });

// Screen 4: Music video
const s4 = Phone(`<div class="flex h-full flex-col gap-3">
  ${PageTop('video', 'Ohema video', ' · for Ohema')}
  ${Ink(`<div class="flex items-center gap-2 text-[16px] font-semibold">${ic('map-pin')}Shoot 14 Dec, Lekki</div><div class="mt-1 text-[13px] text-zinc-300">Call time <span class="font-mono">7:00</span> · director: Dami</div>`)}
  ${Card(`<div class="flex flex-col gap-2 p-3.5"><div class="flex justify-between text-[13px]"><span class="text-muted-foreground">Budget</span><span class="font-semibold tabular-nums">₦2.1M of ₦3.5M</span></div>${Progress(60)}</div>`)}
  ${Tabs(['Treatment', 'Rough cut', 'Final', '9:16'], 0)}
  ${Card(`<div class="p-3.5">${Stages(['Treatment', 'Prep', 'Shoot', 'Edit', 'Final'], 1)}</div>`)}
  ${ShellTabs('Tasks 5')}
  ${TaskList([['Get the location permit', '10 Dec'], ['Pay the director half', '']])}
</div>`);

// Screen 5: Brand deal
const s5 = Phone(`<div class="flex h-full flex-col gap-3">
  ${PageTop('deal', 'Pulse drink')}
  ${Ink(`<div class="text-[16px] font-semibold">Draft reel due tomorrow</div><div class="mt-1 text-[13px] text-zinc-300">2 of 5 posts done · contact: Ada</div>`)}
  <div class="grid grid-cols-2 gap-2">${Stat('Fee', '₦4M')}${Stat('Paid', '₦2M', 'invoice 2 sent')}</div>
  ${Alert('', 'No other drink brand until 1 March.', { icon: 'triangle-alert', v: 'warn' })}
  ${Card(`<div class="p-3.5">${Stages(['Talks', 'Signed', 'Approval', 'Live', 'Paid'], 2)}</div>`)}
  ${ShellTabs('Tasks 4')}
  ${TaskList([['Send the draft reel to Ada', 'Tue'], ['Chase invoice 2', '']])}
</div>`);

// Screen 6: Idea
const s6 = Phone(`<div class="flex h-full flex-col gap-3">
  ${PageTop('idea', 'Amapiano thing?')}
  ${Card(`<div class="p-3.5"><div class="text-[12.5px] text-muted-foreground">Note</div><p class="mt-1 text-[15px] leading-relaxed">Log drum, slow. Ask her team in January when she is back in Lagos.</p></div>`)}
  ${Card(`<div class="flex items-center gap-3 p-3.5"><span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('play', 'size-4')}</span><div><div class="font-semibold">Voice note</div><div class="text-[13px] text-muted-foreground"><span class="font-mono">0:48</span> · from the Tuesday session</div></div></div>`)}
  ${Card(`<div class="flex items-center justify-between gap-3 p-3.5"><div><div class="font-semibold">Get feedback</div><div class="text-[13px] text-muted-foreground">Share the voice note privately</div></div>${Button('Share', { v: 'outline', s: 'sm', icon: 'share-2', cls: 'h-10 bg-card/50' })}</div>`)}
  ${ShellTabs('Chat')}
  <div class="mt-auto text-[13px] text-muted-foreground">Turn this into a</div>
  ${ToggleGroup(['Song', 'Music video', 'Show', 'Brand deal'], -1)}
</div>`);

// Screen 7: computer, the Song page
const desk = `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-14 items-center justify-between border-b border-border px-6">${Logo()}<div class="inline-flex h-9 items-center rounded-full bg-card/50 p-1 text-sm"><span class="rounded-full bg-background px-4 py-1 font-medium shadow">Home</span><span class="px-4 py-1 text-muted-foreground">Ask Chappi</span></div>${Avatar('BD')}</div>
  <div class="mx-auto grid max-w-[1000px] gap-4 p-6 md:grid-cols-[1fr_300px]">
    <div class="flex min-w-0 flex-col gap-3">
      <div class="flex items-center gap-3">${BackBtn()}${TypeBadge('song')}<span class="text-[13px] text-muted-foreground">Babyboy Dorian</span></div>
      <h2 class="font-display text-[34px] leading-tight">Ohema</h2>
      ${Ink(`<div class="flex items-center gap-3"><span class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-zinc-50 text-zinc-950">${ic('play')}</span>${Wave('h-8')}<span class="font-mono text-[12px] text-zinc-300">3:12</span></div>`)}
      <div class="grid grid-cols-3 gap-3">${Stat('Tempo and key', '114 · F♯ min')}${Stat('Splits', '2 of 3 signed')}${Stat('Feedback', '4 new notes', 'on mix 4')}</div>
      ${Card(`<div class="p-4">${Stages(['Idea', 'Writing', 'Recording', 'Mixing', 'Mastered'], 3)}</div>`)}
      ${Tabs(['Tasks 3', 'Files', 'Chat', 'Team'], 0)}
      ${TaskList([['Send mix 4 to Sarz', 'Fri'], ['Get Kel to sign the split', ''], ['Book mastering', '']])}
    </div>
    <div class="flex flex-col gap-3">
      ${Card(`${CardHeader('Get feedback', 'Private link for mix 4')}<div class="flex flex-col gap-2 p-4 pt-2"><div class="text-[13px] text-muted-foreground">4 listened · 2 stopped at the hook</div>${Button('Share', { v: 'outline', icon: 'share-2', cls: 'w-full bg-card/50' })}</div>`)}
      ${Card(`${CardHeader('Linked projects', '')}<div class="flex flex-col px-4 pb-2">${Row('video', 'Ohema video', 'Shoot 14 Dec')}</div>`)}
      ${Button('Plan the release', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' })}
    </div>
  </div>
</div>`;

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[60px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['One project, many types', 'Idea, song, release, music video, show and brand deal. Every page keeps the same bottom half: tasks, files, chat and team.'],
  ['The top changes by type', 'A song shows its player, tempo and splits. A video shows the shoot day and the budget. A deal shows what is due and what is owed.'],
  ['Get feedback is a button (decided)', 'No longer its own project. Song, release and idea pages carry a Share button that uses the latest version.'],
  ['Release and Show keep their pages', 'They appear in the Projects list but open the pages that exist today. Nothing is rebuilt.'],
];
const asks = [
  ['Which types first?', 'Recommended: Idea, Song, Music video, Brand deal. Release and Show are already built.'],
  ['Release in the Projects list,', 'opening the rollout page as it is today: yes (recommended) or no?'],
  ['Money on shows and deals,', 'typed in by hand with no payments moving: yes (recommended) or no?'],
  ['One projects table', 'that next records and feedback projects move into, with old links redirecting: yes (recommended) or no?'],
];
const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Projects mock</title>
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
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 4 Dec 2026 · issue #1389</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Every project is its own thing</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Each box on the artist page becomes a project with a type. Its page is built for what it is. Names and numbers below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. The artist page', 'One Projects list replaces In the making and Get feedback. Each row shows the one number that matters for its type.', s1, 'phone')}
      ${Screen('2. New project', 'Name first. Then one tap for the type, starting on Just an idea, so nobody has to decide straight after a session.', s2, 'phone')}
      ${Screen('3. A song', 'The latest mix plays at the top. Tempo, key and splits are what a producer asks first. Feedback lives here now.', s3, 'phone')}
      ${Screen('4. A music video (new)', 'The shoot day and the money are what slip. The cut tabs keep treatment, rough cut and final in one place.', s4, 'phone')}
      ${Screen('5. A brand deal (new)', 'What is due next, what is owed, and what the artist cannot do while the deal runs.', s5, 'phone')}
      ${Screen('6. Just an idea', 'No steps, no dates. A note, voice notes and chat. One tap turns it into a song, video, show or deal, keeping everything in it.', s6, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('7. A song on a computer', 'Same page, wider. Feedback and linked projects sit on the right.', desk)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> the project types, their steps and what each page leads with come from four rounds with Google AI on how music teams run projects, pushed on small phone-first teams in Nigeria.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> which types people will use most. No click data exists yet. Every name and number on the screens is made up.</li>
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
  content: ['${path.join(__dirname, 'src.html').split(path.sep).join('/')}'],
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
const PUB = process.env.MOCK_IMAGES || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(PUB, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
