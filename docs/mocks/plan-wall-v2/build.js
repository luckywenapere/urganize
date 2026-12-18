// Builds docs/mocks/plan-wall-v2/mock.html (plan wall v2, issue 1612) from shadcn/ui (new-york) class strings,
// the app's tokens, lucide icons, and Tailwind compiled inline. Started from docs/mocks/feedback-form/build.js.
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

// ---------- the real plans (copied from packages/pricing/src/index.ts on 18 Dec 2026) ----------
// Naira monthly from PRICING_TIERS[...].monthlyPrice, dollars from USD_MONTHLY_PRICE.
// Yearly is ten months (ANNUAL_MONTHS_BILLED). Limits and credits from PRICING_TIERS[...].
// Distribution on Solo Plus and Pro Plus needs a yearly plan (DISTRIBUTION_REQUIRES_PREPAY = true).
// Pro (code id `manager`) carries `recommended: true`. Label is Custom and stays a WhatsApp line.
const PLANS = [
  { id: 'solo', name: 'Solo', who: 'You and your next release', ngn: 5000, usd: 8,
    ticks: () => ['Every step to drop day, with dates', 'Bring 2 people in to help', '150 AI credits a month'] },
  { id: 'solo_plus', name: 'Solo Plus', who: 'You, dropping often', ngn: 12000, usd: 18,
    ticks: (yr) => ['3 rollouts running at once', yr ? 'Singles and EPs to stores, included' : 'Singles and EPs to stores on yearly plans', '400 AI credits a month'] },
  { id: 'manager', name: 'Pro', who: 'Manager, up to 3 artists', ngn: 15000, usd: 28, recommended: true,
    ticks: () => ['Every artist and rollout in one view', '6 people, 3 rollouts at once', '450 AI credits a month'] },
  { id: 'pro', name: 'Pro Plus', who: 'Roster of up to 5 artists', ngn: 40000, usd: 80,
    ticks: (yr) => ['10 people, 8 rollouts at once', yr ? 'Singles and EPs to stores, included' : 'Singles and EPs to stores on yearly plans', '900 AI credits a month'] },
];
const money = (n, cur) => (cur === 'USD' ? '$' : '₦') + n.toLocaleString('en-US');
const priceOf = (p, cur, yr) => (cur === 'USD' ? p.usd : p.ngn) * (yr ? 10 : 1);
// Dates: the mock is drawn on 18 Dec 2026. The app works these out from the day the team pays.
const TODAY = '18 Dec 2026';
const NEXT_MONTH = '18 Jan 2027';
const NEXT_YEAR = '18 Dec 2027';

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-9 px-4 py-2', sm: 'h-8 rounded-md px-3 text-xs', lg: 'h-12 rounded-lg px-8 text-[16px] font-semibold' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon, icon === 'loader-circle' ? 'size-4 animate-spin' : 'size-4') : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'danger' ? 'border-danger/40 bg-danger/[.08] [&_svg]:text-danger' : 'border-border bg-card/60 [&_svg]:text-muted-foreground';
  return `<div role="alert" class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};

// The real wordmark (apps/web/public/images/urganize-logo.png): cream, inverted on light like .app-wordmark.
const Logo = (h = 'h-[18px]') => `<img src="__LOGO__" alt="Urganize" class="app-wordmark ${h} w-auto">`;

// Monthly / Yearly, shadcn Tabs on a soft glass track.
const Period = (yr) => `<div role="tablist" aria-label="How often you pay" class="grid h-11 w-full grid-cols-2 items-center rounded-lg bg-card/50 p-1 text-muted-foreground ring-1 ring-inset ring-border">
  <span role="tab" aria-selected="${!yr}" class="inline-flex h-9 items-center justify-center rounded-md text-[14px] font-medium ${!yr ? 'bg-background text-foreground shadow' : ''}">Monthly</span>
  <span role="tab" aria-selected="${yr}" class="inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-[14px] font-medium ${yr ? 'bg-background text-foreground shadow' : ''}">Yearly <span class="rounded bg-primary/15 px-1.5 py-px text-[11px] font-semibold text-primary">2 months free</span></span>
