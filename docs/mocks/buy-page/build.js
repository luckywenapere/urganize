// Builds docs/mocks/buy-page/mock.html: the fan buy page, redesigned (issue 1620).
// Oyin: "this does not look sleek or even musical. Imagine someone like Madonna or
// The Weeknd uses this." So the cover art leads, the music plays, and buying is
// one quiet step under it.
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

// Made-up song: "Lagos Nights" by Dorian, ₦500, ₦8 card fee on top.
const Logo = (cls = 'h-[14px]') => `<img src="__LOGO__" alt="Urganize" class="w-auto ${cls}">`;

// The cover is the page. A real square of the artist's art, a soft shadow, and
// nothing printed on it. The play button sits on the art's corner, so the
// first thing a fan can do is hear it.
const Cover = ({ size = 'w-[280px]', playing = false, art = true, play = true } = {}) => `
<div class="relative mx-auto aspect-square ${size} shrink-0">
  ${art
    ? `<div class="art relative h-full w-full overflow-hidden rounded-xl shadow-cover"><div class="absolute left-5 top-5 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/85">Dorian</div><div class="absolute bottom-5 left-5 text-[13px] font-semibold uppercase tracking-[0.3em] text-white/85">Lagos Nights</div></div>`
    : `<div class="flex h-full w-full flex-col justify-end rounded-xl bg-[#1c1c1e] p-6 shadow-cover"><div class="text-[28px] font-bold leading-[1.05] tracking-tight text-white">Lagos<br>Nights</div><div class="mt-2 text-[13px] text-white/60">Dorian</div></div>`}
  ${play ? `<button aria-label="${playing ? 'Pause' : 'Play 30 seconds'}" class="press absolute -bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-white text-black shadow-play">${playing ? ic('pause', 'size-5 fill-black') : ic('play', 'size-5 translate-x-[2px] fill-black')}</button>` : ''}
</div>`;

// While the preview plays: a thin line, and the seconds in plain numbers.
const Progress = (pct, left) => `<div class="flex items-center gap-3">
  <div class="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20"><div class="h-full rounded-full bg-white" style="width:${pct}%"></div></div>
  <span class="text-[11px] tabular-nums text-white/60">${left}</span>
</div>`;

const Title = (size = 'text-[28px]', center = true) => `<div class="${center ? 'text-center' : ''}">
  <h1 class="${size} font-bold leading-tight tracking-tight text-white">Lagos Nights</h1>
  <p class="mt-1 text-[15px] text-white/70">Dorian</p>
</div>`;

// The one buying step, on white glass with a bowl edge (the app's new glass).
// One email box, one white button, the price split in one line under it.
const Field = (value) => `<div class="flex h-12 w-full items-center rounded-full border border-white/25 bg-white/10 px-5 text-[15px]"><span class="flex-1 truncate ${value ? 'text-white' : 'text-white/55'}">${value || 'Your email, for the download'}</span></div>`;
const Primary = (label, icon) => `<button class="press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black">${icon ? ic(icon, 'size-4') : ''}${label}</button>`;
const Note = (t) => `<p class="text-center text-[13px] text-white/60">${t}</p>`;
const Panel = (inner) => `<div class="glass flex flex-col gap-3 rounded-2xl p-4">${inner}</div>`;

const BuyPanel = (email = '') => Panel(`${Field(email)}${Primary('Buy for ₦508')}${Note('₦500 goes to Dorian, ₦8 is the card fee')}`);
const PaidPanel = () => Panel(`${Primary('Download MP3', 'download')}${Note('Also emailed to ada@gmail.com')}`);
const FailPanel = () => Panel(`${Primary('Try again')}${Note('You were not charged')}`);

// Bottom of every fan page: small, quiet, and a way back to us.
const Powered = () => `<div class="flex items-center justify-center gap-2 text-[11px] text-white/55">Sold with ${Logo('h-[14px] opacity-90')}</div>`;

