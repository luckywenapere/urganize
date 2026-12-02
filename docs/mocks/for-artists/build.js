// Builds docs/mocks/for-artists/mock.html: the new urganize.app/for-artists page (issue #1488).
// Marketing-site tokens (apps/homepage/app/globals.css) as shadcn names, shadcn/ui
// (new-york) class strings, lucide icons, Tailwind compiled inline so it works offline.
// Setup once (any folder outside the pnpm workspace): npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0
// then: DEPS=<that folder>/node_modules node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const DEPS = process.env.DEPS || path.join(__dirname, 'node_modules');
const OUT = path.join(__dirname, 'mock.html');
const missing = new Set();
function svgFile(p, cls) {
  if (!fs.existsSync(p)) { missing.add(path.basename(p)); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('<svg', `<svg aria-hidden="true" class="shrink-0 ${cls}"`)
    .replace(/\n\s*/g, ' ').trim();
}
const ic = (name, cls = 'size-4') => svgFile(path.join(DEPS, 'lucide-static/icons', name + '.svg'), cls);

const logoSrc = fs.readFileSync(path.join(__dirname, '../../../apps/homepage/public/images/urganize-logo.svg'), 'utf8');
const logo = (cls) => logoSrc
  .slice(logoSrc.indexOf('<svg'))
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/#FEFEFE/gi, 'currentColor')
  .replace(/\swidth="7726" height="1766"/, '')
  .replace('<svg', `<svg aria-hidden="true" class="${cls}"`)
  .replace(/\n\s*/g, ' ').trim();

// ---------- copy (every line checked against the product, see the notes panel) ----------
const CTA = 'Create your account';
const CTA_NOTE = 'Public beta. Pick a plan to start your first rollout. Cancel or change your plan any time.';
const ANTOINE = 'I manage myself, so every dropped ball is mine. The first time I created a release, the whole rollout was already laid out, week by week, task by task. I stopped planning from memory.';

const more = [
  ['users', 'Help', 'Bring in the people who help you.', 'Add a manager, a friend or a designer. Every task has an owner and a due date, so each person knows their part.'],
  ['send', 'Pitching', 'Pitch your song from the release.', 'Send it to playlist curators with your press kit link attached, and write your Spotify editorial pitch in the same place.'],
  ['disc-3', 'Stores', 'Get it to the stores.', 'Urganize checks your cover art and song details first, then hands you to our distribution partner to send it out.'],
  ['sparkles', 'Assistant', 'Type it and it is done.', 'Tell the AI inside Urganize to add a task or mark one done.'],
  ['chart-no-axes-column', 'Feedback', 'See what worked.', 'After every task, Urganize asks how it went, so you know what to keep for the next release.'],
  ['search', 'Directory', 'Find people to work with.', 'Search the Urganize directory for producers, designers and other music people.'],
];

const plans = [
  {
    name: 'Solo', price: '₦5,000', who: 'For an artist with new music coming.',
    heading: 'What you get:',
    lines: ['1 rollout at a time', 'Your rollout plan, written for you', 'Add 2 people to help you', '150 AI credits a month', 'A press kit', 'Send singles to stores for ₦2,000 each'],
  },
  {
    name: 'Solo Plus', price: '₦12,000', who: 'For an artist who puts out music often. The first plan with distribution.',
    heading: 'Everything in Solo, plus:',
    lines: ['3 rollouts at a time', '400 AI credits a month', 'Singles and EPs to stores on yearly plans'],
  },
];

// ---------- shadcn/ui (new-york) pieces ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[15px] font-medium tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const Button = (label, { v = 'default', cls = '', iconRight } = {}) => {
  const tone = v === 'default'
    ? 'bg-primary text-primary-foreground shadow hover:bg-primary/90'
    : 'border border-input bg-background text-foreground shadow-sm hover:bg-accent hover:text-accent-foreground';
  return `<a href="#" class="${btnBase} ${tone} h-12 px-7 ${cls}">${label}${iconRight ? ic(iconRight) : ''}</a>`;
};
const Badge = (t, tone = 'muted') => {
  const c = {
    muted: 'border-transparent bg-muted text-muted-foreground',
    late: 'border-transparent bg-accent-red/12 text-accent-red',
    green: 'border-transparent bg-accent-green/15 text-accent-green',
    outline: 'border-border text-muted-foreground',
  }[tone];
  return `<span class="inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none ${c}">${t}</span>`;
};
const Eyebrow = (t, cls = 'text-subtle') => `<p class="font-mono text-[11px] uppercase tracking-[0.16em] ${cls}">${t}</p>`;
const Avatar = (initials, tone) => `<span class="grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${tone}">${initials}</span>`;

