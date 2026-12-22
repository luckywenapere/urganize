// Builds docs/mocks/release-page/mock.html: our own release page (issue 1626).
// Oyin asked for a Buy button on the smart link. Altlink's API only takes its own
// list of stores, so the smart link moves to our page: the buy page (#1620) plus
// "Listen on" buttons for every store Altlink has already found for us.
//
// Setup once, OUTSIDE the pnpm workspace:
//   npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0
// then MOCK_DEPS=<that folder> MOCK_IMG=<folder with urganize-logo.png and wallpapers/> node build.js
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

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="h-[14px] w-auto opacity-90">`;
const Powered = () => `<div class="flex items-center justify-center gap-2 text-[11px] text-white/60">Made with ${Logo()}</div>`;

// The same cover as the buy page: art first, play on its corner.
const Cover = ({ size = 'w-[240px]', title = 'Lagos Nights', play = true } = {}) => `
<div class="relative mx-auto aspect-square ${size} shrink-0">
  <div class="art relative h-full w-full overflow-hidden rounded-xl shadow-cover"><div class="absolute left-5 top-5 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/85">Dorian</div><div class="absolute bottom-5 left-5 text-[13px] font-semibold uppercase tracking-[0.3em] text-white/85">${title}</div></div>
  ${play ? `<button aria-label="Play 30 seconds" class="press absolute -bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-white text-black shadow-play">${ic('play', 'size-5 translate-x-[2px] fill-black')}</button>` : ''}
</div>`;

const Title = (t, line, align = 'text-center') => `<div class="${align}">
  <h1 class="text-[28px] font-bold leading-tight tracking-tight text-white">${t}</h1>
  <p class="mt-1 text-[15px] text-white/70">${line}</p>
</div>`;

const Primary = (label, icon) => `<button class="press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black">${icon ? ic(icon, 'size-4') : ''}${label}</button>`;
const Note = (t) => `<p class="text-center text-[13px] text-white/60">${t}</p>`;
const Label = (t) => `<p class="px-1 text-[13px] font-semibold text-white/60">${t}</p>`;

// One row per store Altlink found. The store name, and what tapping does.
// Store names only, no logos: we hold no brand marks, and plain names read calm.
const Stores = (verb = 'Play', names = ['Spotify', 'Apple Music', 'Audiomack', 'Boomplay', 'YouTube Music']) =>
  `<div class="glass flex flex-col divide-y divide-white/10 rounded-2xl">${names.map((n) =>
    `<div class="flex h-14 items-center justify-between px-5"><span class="text-[15px] font-medium text-white">${n}</span><span class="flex items-center gap-1 text-[13px] text-white/70">${verb}${ic('chevron-right', 'size-4')}</span></div>`).join('')}</div>`;

// An EP: the songs, each with its own play and its own price.
const Song = (n, t, len, price) => `<div class="flex h-14 items-center gap-3 px-4">
  <button aria-label="Play ${t}" class="press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white">${ic('play', 'size-3.5 translate-x-px fill-white')}</button>
  <div class="min-w-0 flex-1"><div class="truncate text-[15px] font-medium text-white">${t}</div><div class="text-[11px] tabular-nums text-white/60">${len}</div></div>
  ${price ? `<button class="press h-9 rounded-full border border-white/40 px-4 text-[13px] font-semibold text-white">${price}</button>` : `<span class="text-[13px] text-white/60">Not for sale</span>`}
</div>`;
const Songs = () => `<div class="glass flex flex-col divide-y divide-white/10 rounded-2xl">
  ${Song(1, 'Midnight', '3:04', '₦508')}${Song(2, 'Lagos Nights', '3:12', '₦508')}${Song(3, 'Owambe Love', '2:48', '₦508')}${Song(4, 'Interlude', '1:10', '')}