</div>`;

// One plan row. The chosen row is solid (brand fill) and opens its three ticks; the others are outlined.
// The whole row is the radio and the tap target (at least 64px tall).
function PlanRow(p, { on, cur, yr, wide = false, bandOn = null, bandText = 'Recommended for managers', nowId = null }) {
  const amt = money(priceOf(p, cur, yr), cur);
  const per = yr ? '/year' : '/month';
  const sub = yr ? `${money(Math.round(priceOf(p, cur, true) / 12), cur)} a month` : '';
  const band = (bandOn ? p.id === bandOn : p.recommended)
    ? `<span class="absolute -top-2.5 right-3 inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${on ? 'bg-foreground text-background' : 'bg-primary text-primary-foreground'}">${bandText}</span>`
    : p.id === nowId ? `<span class="absolute -top-2.5 right-3 inline-flex h-5 items-center rounded-full border border-input bg-background px-2 text-[11px] font-semibold text-muted-foreground">Your plan now</span>`
    : '';
  const dot = on
    ? `<span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary">${ic('check', 'size-3.5')}</span>`
    : `<span class="h-5 w-5 shrink-0 rounded-full border-2 border-input"></span>`;
  const ticks = on
    ? `<ul class="mt-3 ${wide ? 'grid grid-cols-3 gap-x-4 gap-y-1.5' : 'flex flex-col gap-1.5'} border-t border-primary-foreground/20 pt-3">${p.ticks(yr).map((t) => `<li class="flex items-start gap-2 text-[14px] leading-snug">${ic('check', 'size-4 mt-0.5')}<span>${t}</span></li>`).join('')}</ul>`
    : '';
  const soft = on ? 'text-primary-foreground/80' : 'text-muted-foreground';
  return `<div role="radio" aria-checked="${on}" class="relative rounded-xl border px-4 ${on ? 'border-primary bg-primary py-3 text-primary-foreground shadow-md' : 'glass-card border-input/60 py-2.5 text-foreground'}">
    ${band}
    <div class="flex items-center gap-3">
      ${dot}
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-2"><span class="text-[16px] font-semibold leading-tight">${p.name}</span><span class="whitespace-nowrap text-[16px] font-semibold tabular-nums">${amt}<span class="text-[13px] font-normal ${soft}">${per}</span></span></div>
        <div class="mt-0.5 flex items-baseline justify-between gap-2 text-[13px] leading-snug ${soft}"><span class="truncate">${p.who}</span>${sub ? `<span class="whitespace-nowrap font-mono text-[11.5px]">${sub}</span>` : ''}</div>
      </div>
    </div>
    ${ticks}
  </div>`;
}

// What the first charge is, in plain words, under the button.
function ChargeLine(p, cur, yr) {
  const amt = money(priceOf(p, cur, yr), cur);
  if (cur === 'USD') {
    // Dollar payments cover one period and do not renew on their own yet (TierPlanPicker planChargeNote, #1120).
    return `<b class="font-semibold text-foreground">${amt} today, 18 Dec.</b> Covers you to ${yr ? NEXT_YEAR : '18 Jan'}. It will not renew by itself. We remind you first.`;
  }
  return `<b class="font-semibold text-foreground">${amt} today, 18 Dec.</b> Next payment ${yr ? NEXT_YEAR : '18 Jan'}, then every ${yr ? 'year' : 'month'}. Cancel any time.`;
}
const payNote = (cur, refund = true) => (cur === 'USD' ? 'Pay by card.' : 'Card or bank transfer through Paystack.') + (refund ? ' Not for you? Full refund within 30 days.' : '');

const Head = (big = false, h = 'Your rollout for “Lagos Love” is ready.', sub = '64 steps to drop day, 14 Feb. Pick a plan to open it.') => `<div class="flex flex-col gap-2 ${big ? '' : 'text-center'}">
  <h1 class="font-display ${big ? 'text-[40px]' : 'text-[24px]'} leading-[1.1] [text-wrap:balance]">${h}</h1>
  <p class="${big ? 'text-[17px]' : 'text-[14px]'} leading-snug text-muted-foreground [text-wrap:balance]">${sub}</p>
</div>`;

const LabelLine = `<p class="text-center text-[13.5px] text-muted-foreground">Running a label? <span class="font-semibold text-foreground underline underline-offset-4">Talk to us on WhatsApp</span></p>`;

function Phone(content, { bottom = '' } = {}) {
  return `<div class="relative flex h-[812px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4">${content}</div>
    ${bottom ? `<div class="glass-bar shrink-0 border-t border-border px-4 pb-6 pt-3">${bottom}</div>` : ''}
  </div>`;
}