// ---------- the page ----------
function header(phone) {
  return `
  <div class="flex h-16 items-center justify-between ${phone ? 'px-5' : 'px-10'}">
    <a href="#" aria-label="Urganize home" class="text-foreground">${logo('h-[15px] w-auto')}</a>
    ${phone
      ? `<span class="grid size-10 place-items-center rounded-full border border-border text-foreground">${ic('menu')}</span>`
      : `<nav class="flex items-center gap-7 text-[14px] text-muted-foreground">
          <span class="inline-flex items-center gap-1 font-medium text-foreground">Product${ic('chevron-down', 'size-3.5')}</span>
          <span>Guides</span><span>Log in</span>
          ${Button(CTA, { cls: '!h-9 !px-4 !text-[13.5px]' })}
        </nav>`}
  </div>`;
}

function hero(phone) {
  return `
  <section class="${phone ? 'px-5 pb-10 pt-10' : 'px-10 pb-14 pt-20'} text-center">
    ${Eyebrow('For independent artists')}
    <h1 class="mx-auto ${phone ? 'mt-6 text-[2.2rem]' : 'mt-8 max-w-[15ch] text-[3.6rem]'} text-balance font-medium leading-[1.06] tracking-[-0.04em] text-foreground">
      You make the music. <span class="text-accent-green">Urganize keeps the plan.</span>
    </h1>
    <p class="mx-auto ${phone ? 'mt-6 text-[16.5px] leading-7' : 'mt-8 max-w-[36rem] text-lg leading-8'} text-balance text-muted-foreground">
      Add your next release and get a plan with every step and date, in order. You always know what to do this week, and who is doing it.
    </p>
    <div class="mt-8 flex ${phone ? 'flex-col items-stretch' : 'items-center justify-center'} gap-3">
      ${Button(CTA, { iconRight: 'arrow-right' })}
      ${Button('See pricing', { v: 'outline' })}
    </div>
    <p class="mx-auto mt-4 max-w-[34rem] text-[13.5px] leading-6 text-subtle">${CTA_NOTE}</p>
  </section>`;
}

// A drawn picture of an artist's rollout, made-up artist and song.
function productShot(phone) {
  const tasks = [
    ['Send the final mix to mastering', 'You', 'KR', 'bg-primary text-primary-foreground', Badge('1 day late', 'late')],
    ['Book the cover art shoot', 'Dayo', 'DA', 'bg-accent-green/20 text-accent-green', Badge('Due Thu', 'outline')],
    ['Write the Spotify editorial pitch', 'You', 'KR', 'bg-primary text-primary-foreground', Badge('Due Fri', 'outline')],
    ['Fill in the song details', 'Dayo', 'DA', 'bg-accent-green/20 text-accent-green', Badge('Due Sat', 'outline')],
  ];
  const row = ([t, who, ini, tone, due]) => `
    <li class="flex items-center gap-3 px-4 py-3">
      <span class="size-4 shrink-0 rounded-full border-[1.5px] border-input"></span>
      <span class="min-w-0 flex-1 truncate text-[13.5px] text-foreground">${t}</span>
      ${phone ? '' : `<span class="flex items-center gap-1.5 text-[12px] text-muted-foreground">${Avatar(ini, tone)}${who}</span>`}
      ${due}
    </li>`;
  return `
  <section class="${phone ? 'px-5 pb-10' : 'px-10 pb-14'}">
    <div class="relative mx-auto max-w-[880px]">
      <div class="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-full bg-accent-green/10 blur-3xl"></div>
      <div class="relative overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <div class="flex items-center justify-between gap-4 border-b border-border ${phone ? 'px-4 py-4' : 'px-6 py-5'}">
          <div class="min-w-0">
            <p class="text-[12px] text-muted-foreground">Kemi Rose · Single</p>
            <p class="mt-0.5 truncate text-[17px] font-semibold tracking-[-0.02em] text-foreground">Lagos at Night</p>
          </div>
          <div class="text-right">
            <p class="text-[12px] text-muted-foreground">Release day</p>
            <p class="mt-0.5 text-[14px] font-medium text-foreground">Fri 16 Jan</p>
          </div>
        </div>
        <div class="${phone ? 'px-4' : 'px-6'} py-4">
          <div class="flex items-center justify-between text-[12px] text-muted-foreground"><span>24 of 64 tasks done</span><span>6 weeks to go</span></div>
          <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"><div class="h-full w-[38%] rounded-full bg-accent-green"></div></div>
        </div>
        <div class="${phone ? 'px-2 pb-2' : 'grid grid-cols-[1.6fr_1fr] gap-4 px-4 pb-4'}">
          <div class="rounded-xl border border-border">
            <p class="px-4 pb-1 pt-3 text-[12px] font-medium text-muted-foreground">This week</p>
            <ul class="divide-y divide-border">${tasks.map(row).join('')}</ul>
          </div>
          ${phone ? '' : `
          <div class="flex flex-col gap-4">
            <div class="rounded-xl border border-border p-4">
              <p class="text-[12px] font-medium text-muted-foreground">Just finished</p>
              <p class="mt-2 flex items-center gap-2 text-[13.5px] text-foreground">${ic('circle-check', 'size-4 text-accent-green')}Shoot the lyric video</p>
              <p class="mt-3 text-[12.5px] text-muted-foreground">How did it go?</p>
              <div class="mt-2 flex gap-1.5">${['Went well', 'OK', 'Not great'].map((t, i) => `<span class="rounded-full border ${i === 0 ? 'border-foreground text-foreground' : 'border-border text-muted-foreground'} px-2.5 py-1 text-[11.5px]">${t}</span>`).join('')}</div>
            </div>
            <div class="rounded-xl border border-border p-4">
              <p class="text-[12px] font-medium text-muted-foreground">Coming up</p>
              <p class="mt-2 text-[13.5px] text-foreground">Pitch to playlist curators</p>
              <p class="mt-1 text-[12px] text-muted-foreground">Starts in 2 weeks</p>
            </div>
          </div>`}
        </div>
      </div>
    </div>
  </section>`;
}

