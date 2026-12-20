// Builds docs/mocks/song-first/mock.html (songs first: artist page and song page, issue 1618)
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

// ---------- song-first screens (issue 1618) ----------
const card = 'glass-card rounded-2xl';
const Cover = (hue, size = 'h-11 w-11') => `<span class="${size} shrink-0 rounded-lg" style="background:${hue}"></span>`;
const Back = (label) => `<div class="flex items-center gap-2 pt-2 text-[13px] text-muted-foreground"><span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>${label}</div>`;

// The header, Dune feel: the artist colour as a low dusk glow, one fine horizon line, no zigzag.
const DuneHeader = (compact) => `<header class="dune relative overflow-hidden rounded-2xl ${compact ? 'px-5 pb-6 pt-6' : 'px-8 pb-8 pt-8'}">
  <div class="relative flex items-end gap-4">
    <span class="${compact ? 'h-16 w-16' : 'h-20 w-20'} shrink-0 rounded-xl dune-photo"></span>
    <div class="min-w-0 flex-1">
      <div class="text-[11px] font-medium uppercase tracking-[0.32em] text-white/70">Artist</div>
      <div class="mt-1 ${compact ? 'text-[28px]' : 'text-[36px]'} font-semibold leading-none tracking-[-0.01em] text-white">Babyboy Dorian</div>
    </div>
  </div>
  <div class="relative mt-6 flex gap-2">
    <button class="${btnBase} h-10 bg-white px-4 text-[13px] font-semibold text-zinc-900">New song</button>
    <button class="${btnBase} h-10 border border-white/25 px-4 text-[13px] text-white">Plan a rollout</button>
  </div>
  <div class="dune-horizon"></div>
</header>`;

// A song row: cover, title, ONE status line. The line is the most urgent thing, picked in this order:
// something waiting on you, then the release day, then the stage.
const SongRow = (title, line, hue, urgent = false) => `<div class="flex items-center gap-3 py-3">
  ${Cover(hue)}
  <div class="min-w-0 flex-1">
    <div class="truncate text-[15px] font-semibold">${title}</div>
    <div class="truncate text-[13px] ${urgent ? 'font-semibold text-primary' : 'text-muted-foreground'}">${line}</div>
  </div>
  ${ic('chevron-right', 'size-4 text-muted-foreground')}
</div>`;

const SongsCard = () => `<section class="${card} px-4 py-2">
  <div class="flex items-center justify-between py-2"><h3 class="text-[17px] font-semibold">Songs</h3><span class="text-[13px] text-muted-foreground">4 in the works</span></div>
  <div class="divide-y divide-border">
    ${SongRow('Ohema', 'Rough cut ready', 'linear-gradient(135deg,#d65b8a,#4a6cd6)', true)}
    ${SongRow('Honest', 'Out in 12 days', 'linear-gradient(135deg,#3b9be0,#1f4fa8)')}
    ${SongRow('Abena', 'Mixing', 'linear-gradient(135deg,#8a3b52,#26121b)')}
    ${SongRow('Untitled', 'Idea', 'rgb(var(--muted))')}
  </div>
  <div class="flex items-center justify-between border-t border-border py-3 text-[13px]"><span class="text-muted-foreground">7 already out</span><span class="font-semibold">Show</span></div>
</section>`;

// The song page. Stage track, what waits on you, then sections that exist only once used.
const Stage = (done = 3) => `<section class="${card} px-4 py-4">
  <div class="grid grid-cols-5 gap-1.5">${['Idea', 'Writing', 'Recording', 'Mixing', 'Mastered'].map((s, i) => `<div><div class="h-1 rounded-full ${i < done ? 'bg-primary' : 'bg-foreground/10'}"></div><div class="mt-2 truncate text-[11px] ${i === done - 1 ? 'font-semibold' : 'text-muted-foreground'}">${s}</div></div>`).join('')}</div>
</section>`;

