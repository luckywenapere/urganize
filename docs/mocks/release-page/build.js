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

// Tapping Buy: the email step slides up over the page. Same step as the buy page.
const Sheet = (inner) => `<div class="absolute inset-0 bg-black/50"></div>
<div class="glass-sheet absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-[24px] px-6 pb-8 pt-3">
  <div class="mx-auto mb-2 h-[5px] w-9 rounded-full bg-white/30"></div>${inner}</div>`;
const Field = (v) => `<div class="flex h-12 w-full items-center rounded-full border border-white/40 bg-white/10 px-5 text-[15px]"><span class="flex-1 truncate ${v ? 'text-white' : 'text-white/60'}">${v || 'Your email, for the download'}</span></div>`;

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

// ---------- phone screens ----------
const single = `${Cover()}<div class="mt-4">${Title('Lagos Nights', 'Dorian')}</div>
  <div class="flex flex-col gap-2">${Primary('Buy for ₦508')}${Note('Pay once, keep the MP3')}</div>
  <div class="flex flex-col gap-2">${Label('Listen on')}${Stores()}</div>`;
const p1 = Phone(single);
const p2 = Phone(single, { overlay: Sheet(`<p class="text-[20px] font-bold text-white">Buy Lagos Nights</p>${Field('ada@gmail.com')}${Primary('Pay ₦508')}${Note('₦500 goes to Dorian, ₦8 is the card fee')}`) });
const p3 = Phone(`${Cover({ play: true })}<div class="mt-4">${Title('Lagos Nights', 'Out Friday, 20 December')}</div>
  <div class="flex flex-col gap-2">${Label('Be first to hear it')}${Stores('Pre-save', ['Spotify', 'Apple Music', 'Deezer'])}</div>
  ${Note('Buying opens on release day')}`);
const p4 = Phone(`${Cover({ title: 'Midnight EP', size: 'w-[200px]', play: false })}<div class="mt-4">${Title('Midnight EP', 'Dorian · 4 songs')}</div>
  <div class="flex flex-col gap-2">${Label('Buy a song')}${Songs()}</div>
  <div class="flex flex-col gap-2">${Label('Listen on')}${Stores('Play', ['Spotify', 'Apple Music'])}</div>`);
const p5 = Phone(`${Cover()}<div class="mt-4">${Title('Lagos Nights', 'Dorian')}</div>
  <div class="flex flex-col gap-2">${Primary('Buy for ₦508')}${Note('Pay once, keep the MP3')}</div>
  <div class="flex flex-col gap-2">${Label('Listen on')}<div class="glass rounded-2xl px-5 py-4 text-[13px] text-white/70">Streaming links show up here once the stores list the song.</div></div>
  <div class="mt-auto">${Powered()}</div>`);

// ---------- computer ----------
const desktop = `<div class="relative overflow-hidden rounded-xl border border-black/10 shadow-2xl">
  <div class="relative z-10 flex h-9 items-center gap-2 border-b border-white/10 bg-black/40 px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-white/10 px-3 text-[12px] text-white/70">${ic('lock', 'size-3')}urganize.co/dorian/lagos-nights</span></div>
  <div class="relative h-[680px]">
    <div class="backdrop art"></div>
    <div class="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30"></div>
    <div class="relative mx-auto flex h-full max-w-[960px] items-center gap-16 px-12">
      ${Cover({ size: 'w-[400px]' })}
      <div class="flex w-[360px] flex-col gap-6">
        <div><h1 class="text-[40px] font-bold leading-[1.05] tracking-tight text-white">Lagos Nights</h1><p class="mt-2 text-[20px] text-white/70">Dorian</p></div>
        <div class="flex flex-col gap-2">${Primary('Buy for ₦508')}${Note('Pay once, keep the MP3')}</div>
        <div class="flex flex-col gap-2">${Label('Listen on')}${Stores('Play', ['Spotify', 'Apple Music', 'Audiomack', 'Boomplay'])}</div>
        <div class="flex justify-start">${Powered()}</div>
      </div>
    </div>
  </div>
</div>`;

