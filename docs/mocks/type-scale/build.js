// Builds docs/mocks/type-scale/mock.html (one type scale and no DM Mono, issue 1555, audit fix 6 of #1543)
// from the /mock kit (~/.claude/skills/mock/kit/build.js): app tokens, lucide icons, Tailwind compiled inline.
//
// Setup once: in a folder OUTSIDE the pnpm workspace (npm refuses `workspace:*` inside it),
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then
// MOCK_DEPS=<that folder> [MOCK_IMG=<folder with urganize-logo.png and wallpapers/>] node build.js
//
// Every "before" size below was measured on production on 5 Dec 2026 (getComputedStyle, 1024px wide).
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const DEPS = process.env.MOCK_DEPS || __dirname;
const OUT = path.join(__dirname, 'mock.html');
const WORK = DEPS;
const missing = new Set();
function ic(name, cls = 'size-4') {
  const p = path.join(DEPS, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) { missing.add(name); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`)
    .replace(/\n\s*/g, ' ').trim();
}
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[16px] w-auto">`;

// ---------- text with its size on it ----------
// T(px, text, cls, mono): a run of text at an exact pixel size. "Show sizes" prints the size beside it,
// red when it is off the new scale, so the before and after can be compared at a glance.
const SCALE = [11, 13, 15, 20, 36, 28, 64, 40];
const LH = { 9: 12, 10: 14, 11: 16, 11.52: 16, 12: 16, 13: 20, 14: 22, 15: 24, 16: 24, 17: 24, 18: 26, 20: 28, 22: 28, 28: 34, 30: 38, 34: 40, 36: 44, 40: 44, 64: 68, 73.6: 77 };
function T(px, text, cls = '', mono = false, tag = 'span') {
  const off = !SCALE.includes(px) || mono;
  const lh = LH[px] ? `line-height:${LH[px]}px;` : '';
  return `<${tag} class="sz ${off ? 'sz-off' : ''} ${mono ? 'mono' : ''} ${cls}" data-px="${px}${mono ? ' mono' : ''}" style="font-size:${px}px;${lh}">${text}</${tag}>`;
}

// ---------- frames ----------
function Window(inner, host = 'studio.urganize.app') {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-xl">
    <div class="glass-bar flex h-8 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="mx-auto flex h-5 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[11px] text-muted-foreground">${ic('lock', 'size-3')}${host}</span></div>
    ${inner}
  </div>`;
}
const Nav = (before) => `<div class="glass-bar flex items-center gap-4 border-b border-border px-5 py-2.5">
  ${Logo()}${T(before ? 10 : 11, 'Beta', 'rounded-full bg-primary/15 px-1.5 font-semibold text-primary')}
  <div class="ml-4 flex gap-4">${T(13, 'Home', 'font-semibold')}${T(13, 'Ask Chappi', 'text-muted-foreground')}${T(13, 'Rollouts', 'text-muted-foreground')}</div>
  <span class="ml-auto grid h-7 w-7 place-items-center rounded-full bg-primary/20">${T(before ? 12 : 11, 'OY', 'font-bold text-primary')}</span>
</div>`;

// 1. Home
function Home(before) {
  const b = before;
  const row = (name, sub) => `<div class="flex items-center gap-3 border-b border-border py-2.5"><span class="h-8 w-8 rounded-full bg-primary/25"></span><div class="flex flex-col">${T(b ? 17 : 15, name, 'font-semibold')}${T(b ? 11 : 13, sub, 'text-muted-foreground')}</div></div>`;
  return Window(`${Nav(b)}
  <div class="grid grid-cols-[1.4fr_1fr] gap-8 px-8 py-8">
    <div class="flex flex-col gap-4">
      ${T(13, 'Saturday morning', 'text-muted-foreground')}
      ${T(b ? 34 : 36, 'Good morning, Oyin.', 'font-display', false, 'h1')}
      <div class="glass-card flex h-12 items-center rounded-full px-5">${T(15, 'Message Chappi', 'text-muted-foreground')}</div>
      <div class="mt-4 flex items-baseline justify-between border-b border-border pb-2">${T(b ? 22 : 20, 'Artists', 'font-semibold', false, 'h2')}${T(13, 'See all', 'text-muted-foreground')}</div>
      ${row('Babyboy Dorian', 'Honest, out 6 Nov')}${row('T3n', 'Nothing planned')}
    </div>
    <div class="flex flex-col gap-4">
      <div class="border-b border-border pb-2">${T(b ? 18 : 20, 'Next drop', 'font-semibold', false, 'h2')}</div>
      ${T(b ? 18 : 15, 'Nothing is dated yet', '')}
      <div class="mt-2 grid grid-cols-2 gap-4">
        <div class="flex flex-col gap-1">${T(b ? 18 : 15, 'My tasks', 'font-semibold')}${T(11, 'Nothing open', 'text-muted-foreground')}</div>
        <div class="flex flex-col gap-1">${T(b ? 18 : 15, 'Delegated', 'font-semibold')}${T(11, 'Quiet', 'text-muted-foreground')}</div>
      </div>
      <div class="mt-2 flex items-baseline justify-between border-b border-border pb-2">${T(b ? 22 : 20, 'Team', 'font-semibold', false, 'h2')}</div>
      <div class="flex items-center justify-between">${T(b ? 15 : 15, 'Oyin', '')}${T(11, 'Owner', 'text-muted-foreground')}</div>
    </div>
  </div>`);
}

// 2. Rollout header (a delivered release)
function Rollout(before) {
  const b = before;
  const pill = (name, dates, count) => `<div class="glass-card flex flex-1 flex-col gap-0.5 rounded-xl px-3 py-2">
    <div class="flex items-center justify-between">${T(b ? 11 : 13, name, 'font-semibold')}${T(b ? 10 : 11, count, 'whitespace-nowrap text-muted-foreground tabular-nums', b)}</div>${T(11, dates, 'text-muted-foreground')}</div>`;
  const btn = (l, primary) => `<span class="inline-flex h-8 items-center rounded-full px-3 ${primary ? 'bg-primary text-primary-foreground' : 'border border-input/50 bg-card/50'}">${T(13, l, 'font-medium')}</span>`;
  const weeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7'];
  return Window(`${Nav(b)}
  <div class="flex flex-col gap-4 px-8 py-6">
    <div class="flex items-center gap-3">
      <span class="grid h-8 w-8 place-items-center rounded-full bg-card/60">${ic('arrow-left', 'size-4')}</span>
      <div class="flex flex-col">${T(13, 'Babyboy Dorian', 'text-muted-foreground')}
        <div class="flex items-center gap-2">${T(b ? 15 : 20, 'Honest', 'font-semibold', false, 'h1')}
          ${b ? T(10, 'DELIVERED', 'rounded-full bg-primary/15 px-2 py-0.5 font-bold tracking-[0.12em] text-primary', true) : T(11, 'Delivered', 'rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary')}
        </div>
      </div>
      <div class="ml-auto flex flex-col items-end">${b ? `<span class="flex gap-1">${T(11, 'Released', 'text-muted-foreground')}${T(11, '· 21', 'text-muted-foreground', true)}</span>${T(13, '23 done · 1 cancelled', 'text-muted-foreground', true)}` : `${T(13, 'Released 6 Nov', 'text-muted-foreground')}${T(13, '23 done · 1 cancelled', 'text-muted-foreground tabular-nums')}`}</div>
    </div>
    <div class="flex flex-wrap gap-2">${btn('Team chat')}${btn('Brief')}${btn('Work the plan')}${btn('New activity', true)}</div>
    <div class="flex gap-2">${pill('Pre-release', '18 Sept to 4 Dec', '17 / 17')}${pill('Release', '6 Nov to 7 Nov', '3 / 3')}${pill('Post-release', '21 Nov to 28 Nov', '3 / 3')}</div>
    <div class="glass-card rounded-xl px-4 py-3">
      <div class="flex justify-between">${weeks.map(w => T(b ? 10 : 11, w, 'text-muted-foreground tabular-nums')).join('')}</div>
      <div class="relative mt-2 h-2 rounded-full bg-foreground/10"><div class="absolute inset-y-0 left-0 w-full rounded-full bg-primary/50"></div></div>
      <div class="mt-1 flex justify-end">${T(b ? 9 : 11, 'Today', 'font-semibold text-primary')}</div>
    </div>
    <div class="glass-card flex items-center justify-between rounded-xl px-4 py-3">
      <div class="flex flex-col">${T(15, 'Reviewed', 'font-semibold')}${T(b ? 12 : 13, 'First release in a while', 'text-muted-foreground')}</div>
      ${T(b ? 16 : 15, 'All clear', 'font-medium text-primary')}
    </div>
  </div>`);
}

// 3. Settings: Artists and brand
function Settings(before) {
  const b = before;
  const label = (t) => b
    ? `<div class="flex flex-col gap-2">${T(11, t.toUpperCase(), 'font-bold tracking-[0.18em] text-muted-foreground', true)}${T(13, t, 'text-muted-foreground')}</div>`
    : T(13, t, 'font-medium text-muted-foreground');
  const field = (v) => `<div class="flex h-10 items-center rounded-lg border border-input/60 bg-card/50 px-3">${T(15, v, '')}</div>`;
  const artist = (n, c) => `<div class="flex items-center gap-3 border-b border-border py-2.5 last:border-0"><span class="h-6 w-6 rounded-full" style="background:${c}"></span>${T(15, n, '')}</div>`;
  return Window(`${Nav(b)}
  <div class="grid grid-cols-[180px_1fr] gap-6 px-8 py-6">
    <div class="glass-card flex h-fit flex-col gap-2.5 rounded-xl p-4">
      ${T(11, 'Your team', 'font-semibold text-muted-foreground')}
      ${['Team', 'Artists and brand', 'Plan and billing', 'Notifications', 'Security'].map((x, i) => T(13, x, i === 1 ? 'font-semibold' : 'text-muted-foreground')).join('')}
    </div>
    <div class="flex flex-col gap-4">
      ${T(b ? 30 : 36, 'Artists and brand', 'font-display', false, 'h1')}
      <div class="glass-card flex flex-col gap-4 rounded-xl p-5">
        ${T(b ? 18 : 20, 'Your team', 'font-semibold', false, 'h2')}
        <div class="flex flex-col gap-2">${label('Team name')}${field('Urganize Music')}</div>
        <div class="flex flex-col gap-2">${label('Team logo')}<div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-lg bg-primary/20">${T(b ? 16 : 15, 'OY', 'font-bold text-primary')}</span><span class="inline-flex h-8 items-center rounded-full border border-input/50 bg-card/50 px-3">${T(13, 'Upload logo', 'font-medium')}</span></div></div>
      </div>
      <div class="glass-card flex flex-col gap-1 rounded-xl p-5">
        ${T(b ? 18 : 20, 'Artists', 'font-semibold', false, 'h2')}
        ${artist('Babyboy Dorian', '#7c5cbf')}${artist('T3n', '#2f8f63')}
      </div>
    </div>
  </div>`);
}

// 4. Marketing hero (urganize.app)
function Hero(before) {
  const b = before;
  return Window(`<div class="glass-bar flex items-center gap-5 border-b border-border px-6 py-3">${Logo()}
    <div class="ml-4 flex gap-5">${T(b ? 14 : 15, 'Product', '')}${T(b ? 14 : 15, 'Community', '')}</div>
    <div class="ml-auto flex items-center gap-4">${T(b ? 14 : 15, 'Log in', '')}<span class="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-background">${T(b ? 14 : 15, 'Create your account', 'font-medium')}</span></div></div>
  <div class="flex flex-col items-center px-8 pb-12 pt-12 text-center">
    ${b ? T(11.52, 'THE OPERATING SYSTEM FOR INDEPENDENT MUSIC CAREERS', 'tracking-[0.24em] text-primary', true) : T(13, 'The operating system for independent music careers', 'font-semibold text-primary')}
    <h1 class="mt-5 max-w-[560px] font-display" style="letter-spacing:-0.03em">${T(b ? 73.6 : 64, 'A music career shouldn’t run <span class="block text-primary">on a group chat.</span>', '', false, 'span')}</h1>
    <p class="mt-5 max-w-[440px]">${T(20, 'Tell it your goals. It makes the plan, and your team knows what to do and when.', 'text-muted-foreground')}</p>
    <div class="mt-7 flex gap-3"><span class="inline-flex h-11 items-center rounded-full bg-primary px-5 text-primary-foreground">${T(b ? 16 : 15, 'Build my plan', 'font-semibold')}</span><span class="inline-flex h-11 items-center rounded-full border border-input/50 bg-card/50 px-5">${T(b ? 16 : 15, 'Watch the demo', 'font-medium')}</span></div>
    <div class="mt-4">${b ? T(11.52, 'PUBLIC BETA · CANCEL ANY TIME', 'tracking-[0.24em] text-muted-foreground', true) : T(13, 'Public beta. Cancel any time.', 'text-muted-foreground')}</div>
    <div class="mt-3">${T(b ? 14 : 13, '46 music teams have planned 56 releases in Urganize.', 'text-muted-foreground tabular-nums')}</div>
  </div>`, 'urganize.app');
}

// ---------- the scale ----------
const steps = [
  ['Label', 11, 16, '600', 'Badges, column labels, the owner tag, week numbers. The smallest text anywhere.', 'Delivered'],
  ['Small', 13, 20, '400', 'Menus, captions, buttons, dates, counts.', '23 done · 1 cancelled'],
  ['Body', 15, 24, '400', 'What people read: rows, fields, messages, names.', 'Babyboy Dorian'],
  ['Section', 20, 28, '600', 'The heading over a card or a list.', 'Artists'],
  ['Page title', 36, 44, '700', 'One per page. 28 on a phone.', 'Good morning, Oyin.'],
  ['Display', 64, 68, '700', 'The website hero only. 40 on a phone.', 'On a group chat.'],
];
const ScaleCard = `<div class="glass-card wp-soft flex flex-col rounded-2xl p-6">
  ${steps.map(([n, px, lh, w, use, ex], i) => `<div class="grid grid-cols-[110px_1fr] items-baseline gap-6 ${i ? 'border-t border-border' : ''} py-4">
    <div class="flex flex-col"><span class="text-[13px] font-semibold">${n}</span><span class="text-[13px] tabular-nums text-muted-foreground">${px} / ${lh}px</span></div>
    <div class="flex min-w-0 flex-col gap-1"><span class="truncate text-foreground" style="font-size:${Math.min(px, 64)}px;line-height:${lh}px;font-weight:${w};${px >= 36 ? 'letter-spacing:-0.02em' : ''}">${ex}</span><span class="text-[13px] text-muted-foreground">${use}</span></div>
  </div>`).join('')}
</div>`;

const MonoCompare = `<div class="grid gap-3 sm:grid-cols-2">
  <div class="rounded-xl border border-zinc-300 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[13px] font-semibold text-zinc-500">Today: DM Mono</div><div class="mono mt-3 text-[20px] text-zinc-900 dark:text-zinc-100">DELIVERED · 23 done · 1 cancelled</div><div class="mono mt-1 text-[20px] text-zinc-900 dark:text-zinc-100">17 / 17 · W7 · 18 Sept</div></div>
  <div class="rounded-xl border border-zinc-300 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[13px] font-semibold text-zinc-500">New: DM Sans, numbers lined up</div><div class="mt-3 text-[20px] tabular-nums text-zinc-900 dark:text-zinc-100">Delivered · 23 done · 1 cancelled</div><div class="mt-1 text-[20px] tabular-nums text-zinc-900 dark:text-zinc-100">17 / 17 · W7 · 18 Sept</div></div>
</div>`;

const pairs = [
  ['Home', '8 sizes: 10, 11, 13, 15, 17, 18, 22, 34px', '5 sizes: 11, 13, 15, 20, 36px', Home],
  ['Rollout header, a delivered release', '7 sizes: 9, 10, 11, 12, 13, 15, 16px, and DM Mono on "DELIVERED", "· 21", "23 done · 1 cancelled", "17 / 17"', '4 sizes: 11, 13, 15, 20px. No mono. The name gets a real title size instead of 15px.', Rollout],
  ['Settings: Artists and brand', '8 sizes: 10, 11, 12, 13, 15, 16, 18, 30px, and a DM Mono "TEAM NAME" over every "Team name"', '5 sizes: 11, 13, 15, 20, 36px. One label per field.', Settings],
  ['Website hero (urganize.app)', '5 sizes in the hero (11.52, 14, 16, 20, 73.6px), 31 on the whole homepage, DM Mono on 83 pieces of text', '4 sizes: 13, 15, 20, 64px. No mono. Same shape and words.', Hero],
];
const Pair = ([name, before, after, fn], i) => `<section class="mx-auto mt-16 max-w-[1240px]">
  <h2 class="text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">${i + 1}. ${name}</h2>
  <div class="mt-4 grid gap-6 lg:grid-cols-2">
    <figure class="flex min-w-0 flex-col gap-3"><figcaption><span class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">Today</span> <span class="text-[13px] text-zinc-500">${before}</span></figcaption>${fn(true)}</figure>
    <figure class="flex min-w-0 flex-col gap-3"><figcaption><span class="text-[13px] font-semibold text-primary">New</span> <span class="text-[13px] text-zinc-500">${after}</span></figcaption>${fn(false)}</figure>
  </div>
</section>`;

// Phone: the two places a size steps down (page title 28, display 40).
function PhoneFrame(content, host) {
  return `<div class="wp relative flex h-[540px] w-[375px] max-w-full flex-col overflow-hidden rounded-[40px] border-[10px] border-zinc-900 text-foreground shadow-2xl">
    <div class="glass-bar flex h-10 shrink-0 items-center justify-between px-6 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="flex flex-1 flex-col gap-4 overflow-hidden px-5 pt-5">${content}</div></div>`;
}
const PhoneHome = PhoneFrame(`${T(13, 'Saturday morning', 'text-muted-foreground')}${T(28, 'Good morning, Oyin.', 'font-display', false, 'h1')}
  <div class="glass-card flex h-12 items-center rounded-full px-5">${T(15, 'Message Chappi', 'text-muted-foreground')}</div>
  <div class="mt-2 border-b border-border pb-2">${T(20, 'Artists', 'font-semibold')}</div>
  <div class="flex flex-col">${T(15, 'Babyboy Dorian', 'font-semibold')}${T(13, 'Honest, out 6 Nov', 'text-muted-foreground')}</div>
  <div class="flex flex-col">${T(15, 'T3n', 'font-semibold')}${T(13, 'Nothing planned', 'text-muted-foreground')}</div>
  <div class="flex items-center justify-between">${T(15, 'My tasks', 'font-semibold')}${T(11, 'Nothing open', 'text-muted-foreground')}</div>`);
const PhoneHero = PhoneFrame(`<div class="flex flex-col items-center pt-6 text-center">${T(13, 'The operating system for independent music careers', 'font-semibold text-primary')}
  <h1 class="mt-4 font-display" style="letter-spacing:-0.03em">${T(40, 'A music career shouldn’t run <span class="block text-primary">on a group chat.</span>')}</h1>
  <p class="mt-4">${T(15, 'Tell it your goals. It makes the plan, and your team knows what to do and when.', 'text-muted-foreground')}</p>
  <span class="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-primary-foreground">${T(15, 'Build my plan', 'font-semibold')}</span>
  <div class="mt-3">${T(13, 'Public beta. Cancel any time.', 'text-muted-foreground')}</div></div>`);

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['Five sizes, not nine', 'Every app screen picks from 11, 13, 15, 20 and 36. Most screens use 7 to 9 today.'],
  ['11px is the smallest text', 'The 9px "Today" and the 10px week labels and "Beta" go up to 11.'],
  ['One font: DM Sans', 'DM Mono goes from the rollout header, settings, the admin and every website eyebrow. Numbers still line up.'],
  ['A test keeps it that way', 'A new size or a mono font in a screen fails the build. Old screens move over one at a time.'],
];
const asks = [
  ['Yes or no on this scale.', 'If yes, the first change only adds the scale, swaps DM Mono for DM Sans everywhere at once, and adds the test. Screens then move to the scale one by one, so the sessions fixing single screens are not disturbed.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>One type scale mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 127 217 154;
  --glass: rgba(13, 18, 14, 0.5);
}
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
.mono { font-family: 'DM Mono', ui-monospace, monospace !important; }
.sz { position: relative; }
.show-sizes .sz { outline: 1px dashed rgb(20 100 58 / 0.55); outline-offset: 1px; }
.show-sizes .sz-off { outline-color: rgb(200 40 40 / 0.85); }
.show-sizes .sz::after { content: attr(data-px); position: absolute; top: -9px; right: -4px; z-index: 5; font: 600 9px/12px 'DM Sans', sans-serif; letter-spacing: 0; text-transform: none; padding: 0 3px; border-radius: 4px; background: rgb(20 100 58); color: #fff; white-space: nowrap; pointer-events: none; }
.show-sizes .sz-off::after { background: rgb(200 40 40); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-[13px] font-semibold text-zinc-500">Mock v1 · 5 Dec 2026 · issue #1555</div>
      <div class="flex flex-wrap items-center gap-2">
        <button id="sizes-btn" class="inline-flex h-9 items-center gap-2 rounded-lg bg-zinc-900 px-3 text-[13px] font-medium text-white transition active:scale-[0.97] dark:bg-zinc-100 dark:text-zinc-900">${ic('ruler', 'size-4')}<span>Show sizes</span></button>
        <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-[13px] dark:bg-zinc-800">
          <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
          <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        </div>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-[44px] text-zinc-900 dark:text-zinc-50">One type scale for every screen</h1>
    <p class="mt-3 max-w-[65ch] text-[15px] leading-6 text-zinc-600 dark:text-zinc-400">Five text sizes in the app, one big size for the website, and DM Sans only. Each pair below is the same screen with the same words; only the text sizes and the font change. Press Show sizes to see every size, red when it is off the scale.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-5 text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1040px]">
    <h2 class="text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">The scale</h2>
    <div class="mt-4 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div class="wp overflow-hidden rounded-2xl p-4">${ScaleCard}</div>
      <div class="flex flex-col gap-3">
        <div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">Why these five</div><div class="mt-1 text-[13px] leading-5 text-zinc-600 dark:text-zinc-400">They are the sizes the app already uses most: 13px appears 563 times in the code, 11px 374 times, 15px 264 times. Everything else is a one-off, like 12.5, 13.5, 14.5 and 17px.</div></div>
        <div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">Weight does the rest</div><div class="mt-1 text-[13px] leading-5 text-zinc-600 dark:text-zinc-400">A name in a list is 15px semibold, not a new 17px. A caption is 13px in grey, not 12px.</div></div>
        <div class="${box}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">Numbers</div><div class="mt-1 text-[13px] leading-5 text-zinc-600 dark:text-zinc-400">DM Sans has lining numbers built in (tabular figures), so counts and dates still sit in straight columns without a second font.</div></div>
      </div>
    </div>
    <div class="mt-6">${MonoCompare}</div>
  </section>

  ${pairs.map(Pair).join('')}

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <p class="mt-1 text-[13px] text-zinc-500">The two big sizes step down so a title fits: page title 28px, website hero 40px. Everything else stays the same size.</p>
    <div class="mt-6 flex flex-wrap justify-center gap-8">${PhoneHome}${PhoneHero}</div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] leading-6 text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[13px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[20px] font-semibold text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[15px] leading-6 text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> every "Today" size, read from the live screens on 5 Dec 2026 at 1024px wide (Home, the Honest rollout, Artists and brand, urganize.app). DM Mono is in 442 places in the app code (207 files) and 46 on the website (28 files).</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Drawn, not live:</b> the "New" screens are drawn in this board to show the sizes. They keep each screen's layout and words; other fixes from the audit (Chappi copy, the rollout buttons, the settings card) are separate and not shown here.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that the sweep can run screen by screen without anyone seeing a mixed look. Some screens will be on the new scale before others for a few days.</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'light');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
  var sb=document.getElementById('sizes-btn');
  sb.addEventListener('click',function(){var on=document.body.classList.toggle('show-sizes');sb.querySelector('span').textContent=on?'Hide sizes':'Show sizes';});
})();
</script>
</body>
</html>`;

const src = path.join(WORK, 'src.html');
fs.writeFileSync(src, html);
const cfg = `module.exports = {
  content: [${JSON.stringify(src)}],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(WORK, 'tailwind.config.js'), cfg);
fs.writeFileSync(path.join(WORK, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`node ${JSON.stringify(path.join(DEPS, 'node_modules/tailwindcss/lib/cli.js'))} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: WORK, stdio: 'pipe' });
const css = fs.readFileSync(path.join(WORK, 'out.css'), 'utf8');
const IMG = process.env.MOCK_IMG || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(IMG, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