function planBlock(phone) {
  const points = ['A plan shaped to your goals, or your own', 'Every task dated back from your release day', 'Edit or delete anything. It is your plan'];
  return `
  <section class="${phone ? 'px-5 py-10' : 'px-10 py-14'}">
    <div class="mx-auto max-w-[64rem] ${phone ? '' : 'grid grid-cols-[1fr_1fr] items-start gap-16'}">
      <div>
        ${Eyebrow('The plan', 'text-accent-green')}
        <h2 class="mt-5 ${phone ? 'text-[1.75rem]' : 'text-[2.4rem]'} text-balance font-medium leading-[1.1] tracking-[-0.035em] text-foreground">Your release, planned week by week.</h2>
      </div>
      <div class="${phone ? 'mt-5' : 'pt-9'}">
        <p class="text-[16px] leading-7 text-muted-foreground">Urganize asks about your goals and makes a plan that fits: up to 64 tasks for a single, 90 for an EP and 113 for an album.</p>
        <ul class="mt-6 space-y-3">${points.map((p) => `<li class="flex items-start gap-3 text-[15px] text-foreground">${ic('check', 'mt-0.5 size-4 text-accent-green')}${p}</li>`).join('')}</ul>
      </div>
    </div>
  </section>`;
}

function moreBlock(phone) {
  return `
  <section class="${phone ? 'px-5 py-10' : 'px-10 py-14'}">
    <div class="mx-auto max-w-[64rem] border-t border-border ${phone ? 'pt-10' : 'pt-14'}">
      ${Eyebrow('Everything else', 'text-accent-green')}
      <h2 class="mt-5 max-w-[40rem] ${phone ? 'text-[1.75rem]' : 'text-[2.4rem]'} text-balance font-medium leading-[1.1] tracking-[-0.035em] text-foreground">From the plan to the stores, in one place.</h2>
      <div class="mt-10 grid ${phone ? 'grid-cols-1 gap-3' : 'grid-cols-3 gap-4'}">
        ${more.map(([icon, kicker, title, body], i) => `
        <div class="rounded-xl border border-border bg-card p-6 ">
          <div class="flex items-center gap-3">
            <span class="grid size-9 place-items-center rounded-lg bg-muted text-foreground">${ic(icon)}</span>
            ${Eyebrow(kicker)}
          </div>
          <p class="mt-4 text-[17px] font-medium tracking-[-0.02em] text-foreground">${title}</p>
          <p class="mt-2 text-[15px] leading-7 text-muted-foreground">${body}</p>
        </div>`).join('')}
      </div>
    </div>
  </section>`;
}