const Screen = (label, note, body, phone = true) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900">${label}</div><div class="text-[13px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4';
const changes = [
  ['One link does both', 'Fans buy the song or play it on their app, from the same page. The artist shares one link instead of two.'],
  ['Buy comes first', 'The white button is the one thing that earns the artist money, so it sits right under the song. The stores follow as quiet rows.'],
  ['The stores are real', 'Altlink keeps finding the song on Spotify, Apple Music, Audiomack, Boomplay and the rest. We already save those links, so the rows fill themselves.'],
  ['EPs and albums', 'Each song has its own play and its own price. A song the artist did not put on sale just says so.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build it, and the "Share" link on a rollout points here instead of the Altlink page.'],
  ['The address:', 'recommended, urganize.co/dorian/lagos-nights (the artist, then the song). Short, and it reads like the artist\'s own link.'],
  ['Before release day:', 'recommended, pre-save only, and buying opens on the day (screen 3). Selling early risks the song leaking before it is out.'],
  ['Old Altlink links:', 'recommended, leave them working. Anyone who already shared one is not broken; new shares use our page.'],
];

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Release page mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.art { background-color: #6e0a1c; background-image: radial-gradient(circle at 70% 35%, rgba(255,90,70,0.35), transparent 55%), url('__COVER__'); background-size: cover; background-position: center; background-blend-mode: screen, screen; }
.backdrop { position: absolute; inset: -60px; filter: blur(48px) saturate(1.2); transform: scale(1.1); }
.glass { background: rgba(255,255,255,0.1); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.18); box-shadow: inset 0 3px 8px -2px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.25); }
.glass-sheet { background: rgba(40,10,16,0.82); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); border-top: 1px solid rgba(255,255,255,0.18); }
.shadow-cover { box-shadow: 0 24px 48px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06); }
.shadow-play { box-shadow: 0 8px 20px rgba(0,0,0,0.4); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.96); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10">
  <header class="mx-auto max-w-[1040px]">
    <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issue #1626</div>
    <h1 class="mt-4 text-[36px] font-bold leading-tight tracking-tight text-zinc-900">One link: buy the song, or play it anywhere</h1>
    <p class="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-zinc-600">Altlink's page can't take a Buy button, so the smart link moves to our own page. It is the new buy page with every store under it. Song, artist, art and stores are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[2040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. A single, out now', 'Buy under the song, then every store as a quiet row.', p1)}
      ${Screen('2. After tapping Buy', 'The email step slides up. Same step as the buy page.', p2)}
      ${Screen('3. Before release day', 'Pre-save on each store. Buying opens on the day.', p3)}
      ${Screen('4. An EP', 'Each song plays and has its own price.', p4)}
      ${Screen('5. Stores not found yet', 'Buy works from day one. The stores fill in as they list it.', p5)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">On a computer</h2>
    ${Screen('6. A single, out now', 'Cover on the left; buy and stores on the right.', desktop, false)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[28px] font-semibold tracking-tight text-zinc-900">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">${i + 1}</span><span><b class="text-zinc-900">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[28px] font-semibold tracking-tight text-zinc-900">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[15px] text-zinc-600">
      <li><b class="text-zinc-900">Measured:</b> Altlink's API only lets us push its own list of stores, so it can't show a Buy button. We already save each store's link for every rollout with a smart link.</li>
      <li><b class="text-zinc-900">Measured:</b> a smart link is for a whole rollout and a buy page is for one song, so an EP lists its songs.</li>
      <li><b class="text-zinc-900">Assumed:</b> pre-save stays Altlink's. Before release day each Pre-save row opens Altlink's own pre-save step for that store.</li>
      <li><b class="text-zinc-900">Research:</b> <a class="underline" href="https://docs.altlink.co/api-reference/introduction">Altlink API reference</a> (destinations take a fixed list of store keys), and the buy page mock (#1620).</li>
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
  .split('__COVER__').join(uri('wallpapers/night-sky.webp', 'image/webp')));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