// The video card. One card, one thing at a time: where the video is, one sentence, one button.
// Money shows only once a budget is typed. Most teams have no shoot day yet, so that is the first state.
const VIDEO = {
  plan: { step: "Planning", big: "No shoot day yet", line: "Add it when you know. You can plan the rest first.", btn: "Set shoot day", money: false },
  shoot: { step: "Shoot", big: "Shoot in 4 days", line: "14 Dec in Lekki. Dami is directing.", btn: "Shoot details", money: true },
  cut: { step: "Editing", big: "Rough cut 2 is ready", line: "From Dami. Watch it and send your notes.", btn: "Watch", money: true },
};
const VideoCard = (k = "shoot") => { const v = VIDEO[k]; return `<section class="${card} px-4 py-4">
  <div class="flex items-center justify-between text-[13px]"><span class="font-semibold">Music video</span><span class="text-muted-foreground">${v.step}</span></div>
  <div class="mt-3 text-[22px] font-semibold leading-tight">${v.big}</div>
  <div class="mt-1 text-[15px] text-muted-foreground">${v.line}</div>
  ${v.money ? `<div class="mt-4 flex items-baseline justify-between text-[13px]"><span class="text-muted-foreground">Paid</span><span class="font-semibold tabular-nums">₦1.8M of ₦2.5M</span></div><div class="mt-1.5 h-1.5 rounded-full bg-foreground/10"><div class="h-full w-[72%] rounded-full bg-primary"></div></div>` : ""}
  ${Button(v.btn, { cls: "mt-4 w-full", v: k === "plan" ? "default" : k === "cut" ? "default" : "outline" })}
</section>`; };

const QuietRow = (title, line) => `<section class="${card} flex items-center justify-between gap-3 px-4 py-3.5"><div class="min-w-0"><div class="text-[15px] font-semibold">${title}</div><div class="truncate text-[13px] text-muted-foreground">${line}</div></div>${ic('chevron-right', 'size-4 text-muted-foreground')}</section>`;

const SongTop = (compact) => `<div class="flex items-center gap-4 ${compact ? 'pt-1' : ''}">${Cover('linear-gradient(135deg,#d65b8a,#4a6cd6)', compact ? 'h-14 w-14' : 'h-20 w-20')}<div><div class="text-[13px] text-muted-foreground">Babyboy Dorian · Single</div><div class="${compact ? 'text-[28px]' : 'text-[36px]'} font-semibold leading-none">Ohema</div></div></div>`;

const AddRow = (label) => `<button class="flex h-11 w-full items-center gap-2 rounded-xl border border-dashed border-input/60 px-4 text-[15px] text-muted-foreground">${ic('plus', 'size-4')}${label}</button>`;

const Sheet = (title, inner, btn) => `<div class="absolute inset-0 bg-black/40"></div><section class="glass-sheet absolute inset-x-0 bottom-0 rounded-t-3xl px-5 pb-8 pt-3">
  <div class="mx-auto h-1 w-10 rounded-full bg-foreground/20"></div>
  <h3 class="mt-5 text-[20px] font-semibold">${title}</h3>
  <div class="mt-5 flex flex-col gap-4">${inner}</div>
  ${Button(btn, { cls: 'mt-6 w-full' })}
</section>`;
const Field = (label, value, ph, opt) => `<label class="flex flex-col gap-2"><span class="text-[13px] font-medium">${label}${opt ? ' <span class="font-normal text-muted-foreground">Optional</span>' : ''}</span>${Input(value, ph)}</label>`;

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-3 overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.co</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

const s1 = Phone(`<div class="pt-2">${DuneHeader(true)}</div>${SongsCard()}`);
const s2 = Phone(`${Back('Babyboy Dorian')}${SongTop(true)}${Stage(5)}${VideoCard('plan')}${QuietRow('Splits', '1 of 2 signed')}`);
const s3 = Phone(`${Back('Babyboy Dorian')}${SongTop(true)}${Stage(2)}<div class="flex flex-col gap-2">${AddRow('Add a video')}${AddRow('Add splits')}${AddRow('Get feedback on it')}</div>`);
const s4 = Phone(`<div class="pt-2">${DuneHeader(true)}</div>${SongsCard()}${Sheet('New song', Field('Name', '', 'A name, or leave it for later'), 'Start')}`);
const s5 = Phone(`${Back('Babyboy Dorian')}${SongTop(true)}${Stage(5)}${VideoCard('shoot')}${QuietRow('Splits', '1 of 2 signed')}`);
const s8 = Phone(`${Back('Babyboy Dorian')}${SongTop(true)}${Stage(5)}${VideoCard('cut')}${QuietRow('Splits', '2 of 2 signed')}`);
const s6 = Desktop(`<div class="mx-auto flex max-w-[1040px] flex-col gap-5 px-8 py-8">${DuneHeader(false)}<div class="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-5">${SongsCard()}${QuietRow('Tasks', 'Nothing open')}</div></div>`);
const s7 = Desktop(`<div class="mx-auto flex max-w-[1040px] flex-col gap-5 px-8 py-8">${Back('Babyboy Dorian')}${SongTop(false)}${Stage(5)}<div class="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-5">${VideoCard('shoot')}<div class="flex flex-col gap-4">${QuietRow('Splits', '1 of 2 signed')}${QuietRow('Feedback', '3 people listened')}</div></div></div>`);