function plansBlock(phone) {
  return `
  <section class="${phone ? 'px-5 py-10' : 'px-10 py-14'}">
    <div class="mx-auto max-w-[64rem] border-t border-border ${phone ? 'pt-10' : 'pt-14'}">
      ${Eyebrow('Plans for one artist', 'text-accent-green')}
      <h2 class="mt-5 ${phone ? 'text-[1.75rem]' : 'text-[2.4rem]'} font-medium leading-[1.1] tracking-[-0.035em] text-foreground">Priced for one artist.</h2>
      <div class="mt-10 grid ${phone ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}">
        ${plans.map((p, i) => `
        <div class="flex flex-col rounded-xl border ${i === 1 ? 'border-foreground/25' : 'border-border'} bg-card p-6 shadow-sm">
          <div class="flex items-center justify-between"><p class="text-[17px] font-semibold tracking-[-0.02em] text-foreground">${p.name}</p></div>
          <p class="mt-1 min-h-[3rem] text-[14px] leading-6 text-muted-foreground">${p.who}</p>
          <p class="mt-4 flex items-baseline gap-1"><span class="text-[2.2rem] font-semibold tracking-[-0.04em] text-foreground">${p.price}</span><span class="text-[14px] text-muted-foreground">a month</span></p>
          <div class="my-5 h-px bg-border"></div>
          <p class="text-[13px] font-medium text-foreground">${p.heading}</p>
          <ul class="mt-3 space-y-2.5">${p.lines.map((l) => `<li class="flex items-start gap-2.5 text-[14px] leading-6 text-muted-foreground">${ic('check', 'mt-1 size-3.5 text-accent-green')}${l}</li>`).join('')}</ul>
        </div>`).join('')}
      </div>
      <p class="mt-6 text-[14px] text-muted-foreground">Yearly plans cost ten months. <a href="#" class="font-medium text-foreground underline underline-offset-4">Compare every plan</a></p>
    </div>
  </section>`;
}

function quote(phone) {
  return `
  <section class="${phone ? 'px-5 py-10' : 'px-10 py-14'}">
    <figure class="mx-auto max-w-[48rem] border-t border-border ${phone ? 'pt-10' : 'pt-14'} text-center">
      <blockquote class="${phone ? 'text-[1.25rem]' : 'text-[1.6rem]'} text-balance font-medium leading-[1.5] tracking-[-0.02em] text-foreground">&ldquo;${ANTOINE}&rdquo;</blockquote>
      <figcaption class="mt-6">${Eyebrow('Antoine, independent artist')}</figcaption>
    </figure>
  </section>`;
}

function finalCta(phone) {
  return `
  <section class="${phone ? 'px-5 pb-10 pt-4' : 'px-10 pb-16 pt-6'}">
    <div class="mx-auto max-w-[64rem] rounded-2xl border border-border bg-card ${phone ? 'p-6' : 'p-12'} text-center">
      <h2 class="${phone ? 'text-[1.75rem]' : 'text-[2.4rem]'} text-balance font-medium leading-[1.1] tracking-[-0.035em] text-foreground">Put your next release on a plan.</h2>
      <p class="mx-auto mt-4 max-w-[30rem] text-[15px] leading-7 text-muted-foreground">Create your account and pick the plan that fits.</p>
      <div class="mt-8 flex ${phone ? 'flex-col items-stretch' : 'justify-center'}">${Button(CTA, { iconRight: 'arrow-right' })}</div>
      <p class="mx-auto mt-4 max-w-[34rem] text-[13.5px] leading-6 text-subtle">${CTA_NOTE}</p>
    </div>
    <p class="mt-8 text-center text-[14px] text-muted-foreground">Managing other artists? <a href="#" class="font-medium text-foreground underline underline-offset-4">See Urganize for managers</a></p>
  </section>`;
}

const footerStub = (phone) => `
  <div class="border-t border-border ${phone ? 'px-5' : 'px-10'} py-8 text-[12px] text-subtle">Site footer (the new one from #1482, links here as "Independent artists")</div>`;

const page = (phone) => `<div class="bg-background">${header(phone)}${hero(phone)}${productShot(phone)}${planBlock(phone)}${moreBlock(phone)}${plansBlock(phone)}${quote(phone)}${finalCta(phone)}${footerStub(phone)}</div>`;

const Frame = (label, inner, w) => `
  <figure class="mx-auto" style="max-width:${w}px">
    <figcaption class="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">${label}</figcaption>
    <div class="overflow-hidden rounded-2xl border border-zinc-300 shadow-xl dark:border-zinc-800">
      <div class="flex h-9 items-center gap-1.5 border-b border-border bg-muted px-4"><span class="size-2.5 rounded-full bg-input"></span><span class="size-2.5 rounded-full bg-input"></span><span class="size-2.5 rounded-full bg-input"></span><span class="mx-auto font-mono text-[11px] text-subtle">urganize.app/for-artists</span></div>
      ${inner}
    </div>
  </figure>`;