// A phone that IS the artist's page: the cover, blurred and darkened, fills the
// whole background, so every song brings its own colours.
function Phone(content, { art = true } = {}) {
  return `<div class="relative h-[780px] w-[375px] max-w-full overflow-hidden rounded-[44px] border-[10px] border-zinc-900 shadow-2xl ring-1 ring-black/10">
    ${art ? `<div class="backdrop art"></div>` : `<div class="absolute inset-0 bg-[#0e0e10]"></div>`}
    <div class="absolute inset-0 bg-gradient-to-b from-black/25 via-black/45 to-black/75"></div>
    <div class="relative flex h-full flex-col">
      <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold text-white"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
      <div class="flex flex-1 flex-col px-6 pb-6">${content}</div>
    </div>
  </div>`;
}

const Bone = (cls) => `<div class="rounded-md bg-white/15 ${cls}"></div>`;

// ---------- phone screens ----------
const p1 = Phone(`<div class="pt-10">${Cover()}</div>
  <div class="mt-10">${Title()}</div>
  <div class="mt-auto flex flex-col gap-4">${BuyPanel()}${Powered()}</div>`);
const p2 = Phone(`<div class="pt-10">${Cover({ playing: true })}</div>
  <div class="mt-10 flex flex-col gap-5">${Title()}${Progress(40, '0:12 of 0:30')}</div>
  <div class="mt-auto flex flex-col gap-4">${BuyPanel('ada@gmail.com')}${Powered()}</div>`);
const p3 = Phone(`<div class="pt-10">${Cover({ play: false })}</div>
  <div class="mt-10 text-center"><h1 class="text-[28px] font-bold leading-tight tracking-tight text-white">It's yours</h1><p class="mt-1 text-[15px] text-white/70">Lagos Nights by Dorian</p></div>
  <div class="mt-auto flex flex-col gap-4">${PaidPanel()}${Powered()}</div>`);
const p4 = Phone(`<div class="pt-10">${Cover({ art: false })}</div>
  <div class="mt-10">${Title()}</div>
  <div class="mt-auto flex flex-col gap-4">${BuyPanel()}${Powered()}</div>`, { art: false });
const p5 = Phone(`<div class="pt-10">${Cover({ play: false })}</div>
  <div class="mt-10 text-center"><h1 class="text-[28px] font-bold leading-tight tracking-tight text-white">Payment didn't go through</h1><p class="mt-1 text-[15px] text-white/70">Try again, or use another card.</p></div>
  <div class="mt-auto flex flex-col gap-4">${FailPanel()}${Powered()}</div>`);
const p6 = Phone(`<div class="pt-10"><div class="mx-auto aspect-square w-[280px] rounded-xl bg-white/10"></div></div>
  <div class="mt-10 flex flex-col items-center gap-2">${Bone('h-7 w-44')}${Bone('h-4 w-20')}</div>
  <div class="mt-auto"><div class="glass flex flex-col gap-3 rounded-2xl p-4">${Bone('h-12 w-full rounded-full')}${Bone('h-12 w-full rounded-full')}${Bone('mx-auto h-3 w-48')}</div></div>`, { art: false });

// ---------- computer ----------
const desktop = `<div class="relative overflow-hidden rounded-xl border border-black/10 shadow-2xl">
  <div class="relative z-10 flex h-9 items-center gap-2 border-b border-white/10 bg-black/40 px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-white/10 px-3 text-[12px] text-white/70">${ic('lock', 'size-3')}studio.urganize.co/buy/lagos-nights</span></div>
  <div class="relative h-[640px]">
    <div class="backdrop art"></div>
    <div class="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30"></div>
    <div class="relative mx-auto flex h-full max-w-[960px] items-center gap-16 px-12">
      ${Cover({ size: 'w-[400px]', playing: true })}
      <div class="flex w-[360px] flex-col gap-8">
        <div><h1 class="text-[40px] font-bold leading-[1.05] tracking-tight text-white">Lagos Nights</h1><p class="mt-2 text-[20px] text-white/70">Dorian</p></div>
        ${Progress(40, '0:12 of 0:30')}
        ${BuyPanel('ada@gmail.com')}
        <div class="flex justify-start">${Powered()}</div>
      </div>
    </div>
  </div>
</div>`;

