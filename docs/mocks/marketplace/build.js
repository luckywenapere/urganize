// Builds docs/mocks/marketplace/mock.html (the Marketplace, issue 1546)
// from shadcn/ui (new-york) class strings, the app's tokens, lucide icons and Tailwind compiled inline.
// Started from docs/mocks/feedback-form/build.js (the urganize-mocks kit).
//
// Setup once: in a folder OUTSIDE the pnpm workspace (npm refuses `workspace:*` inside it),
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, then
// MOCK_DEPS=<that folder> [MOCK_IMG=<folder with urganize-logo.png and wallpapers/>] node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const DEPS = process.env.MOCK_DEPS || __dirname;
const OUT = path.join(__dirname, 'mock.html');
const WORK = DEPS; // scratch files go next to the deps, never into the repo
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

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input/70 bg-card/50 shadow-sm',
  ghost: 'text-foreground hover:bg-accent',
  link: 'text-primary underline underline-offset-4',
};
const btnS = { default: 'h-11 px-5', sm: 'h-9 px-3 text-[13px]', link: 'h-auto px-0 text-[13.5px]' };
const Button = (label, { v = 'default', s = 'default', icon, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}</button>`;

const Input = (value, placeholder, cls = '') =>
  `<div class="flex h-11 w-full items-center rounded-lg border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm ${cls}"><span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// ---------- the marketplace ----------
// One job: find someone to do the next thing your rollout needs, and book them without leaving.
// Sample providers are made up, except Therealmusicdistro (our signed partner, real prices).

const Ghost = (h) => `<div class="glass-card rounded-xl" style="height:${h}px"></div>`;
const Initials = (t) => `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-[13px] font-semibold">${t}</span>`;

// One row per service: who, what, from how much. Nothing else.
const Row = ({ ini, name, what, price }) => `<div class="glass-card flex items-center gap-3 rounded-xl px-4 py-3">
  ${Initials(ini)}
  <div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium">${name}</div><div class="truncate text-[13px] text-muted-foreground">${what}</div></div>
  <div class="shrink-0 text-right text-[13px] tabular-nums text-muted-foreground">${price}</div>
</div>`;

const ROWS = [
  { ini: 'TR', name: 'Therealmusicdistro', what: 'Distribution to every store', price: 'From ₦2,000' },
  { ini: 'TA', name: 'Tunde Ade', what: 'Mastering engineer', price: 'From ₦40,000' },
  { ini: 'IK', name: 'Ifeoma K.', what: 'Cover art and visuals', price: 'From ₦60,000' },
  { ini: 'AF', name: 'Afro Fresh Picks', what: 'Afrobeats playlist curator', price: 'From ₦5,000' },
  { ini: 'BM', name: 'Bayo Media', what: 'PR and press placement', price: 'From ₦150,000' },
];

const Chips = (active = 'All') => `<div class="-mx-4 flex gap-2 overflow-hidden px-4">${['All', 'Distribution', 'Mastering', 'Artwork', 'Playlists', 'PR', 'Video'].sort((a, b) => (b === active) - (a === active) || 0)
  .map((c) => `<span class="shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium ${c === active ? 'bg-foreground text-background' : 'bg-card/60 text-foreground'}">${c}</span>`).join('')}</div>`;

const Title = (compact) => `<div class="flex flex-col gap-1 ${compact ? 'pt-2' : ''}">
  <h3 class="font-display text-[26px] leading-tight">Marketplace</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">People and services to get your music out.</p>
</div>`;

// The one thing only Urganize can say: what your rollout needs next.
const Needs = () => `<div class="glass-card flex items-center justify-between gap-3 rounded-xl px-4 py-3">
  <div class="min-w-0"><div class="text-[15px] font-medium">Midnight EP needs mastering</div><div class="text-[13px] text-muted-foreground">Due Friday. 6 engineers here.</div></div>
  ${Button('See them', { v: 'outline', s: 'sm' })}
</div>`;

const Home = () => `${Title(true)}${Input('', 'Search mastering, PR, distribution')}${Chips()}${Needs()}${ROWS.slice(0, 4).map(Row).join('')}`;

// The service page: who, one sentence, which rollout, Book.
const Service = (compact = true) => `<div class="flex items-center gap-3 ${compact ? 'pt-2' : ''}">
    <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
    <div class="text-[13px] text-muted-foreground">Mastering</div>
  </div>
  <section class="glass-card flex flex-col gap-6 rounded-xl ${compact ? 'p-5' : 'p-6'}">
    <div class="flex items-center gap-3">${Initials('TA')}<div><h3 class="font-display text-[22px] leading-tight">Tunde Ade</h3><div class="text-[13px] text-muted-foreground">Mastering engineer, Lagos</div></div></div>
    <p class="text-[15px] leading-relaxed text-muted-foreground">Masters ready for every store in 3 days. ₦40,000 a song, one round of changes. Delivered 14 rollouts on Urganize.</p>
    <div class="flex flex-col gap-2">
      <label class="text-[15px] font-medium">For which rollout?</label>
      ${Input('Midnight EP', '')}
    </div>
    <div>${Button('Book', { cls: compact ? 'w-full' : '' })}</div>
  </section>`;

// After booking it lives on the rollout as one line.
const Booked = () => `<div class="flex items-center gap-3 pt-2">
    <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
    <div><div class="text-[12.5px] text-muted-foreground">Dorian</div><div class="font-display text-[19px] leading-tight">Midnight EP</div></div>
  </div>
  <div class="glass-card flex items-center justify-between gap-3 rounded-xl px-4 py-3">
    <div class="min-w-0"><div class="text-[14.5px] font-medium">Mastering booked</div><div class="truncate text-[13px] text-muted-foreground">Tunde Ade, due Friday</div></div>
    ${Button('Open', { v: 'ghost', s: 'sm' })}
  </div>
  ${Ghost(150)}${Ghost(150)}`;

const Empty = () => `${Title(true)}${Input('', 'Search mastering, PR, distribution')}${Chips('Video')}
  <section class="glass-card flex flex-col gap-4 rounded-xl p-5">
    <div class="flex flex-col gap-1.5"><h3 class="text-[17px] font-semibold">No video makers here yet</h3><p class="text-[15px] leading-relaxed text-muted-foreground">Tell us what you need and we will find someone.</p></div>
    <div>${Button('Tell us', { v: 'outline' })}</div>
  </section>`;

const Bar = (w, h = 12) => `<div class="rounded-full bg-foreground/10" style="width:${w};height:${h}px"></div>`;
const SkelRow = () => `<div class="glass-card flex items-center gap-3 rounded-xl px-4 py-3"><div class="h-10 w-10 rounded-full bg-foreground/10"></div><div class="flex flex-1 flex-col gap-2">${Bar('55%')}${Bar('35%', 10)}</div>${Bar('56px', 10)}</div>`;
const Loading = () => `<div class="flex flex-col gap-2 pt-2">${Bar('55%', 24)}${Bar('80%')}</div><div class="h-11 rounded-lg bg-foreground/10"></div><div class="flex gap-2">${Bar('48px', 28)}${Bar('90px', 28)}${Bar('80px', 28)}${Bar('64px', 28)}</div>${SkelRow()}${SkelRow()}${SkelRow()}${SkelRow()}`;

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-3 overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app/dashboard/marketplace</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

const s1 = Phone(Home());
const s2 = Phone(Service());
const s3 = Phone(Booked());
const s4 = Phone(Empty());
const s5 = Phone(Loading());
const s6 = Desktop(`<div class="mx-auto flex max-w-[880px] flex-col gap-4 px-6 py-8">${Title(false)}<div class="max-w-[480px]">${Input('', 'Search mastering, PR, distribution')}</div>${Chips()}${Needs()}<div class="grid gap-3 sm:grid-cols-2">${ROWS.map(Row).join('')}</div></div>`);


// ---------- v2: how it hands off to the pages you already have ----------
const Back = (eyebrow, title) => `<div class="flex items-center gap-3 pt-2">
    <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
    <div class="min-w-0"><div class="text-[12.5px] text-muted-foreground">${eyebrow}</div><div class="font-display truncate text-[19px] leading-tight">${title}</div></div>
  </div>`;
const Tag = (t) => `<span class="inline-flex rounded-full bg-primary/15 px-2.5 py-1 text-[12px] font-semibold text-primary">${t}</span>`;

const PartnerPage = ({ ini, name, sub, line, button }) => `${Back('Marketplace', name)}
  <section class="glass-card flex flex-col gap-6 rounded-xl p-5">
    <div class="flex items-center gap-3">${Initials(ini)}<div><h3 class="font-display text-[22px] leading-tight">${name}</h3><div class="text-[13px] text-muted-foreground">${sub}</div></div></div>
    <p class="text-[15px] leading-relaxed text-muted-foreground">${line}</p>
    <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">For which rollout?</label>${Input('Midnight EP', '')}</div>
    <div>${Button(button, { cls: 'w-full' })}</div>
  </section>`;

// The real Distribute step today: back, artist and title, Stores / Smart link / Numbers, the default distributor card.
const DistributeToday = () => `${Back('Dorian', 'Midnight EP')}
  <div class="flex gap-1 rounded-full bg-card/60 p-1 text-[14px] font-semibold"><span class="flex-1 rounded-full bg-foreground py-2 text-center text-background">Stores</span><span class="flex-1 py-2 text-center text-muted-foreground">Smart link</span><span class="flex-1 py-2 text-center text-muted-foreground">Numbers</span></div>
  <section class="glass-card flex flex-col gap-4 rounded-xl p-5">
    <div class="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Default distributor</div>
    <div class="font-display text-[22px] leading-tight">Therealmusicdistro</div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">${Button('Sign up with Therealmusicdistro', { s: 'sm' })}<span class="whitespace-nowrap text-[13px] text-muted-foreground underline underline-offset-4">Their terms</span></div>
  </section>
  ${Ghost(120)}`;

// The real Pitch tab of a rollout, opened with ?curator= so only their playlists show.
const PitchToday = () => `${Back('Dorian', 'Midnight EP')}
  <div class="flex items-center justify-between"><div class="text-[15px] font-semibold">Pitch</div>${Tag('Afro Fresh Picks only')}</div>
  <section class="glass-card flex flex-col gap-5 rounded-xl p-5">
    <div class="flex flex-col gap-1"><h3 class="text-[17px] font-semibold">Afrobeats Fresh Finds</h3><p class="text-[14px] text-muted-foreground">Afro Fresh Picks · 12,400 followers</p></div>
    <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">Song</label>${Input('Midnight', '')}</div>
    <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">Note</label>${Input('', 'Optional')}</div>
    <div>${Button('Send pitch', { cls: 'w-full' })}</div>
  </section>`;

const f1 = Phone(PartnerPage({ ini: 'TR', name: 'Therealmusicdistro', sub: 'Distribution to every store', line: 'Your songs in the major stores. ₦2,000 a single, ₦7,000 an EP.', button: 'Go to distribution' }));
const f2 = Phone(DistributeToday());
const f3 = Phone(PartnerPage({ ini: 'AF', name: 'Afro Fresh Picks', sub: 'Afrobeats playlist curator', line: 'Two Afrobeats playlists, 18,000 followers between them. Replies to every pitch in 5 days.', button: 'Pitch this curator' }));
const f4 = Phone(PitchToday());
const Arrow = `<div class="hidden self-center text-zinc-400 lg:block">${ic('arrow-right', 'size-6')}</div>`;

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const META = { tag: 'Mock v2 · 5 Dec 2026 · issue #1546', title: 'Marketplace: book music services inside Urganize', lead: 'One page where a team finds someone for the next job on a rollout (distribution, mastering, artwork, playlists, PR) and books them without leaving. Names and prices are made up, except Therealmusicdistro.' };
const changes = [
  ["It knows what your rollout needs", "The one line only Urganize can show: Midnight EP needs mastering by Friday. ChatGPT's store and Fiverr cannot know that."],
  ["One row per service", "Who, what they do, from how much. No stars, no badges, no icons. Tap for the rest."],
  ["Book ties it to a rollout", "One question, which rollout. After booking it is one line on that rollout, not another inbox."],
  ["Distribute and Pitching stay as they are", "The Marketplace is where you choose who. Tapping a distributor or a curator opens the Distribute or Pitch page you already use, already pointed at the right rollout."],
];
const asks = [
  ["Yes or no on this mock.", "If yes, I plan the build in small steps and show you each before it goes live."],
  ["Who can sell here:", "only people and companies we pick and check (recommended, like Therealmusicdistro), or anyone can list?"],
  ["How they get paid:", "through Urganize with Paystack, held until the work is delivered, with a small fee to us (recommended, the same way paid pitches work), or we only link out to them?"],
  ["Distribute and Pitching:", "keep them as they are and link into them from the Marketplace (recommended, shown in the new section), or fold them in?"],
];
const measured = [
  ["Measured", "Distribute already has a Default distributor card with a Sign up with Therealmusicdistro button, and a rollout&#39;s Pitch tab already takes a curator so it shows only their playlists. Both hand-offs reuse what is there. Urganize already has three pieces of this: Distribute (Therealmusicdistro), Pitching (curators and paid pitches) and Directory (people and work requests). No issue for a marketplace existed before #1546."],
  ["Assumed", "That managers will book through Urganize rather than WhatsApp. Nothing tracks that today. The first version should count bookings per service."],
  ["Research", "ChatGPT's app directory (browse featured, categories, search), the SoundCloud and Fiverr marketplace built into SoundCloud, SoundBetter and Groover. All of them are lists to browse. None knows what your release needs next, which is where Urganize is different."],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Marketplace mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --warn: 138 90 0; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${META.tag}</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">${META.title}</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">${META.lead}</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. The Marketplace', 'Search, categories, then the one thing your rollout needs. Rows below.', s1, true)}
      ${Screen('2. A service', 'Who, one sentence with the price, which rollout, Book.', s2, true)}
      ${Screen('3. After booking', 'One line on the rollout, with Open.', s3, true)}
      ${Screen('4. Nobody in a category yet', 'One sentence and one button.', s4, true)}
      ${Screen('5. Loading', 'Grey shapes of the real rows, no spinner.', s5, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1240px]">
    <h2 class="mb-2 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">How it connects to Distribute and Pitch</h2>
    <p class="mb-6 max-w-[70ch] text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">The right-hand screen in each pair is the page you have today, drawn from the code. Nothing on it changes. The Marketplace only opens it for the right rollout.</p>
    <div class="flex flex-wrap items-start justify-center gap-6">
      ${Screen('7. Tap Therealmusicdistro', 'Pick the rollout, then Go to distribution.', f1, true)}${Arrow}
      ${Screen('8. Your Distribute page, today', 'Stores tab for Midnight EP, unchanged.', f2, true)}
    </div>
    <div class="mt-12 flex flex-wrap items-start justify-center gap-6">
      ${Screen('9. Tap a playlist curator', 'Pick the rollout, then Pitch this curator.', f3, true)}${Arrow}
      ${Screen('10. That rollout&#39;s Pitch tab, today', 'Opens showing only their playlists. This already works from a curator&#39;s public page.', f4, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('6. The Marketplace', 'Two columns of rows, search kept to a readable width.', s6)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">${measured.map(([b, x]) => `<li><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${x}</li>`).join('')}</ul>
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

const src = path.join(WORK, 'src.html');
fs.writeFileSync(src, html);
const cfg = `module.exports = {
  content: [${JSON.stringify(src)}],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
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