const changes = [
  ['The song is the one thing', 'No more Idea, Song, Video and Deal as separate projects. An idea is a song at its first stage. The video, splits and feedback live inside the song.'],
  ['One line per song', 'Each row says the most urgent thing only: what needs you now, then the release day, then the stage.'],
  ['One video card, one thing at a time', 'It says where the video is in one line and gives one button. No shoot day yet is the first state, because most teams start there.'],
  ['A calmer header', 'The zigzag is gone. The artist colour sits low like a dusk sky with one fine horizon line.'],
  ['No artist question', 'New song from Dorian\'s page is already Dorian\'s. One field and Start.'],
  ['Nothing empty on show', 'A section appears only once you add it. Until then it is one quiet Add row.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I rebuild the artist page, the song page and New song, then show you before it goes live.'],
  ['Brand deals:', 'leave them out of the artist page now (recommended) and design the Money area after this, or keep the current deal type until then?'],
  ['The music video page you approved on 4 Dec (PR #1569):', 'close it (recommended, this replaces it) or merge it first as a stopgap?'],
];

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Songs first mock</title>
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
.dune { background: radial-gradient(120% 90% at 50% 120%, rgb(124 92 255 / 0.85), transparent 60%), linear-gradient(180deg, #120f1e 0%, #2a1f4d 55%, #6b4fd6 100%); }
.dune::after { content: ""; position: absolute; inset: 0; background-image: url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence baseFrequency=%270.9%27/%3E%3C/filter%3E%3Crect width=%27120%27 height=%27120%27 filter=%27url(%23n)%27 opacity=%270.08%27/%3E%3C/svg%3E"); pointer-events: none; }
.dune-horizon { position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.5), transparent); }
.dune-photo { background: linear-gradient(160deg, #e9d8c2, #8a6a4a); box-shadow: 0 0 0 1px rgb(255 255 255 / 0.25), 0 12px 32px rgb(0 0 0 / 0.35); }
.glass-sheet { background: rgb(var(--card) / 0.92); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); border-top: 1px solid rgb(var(--stroke) / 0.08); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 20 Dec 2026 · issue #1618</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Songs first: the artist page and the song page</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">People think in songs, so the app does too. The names and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Artist page', 'The new header, then songs. One line per song says what is next.', s1, true)}
      ${Screen('2. A new song', 'Nothing empty on show. Each part is one quiet Add row. Tapping Add a video adds it straight away, no form.', s3, true)}
      ${Screen('3. Video added, no shoot day yet', 'What most teams have. The card says so plainly, and its one button sets the day.', s2, true)}
      ${Screen('4. Shoot day set', 'The card counts down to the shoot. Money shows once a budget is typed.', s5, true)}
      ${Screen('5. A cut is ready', 'After the shoot, the card says what to do now: watch the cut.', s8, true)}
      ${Screen('6. New song', 'Opened from Dorian\x27s page, so no artist question. One field.', s4, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    <div class="flex flex-col gap-12">
      ${Screen('7. Artist page', 'Songs on the left, tasks on the right, as today.', s6)}
      ${Screen('8. A song with a video', 'The video card on the left, splits and feedback on the right.', s7)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured (production, 18 Dec, team and test accounts left out):</b> 12 projects across 11 teams, none since 4 Dec. Zero music video or brand deal projects. Zero songs with tempo, key or splits filled in. 50 real rollouts, 39 of them singles. 75 of 1,808 activities are about the video or the shoot, so video work already happens inside rollouts.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that managers mostly approve rather than do the work, and that they will type money in. Nobody has typed money yet.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> three rounds with Google AI Mode on how Lagos managers run a music video. It said a video belongs inside its song, the top of the page should show the countdown, money paid against the total and what waits on you, and an idea is just a song at its first stage.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Test after it ships:</b> pass if 5 active teams add a video or a song detail within 14 days (today 0). Check on 8 Jan.</li>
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