const Screen = (label, note, body, phone = true) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900">${label}</div><div class="text-[13px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4';
const changes = [
  ['The cover art is the page', 'A big square of the song\'s artwork, and the same art blurred behind everything, so each song brings its own colours. Before: two letters in a grey box.'],
  ['Play is the first thing you see', 'A white play button sits on the corner of the cover, like a record you can tap. A thin line shows the 30-second preview.'],
  ['Buying is one quiet step', 'One rounded email box and one white button, low on the screen where a thumb is. The price split is one line under it.'],
  ['Every state keeps the art', 'After paying, it says "It\'s yours" over the same cover, with the download. Failed payment, loading and no cover art all keep the look.'],
];
const cut = 'Cut: the "Your email" label (the box says it), the initials square, the separate card holding the song, and any border on the page itself.';
const asks = [
  ['Yes or no on this mock.', 'If yes, I build it, and the page also reads the song\'s cover art from its record (it shows initials today because it never asked for the art).'],
  ['Always dark, even on a light phone?', 'Recommended: yes. Music pages like Spotify and Apple Music stay dark so the art glows, and it keeps every song looking the same.'],
  ['No cover art yet:', 'recommended, a dark square with the title set large (screen 4), not initials. When the artist adds art, the page picks it up.'],
];

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Buy page mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.art { background-color: #6e0a1c; background-image: radial-gradient(circle at 70% 35%, rgba(255,90,70,0.35), transparent 55%), url('__COVER__'); background-size: cover; background-position: center; background-blend-mode: screen, screen; }
.backdrop { position: absolute; inset: -60px; filter: blur(48px) saturate(1.2); transform: scale(1.1); }
/* White glass with a bowl edge, on dark: the app's new glass. */
.glass { background: rgba(255,255,255,0.1); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.18); box-shadow: inset 0 3px 8px -2px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.25); }
.shadow-cover { box-shadow: 0 24px 48px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06); }
.shadow-play { box-shadow: 0 8px 20px rgba(0,0,0,0.4); }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.96); }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10">
  <header class="mx-auto max-w-[1040px]">
    <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issue #1620</div>
    <h1 class="mt-4 text-[36px] font-bold leading-tight tracking-tight text-zinc-900">A buy page that feels like the artist's own release</h1>
    <p class="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-zinc-600">The cover art leads, the song plays, and buying is one quiet step under it. Same payment as today: 30 seconds to listen, an email, Paystack, then the download. Song, artist and art are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold text-zinc-900">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600">${d}</div></div>`).join('')}
    </div>
    <p class="mt-4 text-[13px] text-zinc-600">${cut}</p>
  </header>

  <section class="mx-auto mt-16 max-w-[2040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. The page a fan opens', 'Cover first, play on its corner, buy at the bottom.', p1)}
      ${Screen('2. Listening', 'The preview plays. A thin line counts the 30 seconds.', p2)}
      ${Screen('3. After paying', '"It\'s yours" over the same cover, and the download.', p3)}
      ${Screen('4. No cover art yet', 'A dark square with the title set large. No initials.', p4)}
      ${Screen('5. Payment failed', 'Same art, one way forward, says they were not charged.', p5)}
      ${Screen('6. Loading', 'Grey shapes of the real page, never a spinner.', p6)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[20px] font-semibold tracking-tight text-zinc-900">On a computer</h2>
    ${Screen('7. The buy page, listening, email typed', 'Cover on the left, everything else on the right.', desktop, false)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[28px] font-semibold tracking-tight text-zinc-900">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">${i + 1}</span><span><b class="text-zinc-900">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[28px] font-semibold tracking-tight text-zinc-900">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[15px] text-zinc-600">
      <li><b class="text-zinc-900">Measured:</b> songs belong to a record, and records already store a cover image, so the art is there to read. The buy page never asked for it, which is why it showed initials.</li>
      <li><b class="text-zinc-900">Assumed:</b> the red cover in this mock is stand-in art I made. Real art will vary in colour, which is why the blurred backdrop sits under a dark wash, so white text always reads.</li>
      <li><b class="text-zinc-900">Research:</b> <a class="underline" href="https://get.bandcamp.help/en/articles/15263106-bandcamp-design-tutorial">Bandcamp's design guide</a> (good-looking pages sell more music), <a class="underline" href="https://routenote.com/blog/push-fm-customize-backgrounds/">RouteNote on smart-link pages</a> (the cover blown up and blurred as the background), and <a class="underline" href="https://blog.feature.fm/artist-bio-links-music-increase-fan-engagement">Feature.fm</a> (the background art is the first thing a fan sees).</li>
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