const notes = [
  ['Same shape as For managers', 'Hero with two buttons, a picture, the plan, everything else, a quote, the closing button and a link across to the managers page. New here: the two plans for one artist, because price is the first thing an artist asks.'],
  ['Every claim is in the product today', 'Plan sizes (64, 90, 113 tasks), "asks how it went", pitching with the press kit link, the Spotify editorial pitch, the check before distribution, the AI assistant and the directory. Plan lines come straight from the pricing package, so they cannot drift from /pricing.'],
  ['Left out on purpose', 'Shows, song upload, file storage beyond cover art, and the old standalone press kit. No "free", no "sign up".'],
  ['The picture is drawn, not a screenshot', 'Made-up artist and song. In the build it is a drawn still in light and dark, like the managers page has.'],
];

const asks = [
  ['Yes to this page?', 'If yes, I build it at /for-artists, add it to the sitemap and add "For artists" to the Product menu after "For managers".'],
  ['Antoine’s quote.', 'His approved quote is used word for word. His saved role reads "Artist bringing his roster onto Urganize"; the mock shortens it to "independent artist". OK to show it that way, or keep his saved role?'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>For artists mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root, [data-theme="light"] {
  --background: 247 244 238; --foreground: 23 19 17;
  --card: 255 255 255; --muted: 245 240 232; --accent: 248 244 237; --accent-foreground: 23 19 17;
  --muted-foreground: 92 84 74; --subtle: 109 100 89;
  --primary: 23 19 17; --primary-foreground: 255 255 255;
  --border: 236 228 216; --input: 221 212 199; --ring: 23 19 17;
  --accent-green: 47 107 74; --accent-red: 178 58 44;
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 244 242 238;
  --card: 23 23 25; --muted: 30 30 33; --accent: 30 30 33; --accent-foreground: 244 242 238;
  --muted-foreground: 169 167 162; --subtle: 158 156 151;
  --primary: 246 240 230; --primary-foreground: 23 19 17;
  --border: 36 36 39; --input: 51 51 55; --ring: 246 240 230;
  --accent-green: 127 217 154; --accent-red: 255 138 120;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-mono { font-family: 'DM Mono', ui-monospace, monospace; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1200px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 2 Dec 2026 · issue #1488</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">A page for independent artists</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">urganize.app/for-artists, the page the new footer's "Independent artists" link opens. Built in the site's own colours and fonts. Use the switch for light and dark.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${notes.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 flex max-w-[1200px] flex-wrap items-start justify-center gap-10">
    <div class="min-w-[320px] flex-1" style="max-width:1200px">${Frame('Desktop', page(false), 1200)}</div>
  </section>
  <section class="mx-auto mt-16 flex max-w-[1200px] flex-wrap items-start justify-center gap-12">
    <div class="w-[390px] max-w-full">${Frame('Phone (390 wide)', page(true), 390)}</div>
    <figure class="w-[300px]">
      <figcaption class="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">Header, Product menu open</figcaption>
      <div class="rounded-2xl border border-zinc-300 bg-background p-6 dark:border-zinc-800">
        <span class="inline-flex items-center gap-1 text-[14px] font-medium text-foreground">Product${ic('chevron-up', 'size-3.5')}</span>
        <div class="mt-3 w-[220px] overflow-hidden rounded-xl border border-border bg-card py-2 text-[14px] shadow-lg">
          ${['Features', 'Pricing', 'For managers', 'For artists', 'For record labels', 'Why Urganize'].map((l) => l === 'For artists'
            ? `<span class="flex items-center justify-between bg-accent px-4 py-2.5 font-medium text-foreground">${l}${Badge('New here', 'green')}</span>`
            : `<span class="block px-4 py-2.5 text-muted-foreground">${l}</span>`).join('')}
        </div>
        <p class="mt-4 text-[12.5px] leading-5 text-muted-foreground">"New here" marks the change in this mock only. The live menu gets no badge.</p>
      </div>
    </figure>
  </section>

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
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

const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'for-artists-'));
fs.writeFileSync(path.join(tmp, 'src.html'), html);
fs.writeFileSync(path.join(tmp, 'tailwind.config.js'), `module.exports = {
  content: ['${path.join(tmp, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    colors: Object.fromEntries(['background','foreground','card','muted','muted-foreground','subtle','accent','accent-foreground','primary','primary-foreground','border','input','ring','accent-green','accent-red'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`);
fs.writeFileSync(path.join(tmp, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`${path.join(DEPS, '.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: tmp, stdio: 'pipe' });
const css = fs.readFileSync(path.join(tmp, 'out.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, () => `<style>${css}</style>`));
fs.rmSync(tmp, { recursive: true, force: true });
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