function Browser(inner, url = 'studio.urganize.app/locked') {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
    ${inner}
  </div>`;
}

// ---------- the phone wall ----------
function PhoneWall({ chosen = 'manager', cur = 'NGN', yr = false, error = false, busy = false, h, sub, plans = PLANS, period = true, row = {}, button = null, charge = null, refund = true } = {}) {
  const p = PLANS.find((x) => x.id === chosen);
  const amt = money(priceOf(p, cur, yr), cur);
  const content = `<div class="flex h-full flex-col gap-3 overflow-hidden pt-3">
    <div class="flex justify-center">${Logo()}</div>
    ${Head(false, h, sub)}
    ${period ? Period(yr) : ''}
    <div role="radiogroup" aria-label="Choose a plan" class="flex flex-col gap-2 pt-1">${plans.map((x) => PlanRow(x, { on: x.id === chosen, cur, yr, ...row })).join('')}</div>
    <p class="text-center text-[12px] text-muted-foreground">${payNote(cur, refund)}</p>
    ${LabelLine}
  </div>`;
  const bottom = `<div class="flex flex-col gap-2.5">
    ${error ? Alert('The payment page did not open', 'You were not charged. Tap Pay to try again.', { icon: 'circle-alert', v: 'danger' }) : ''}
    ${busy ? Button('Opening the payment page', { s: 'lg', cls: 'w-full opacity-80', icon: 'loader-circle' }) : Button(button || `Pay ${amt} for ${p.name}`, { s: 'lg', cls: 'w-full' })}
    <p class="text-center text-[12.5px] leading-snug text-muted-foreground">${charge || ChargeLine(p, cur, yr)}</p>
  </div>`;
  return Phone(content, { bottom });
}

function PhoneDone({ cur = 'NGN', yr = false } = {}) {
  const p = PLANS.find((x) => x.id === 'manager');
  const amt = money(priceOf(p, cur, yr), cur);
  return Phone(`<div class="flex h-full flex-col pt-4">
    <div class="flex justify-center">${Logo()}</div>
    <div class="flex flex-1 items-center"><div class="glass-card flex w-full flex-col items-center gap-4 rounded-xl px-5 py-8 text-center">
      <span class="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">${ic('check', 'size-7')}</span>
      <h2 class="font-display text-[28px] leading-tight">You are on Pro</h2>
      <p class="text-[15px] leading-relaxed text-muted-foreground">We received ${amt}. Next payment: ${NEXT_MONTH}. Your receipt is in your email.</p>
    </div></div>
  </div>`, { bottom: Button('Open “Lagos Love”', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' }) });
}

// ---------- the desktop wall ----------
function DesktopWall({ chosen = 'manager', cur = 'NGN', yr = false } = {}) {
  const p = PLANS.find((x) => x.id === chosen);
  const amt = money(priceOf(p, cur, yr), cur);
  return Browser(`<div class="glass-bar flex items-center justify-between border-b border-border px-8 py-4">${Logo()}<span class="text-[13px] text-muted-foreground">Signed in as Kemi</span></div>
  <div class="mx-auto flex max-w-[640px] flex-col gap-5 px-6 pb-12 pt-10">
    <div class="text-center">${Head().replace('text-[24px]', 'text-[36px]').replace('text-[14px]', 'text-[16px]')}</div>
    <div class="mx-auto w-full max-w-[360px]">${Period(yr)}</div>
    <div role="radiogroup" aria-label="Choose a plan" class="flex flex-col gap-2.5 pt-1">${PLANS.map((x) => PlanRow(x, { on: x.id === chosen, cur, yr, wide: true })).join('')}</div>
    <div class="flex flex-col items-center gap-2.5 pt-2">
      ${Button(`Pay ${amt} for ${p.name}`, { s: 'lg', cls: 'w-full max-w-[420px]' })}
      <p class="max-w-[460px] text-center text-[13px] leading-snug text-muted-foreground">${ChargeLine(p, cur, yr)}</p>
      <p class="text-center text-[12px] text-muted-foreground">${payNote(cur)}</p>
    </div>
    ${LabelLine}
  </div>`);
}

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;

const decisions = [
  ['Where it lives', 'The same wall as today (studio.urganize.app/locked). Same rules for who sees it, same plans, same checkout. Only the layout and words change.'],
  ['Prices and limits', 'Read from the pricing package, so the wall can never quote a price we do not charge. Solo, Solo Plus, Pro and Pro Plus. Label stays a WhatsApp line.'],
  ['The Recommended band', 'Sits on the plan we pick for this team, as the wall does now: the plan they chose at sign-up, or Solo for an artist and Pro for a manager, moved up if their team is already bigger. This mock shows a manager, so Pro.'],
  ['The first charge', 'Under the button, in plain words: the amount, today’s date, and when the next payment is. Dollars say it does not renew by itself, because today it does not.'],
];
const uiChanges = [
  ['One button, not four', 'Today every card has its own button and a long list. Now you tap a row, then one Pay button.'],
  ['Three ticks, not seven', 'Only the plan you picked opens, with three short lines. The others stay one line each.'],
  ['You see the charge before you pay', 'The exact amount and date sit right under the button, not in small print at the bottom.'],
];
const asks = [
  ['Yes or no on this layout for the plan wall?', 'If yes, I build it behind a switch and show you on a phone before anyone sees it.'],
  ['Drop the three “what you have made” tiles (rollouts, tasks, people) from the top?', 'Yes (recommended): one headline and one line is the point of this layout. No: they go under the line.'],
  ['Show all four plans at once (this mock), or only the plan we pick with “See all plans”?', 'All four (recommended): with one row each they now fit on a phone.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plan wall v2 mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v3 (all four situations) · 18 Dec 2026 · issue #1612</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">A cleaner plan wall</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">The screen a team sees when it has to pick a plan. Layout borrowed from the Strava and Duolingo paywalls: one headline, plan rows with the chosen one solid, one button, and the first charge in plain words. Plans and prices are the real ones. The release name, the team, the 64 steps and the dates are made up; the app fills in the team’s real ones.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What is better than today’s wall</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone, in naira</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Monthly, Pro picked', 'Pro is picked for a manager. Its row is solid and shows three ticks. The button says the amount.', PhoneWall({}), 'phone')}
      ${Screen('2. Yearly, Pro picked', 'Each row shows the year price and what it is a month. Two months free is on the tab.', PhoneWall({ yr: true }), 'phone')}
      ${Screen('3. Yearly, Solo Plus picked', 'Picking another row moves the solid fill there. The band stays on Pro. Stores are included on yearly.', PhoneWall({ chosen: 'solo_plus', yr: true }), 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone, in dollars (outside Nigeria)</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('4. Monthly, Solo picked', 'Same rows in dollars. The line under the button says a dollar payment does not renew by itself.', PhoneWall({ chosen: 'solo', cur: 'USD' }), 'phone')}
      ${Screen('5. Yearly, Pro Plus picked', 'Pro Plus on a year: $800, about $67 a month, with stores included.', PhoneWall({ chosen: 'pro', cur: 'USD', yr: true }), 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Waiting, error and done</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('6. Opening the payment page', 'The button shows it is working, so nobody taps twice.', PhoneWall({ busy: true }), 'phone')}
      ${Screen('7. The payment page did not open', 'The note sits right above the button. They were not charged, and their pick is kept.', PhoneWall({ error: true }), 'phone')}
      ${Screen('8. Paid', 'What they paid, the next date, and one button into their rollout.', PhoneDone(), 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    <div class="flex flex-col gap-12">
      ${Screen('9. Naira, monthly, Pro picked', 'The same column, wider. The picked row lays its three ticks side by side.', DesktopWall({}))}
      ${Screen('10. Dollars, yearly, Pro picked', '$280 for the year, about $23 a month.', DesktopWall({ cur: 'USD', yr: true }))}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The other three situations</h2>
    <p class="mb-6 max-w-[70ch] text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">Same screen, different top. Each headline uses the team’s own facts.</p>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('11. Trial ended, never paid', '“Waiting” says the work is safe. “41 steps left” is their real count of open tasks.', PhoneWall({ h: 'Your rollout for “Lagos Love” is waiting.', sub: '41 steps left to drop day, 14 Feb. Pick a plan to carry on.' }), 'phone')}
      ${Screen('12. Plan lapsed, view only', 'The date first, then what they kept, then what a plan gives back.', PhoneWall({ h: 'Your plan ended on 3 Dec.', sub: 'Everything is saved and you can still look. Pick a plan to make changes again.', refund: false }), 'phone')}
      ${Screen('13. Moving up from Pro', 'The headline is the limit they hit. No Monthly or Yearly switch: a move up keeps the period they already paid for. They pay only the difference for the days left.', PhoneWall({ chosen: 'pro', h: 'You have used 3 of 3 artists.', sub: 'Pro Plus holds 5 artists and 10 people.', plans: PLANS.filter((x) => x.id === 'manager' || x.id === 'pro'), period: false, refund: false, row: { bandOn: 'pro', bandText: 'Next step up', nowId: 'manager' }, button: 'Pay ₦10,000 and move to Pro Plus', charge: '<b class="font-semibold text-foreground">₦10,000 today, 18 Dec,</b> for the 12 days left this month. Then ₦40,000 on 30 Dec and every month. Cancel any time.' }), 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> every price, limit and credit number, the Recommended plan, and “stores on yearly plans” are read from the pricing package today. Naira renews by itself through Paystack; dollars cover one period and we remind them (today’s charge note says so). 30 day refund is the current rule.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured, moving up:</b> the code charges the price difference for the days left, once, today. The paid-through date stays, and you cannot switch between monthly and yearly while moving up. Example on screen 13: (₦40,000 less ₦15,000) for 12 of 30 days is ₦10,000.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that fewer words and one button gets more teams to pay. Nothing here is tested with real teams yet. “Lagos Love”, Kemi and the dates are made up.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Not shown:</b> the 3 free days on a card for dollar payers. It is built but Bachs has not turned it on for us. When it does, the line under the button becomes “Free until 21 Dec. Then $28.”</li>
    </ul>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  var q=new URLSearchParams(location.search).get('theme');
  set(q||saved||'dark');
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