</div>`;

function Phone(content, { overlay = '' } = {}) {
  return `<div class="relative h-[780px] w-[375px] max-w-full overflow-hidden rounded-[44px] border-[10px] border-zinc-900 shadow-2xl ring-1 ring-black/10">
    <div class="backdrop art"></div>
    <div class="absolute inset-0 bg-gradient-to-b from-black/25 via-black/45 to-black/80"></div>
    <div class="relative flex h-full flex-col">
      <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold text-white"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
      <div class="flex flex-1 flex-col gap-6 overflow-hidden px-6 pb-6 pt-6">${content}</div>
    </div>
    ${overlay}
  </div>`;
}


// ---------- the app (light theme), Honest by Babyboy Dorian ----------
const AFRICA = ['Audiomack', 'Boomplay', 'Spotify', 'Apple Music', 'YouTube Music', 'YouTube'];

function AppPhone(content, { overlay = '' } = {}) {
  return `<div class="relative h-[780px] w-[375px] max-w-full overflow-hidden rounded-[44px] border-[10px] border-zinc-900 bg-[#f4f1ea] shadow-2xl ring-1 ring-black/10">
    <div class="day absolute inset-0"></div>
    <div class="relative flex h-full flex-col">
      <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold text-zinc-900"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
      <div class="flex items-center gap-3 px-4 pt-2">${ic('arrow-left', 'size-5 text-zinc-700')}<div class="art h-10 w-10 rounded-md"></div><div><div class="text-[17px] font-semibold text-zinc-900">Honest</div><div class="text-[13px] text-zinc-600">Babyboy Dorian · Out now</div></div></div>
      <div class="flex flex-1 flex-col gap-3 px-4 pt-6">${content}</div>
    </div>
    ${overlay}
  </div>`;
}
const Ghost = (n) => `<div class="glass-light h-16 rounded-2xl"></div>`.repeat(n);

// The drop menu as a sheet from the bottom, the real phone menu's rows.
const Row = (icon, label, hot = false) => `<div class="flex h-12 items-center gap-3 rounded-xl px-3 ${hot ? 'bg-zinc-900/[0.06] ring-1 ring-zinc-900/15' : ''}">${ic(icon, 'size-[18px] text-zinc-600')}<span class="text-[15px] ${hot ? 'font-semibold text-zinc-900' : 'text-zinc-800'}">${label}</span></div>`;
const LightSheet = (inner) => `<div class="absolute inset-0 bg-black/30"></div>
<div class="sheet-light absolute inset-x-0 bottom-0 flex flex-col gap-1 rounded-t-[24px] px-4 pb-8 pt-3">
  <div class="mx-auto mb-3 h-[5px] w-9 rounded-full bg-zinc-900/20"></div>${inner}</div>`;
const menu = LightSheet([
  Row('calendar-range', 'See the timeline'),
  Row('list-checks', 'Work the plan'),
  Row('message-circle', 'Talk to the team'),
  Row('send', 'Distribute now'),
  Row('globe', 'Fan page', true),
  Row('megaphone', 'Pitch this!'),
  Row('pencil', 'Note this'),
  Row('share-2', 'Share'),
  Row('archive', 'Archive drop'),
].join(''));

const Btn = (label, dark = true) => `<button class="press flex h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold ${dark ? 'bg-zinc-900 text-white' : 'border border-zinc-900/20 bg-white/70 text-zinc-900'}">${label}</button>`;
const Address = (a) => `<div class="flex h-12 w-full items-center rounded-full border border-zinc-500/50 bg-white/80 px-5 text-[15px] text-zinc-900"><span class="truncate">${a}</span></div>`;
const live = LightSheet(`<div class="flex flex-col gap-4 px-2">
  <p class="text-[20px] font-bold text-zinc-900">Your fan page</p>
  <p class="text-[15px] leading-relaxed text-zinc-600">Fans buy the song or play it on their app, from one link.</p>
  ${Address('urganize.co/babyboy-dorian/honest')}
  <div class="flex flex-col gap-2">${Btn('Copy link')}${Btn('Open page', false)}</div></div>`);
const notYet = LightSheet(`<div class="flex flex-col gap-4 px-2">
  <p class="text-[20px] font-bold text-zinc-900">Your fan page</p>
  <p class="text-[15px] leading-relaxed text-zinc-600">It goes live once Honest is on a store or on sale.</p>
  ${Btn('Distribute now')}</div>`);

const a1 = AppPhone(Ghost(5), { overlay: menu });
const a2 = AppPhone(Ghost(5), { overlay: live });
const a3 = AppPhone(Ghost(5), { overlay: notYet });

// The fan page itself, cut to the stores African fans use.
const fan = Phone(`${Cover({ title: 'Honest' })}<div class="mt-4">${Title('Honest', 'Babyboy Dorian')}</div>
  <div class="flex flex-col gap-2">${Label('Listen on')}${Stores('Play', AFRICA)}</div>
  <div class="mt-auto">${Powered()}</div>`);
const fanBefore = Phone(`<div class="flex flex-col gap-2">${Label('Listen on, today: 18 rows')}${Stores('Play', ['Amazon Music', 'Anghami', 'Apple Music', 'Audiomack', 'Beatport', 'Deezer', 'FLO', 'iHeartRadio', 'JioSaavn', 'KKBOX'])}<p class="text-center text-[13px] text-white/60">and 8 more below</p></div>`);

const Screen = (label, note, b) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="min-h-[52px] max-w-[375px]"><div class="text-[13px] font-semibold text-zinc-900">${label}</div><div class="text-[13px] leading-relaxed text-zinc-500">${note}</div></figcaption>${b}</figure>`;
const box = 'rounded-xl border border-zinc-300 bg-white p-4';
const changes = [
  ['A Fan page row', 'One row in the drop menu, right under Distribute now, because the page is what distributing and selling produce. Today the only way in is a link inside the Distribute screen.'],
  ['One sheet, one job', 'The row opens a small sheet: the address, Copy link, and Open page. Nothing else on it.'],
  ['Honest when it is not ready', 'Before the song is on a store or on sale the page has nothing to show, so the sheet says that in one line and points to Distribute now.'],
  ['Six stores, not eighteen', 'The page shows only Audiomack, Boomplay, Spotify, Apple Music, YouTube Music and YouTube, the apps African fans actually use. The team still sees every store on Distribute.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build the row, the sheet and the six-store list together.'],
  ['The six stores and their order:', 'recommended, Audiomack, Boomplay, Spotify, Apple Music, YouTube Music, YouTube. Audiomack and Boomplay lead because they are the biggest apps for listeners in Nigeria and across Africa.'],
  ['If a song is on none of the six:', 'recommended, show the one "Your music app" button that opens the smart link, which lists every store. A fan is never left with nothing to tap.'],
  ['Where the row sits:', 'recommended, under Distribute now on phone and computer.'],
];

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fan page row mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.art { background-color: #6e0a1c; background-image: radial-gradient(circle at 70% 35%, rgba(255,90,70,0.35), transparent 55%), url('__COVER__'); background-size: cover; background-position: center; background-blend-mode: screen, screen; }
.day { background-image: url('__DAY__'); background-size: cover; background-position: center; opacity: .9; }
.backdrop { position: absolute; inset: -60px; filter: blur(48px) saturate(1.2); transform: scale(1.1); }
.glass { background: rgba(255,255,255,0.1); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.18); box-shadow: inset 0 3px 8px -2px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.25); }
.glass-light { background: rgba(255,255,255,0.6); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
.sheet-light { background: rgba(250,248,243,0.94); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); border-top: 1px solid rgba(0,0,0,0.08); }
.shadow-cover { box-shadow: 0 24px 48px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06); }
.shadow-play { box-shadow: 0 8px 20px rgba(0,0,0,0.4); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.96); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10">
  <header class="mx-auto max-w-[1040px]">
    <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 22 Dec 2026 · issue #1676</div>
    <h1 class="mt-4 text-[36px] font-bold leading-tight tracking-tight text-zinc-900">A Fan page row, and only the stores fans use</h1>
    <p class="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-zinc-600">Shown on Honest by Babyboy Dorian, the drop we tested the page on. The cover art and the menu behind the sheets are stand-ins.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[2040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">The menu row</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. The drop menu', 'Fan page sits right under Distribute now. Outlined here only to show you the new row.', a1)}
      ${Screen('2. Tapping it, page live', 'The address, Copy link, Open page.', a2)}
      ${Screen('3. Tapping it, not live yet', 'One line on what makes it go live, and the way there.', a3)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[2040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">The fan page's stores</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('4. Today', 'All 18 stores Altlink finds, A to Z after the big ones. Most fans scroll past Beatport and KKBOX.', fanBefore)}
      ${Screen('5. After', 'Six stores, the apps African fans use. Fits on one screen with the song.', fan)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[28px] font-semibold tracking-tight text-zinc-900">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">${i + 1}</span><span><b class="text-zinc-900">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[28px] font-semibold tracking-tight text-zinc-900">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[15px] text-zinc-600">
      <li><b class="text-zinc-900">Measured:</b> Honest's smart link lists 18 stores, and the fan page shows all of them today. The only way to reach the page in the app is the Share link inside Distribute, once a smart link exists.</li>
      <li><b class="text-zinc-900">Measured:</b> Honest is on five of the six (not Boomplay), so its page would show five rows.</li>
      <li><b class="text-zinc-900">Assumed:</b> which apps African fans use most. No clean market-share table exists; Audiomack reports 15.3 million monthly users in Nigeria in 2025, and Boomplay says most of its users are in sub-Saharan Africa.</li>
      <li><b class="text-zinc-900">Research:</b> <a class="underline" href="https://techeconomy.ng/boomplay-vs-audiomack-african-artists-2026">Techeconomy, Boomplay vs Audiomack</a>, <a class="underline" href="https://interspacemusic.com/blog/nigerian-artists-spotify-earnings-grew-3-45-last-year-its-220-million-listeners-are-on-audiomack/">Interspace on Audiomack in Nigeria</a>, <a class="underline" href="https://techcabal.com/2026/03/10/nigerias-2025-music-streaming/">TechCabal, Nigeria's 2025 streaming</a>.</li>
    </ul>
  </section>
</body>
</html>`;

const src = path.join(WORK, 'src.html');
fs.writeFileSync(src, html);
fs.writeFileSync(path.join(WORK, 'tailwind.config.js'), `module.exports = { content: [${JSON.stringify(src)}], theme: { extend: {} } };`);
fs.writeFileSync(path.join(WORK, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`node ${JSON.stringify(path.join(DEPS, 'node_modules/tailwindcss/lib/cli.js'))} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: WORK, stdio: 'pipe' });
const css = fs.readFileSync(path.join(WORK, 'out.css'), 'utf8');
const IMG = process.env.MOCK_IMG || path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(IMG, f)).toString('base64')}`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`)
  .split('__LOGO__').join(uri('urganize-logo.png', 'image/png'))
  .split('__COVER__').join(uri('wallpapers/night-sky.webp', 'image/webp'))
  .split('__DAY__').join(uri('wallpapers/day.webp', 'image/webp')));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
