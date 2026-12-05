// Builds docs/mocks/direct-to-fan/mock.html (direct to fan, issue 1544)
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

// ---------- direct to fan (issue #1544) ----------
// Made-up song: "Lagos Nights" by Dorian, ₦500. The card fee is added on top for the fan.
const Cover = (size = 'h-14 w-14', text = 'text-[18px]') =>
  `<div class="grid ${size} shrink-0 place-items-center rounded-lg bg-foreground/[0.06] font-bold ${text} text-foreground">LN</div>`;

// Where a song sits today: the Songs list on a project page.
const ProjectTop = () => `<div class="flex items-center gap-3 pt-3">
  <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left')}</span>
  <div class="min-w-0"><div class="text-[13px] text-muted-foreground">Dorian</div><div class="font-display text-[20px] leading-tight">Lagos Nights</div></div>
</div>`;
const SongRow = (right) => `<div class="glass-card flex items-center gap-3 rounded-xl p-4">
  ${Cover('h-11 w-11', 'text-[15px]')}
  <div class="min-w-0 flex-1"><div class="text-[15px] font-medium">Lagos Nights</div><div class="text-[13px] text-muted-foreground">3:12 · MP3</div></div>
  ${right}
</div>`;
const Ghost = (h) => `<div class="glass-card rounded-xl" style="height:${h}px"></div>`;

// Bottom sheet frame, same as the app's song sheets.
const Sheet = (inner) => `<div class="absolute inset-0 bg-black/45"></div>
<div class="absolute inset-x-0 bottom-0 flex flex-col gap-6 glass-card rounded-t-[22px] px-4 pb-8 pt-2">
  <div class="mx-auto h-[5px] w-9 rounded-full bg-foreground/25"></div>${inner}</div>`;

// 1. Set a price. Four things: title, sentence, one input, one button.
const PriceSheet = (value = '500') => Sheet(`
  <div class="flex flex-col gap-2"><h3 class="font-display text-[22px] leading-tight">Sell Lagos Nights</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">Fans pay once and download the MP3. You keep the whole price.</p></div>
  <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">Price</label>
  <div class="flex h-11 items-center gap-2 rounded-lg border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm"><span class="text-muted-foreground">₦</span><span class="flex-1">${value}</span></div>
  <p class="text-[13px] text-muted-foreground">From ₦200. Fans pay the small card fee on top.</p></div>
  ${Button('Start selling', { cls: 'w-full' })}`);

// 2. First time only: where the money goes.
const BankSheet = () => Sheet(`
  <div class="flex flex-col gap-2"><h3 class="font-display text-[22px] leading-tight">Where should the money go?</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">Each sale goes straight to this account. We only ask once.</p></div>
  <div class="flex flex-col gap-3">${Input('', 'Bank')}${Input('', 'Account number')}</div>
  ${Button('Save', { cls: 'w-full' })}`);

// 3. After: one line on the song, with the link to share.
const OnSaleRow = () => SongRow(`${Button('Copy link', { v: 'outline', s: 'sm' })}`)
  .replace('3:12 · MP3', 'On sale for ₦500 · 12 sold');

// 4. Sales, one tap from the line.
const SaleItem = (who, when) => `<li class="flex items-center justify-between py-3 text-[15px]"><span>${who}</span><span class="text-muted-foreground">${when}</span></li>`;
const SalesSheet = () => Sheet(`
  <div class="flex flex-col gap-2"><h3 class="font-display text-[22px] leading-tight">12 fans bought it</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">₦6,000 went to your bank. Urganize took nothing.</p></div>
  <ul class="flex flex-col divide-y divide-border">${SaleItem('ada•••@gmail.com', 'Today')}${SaleItem('tunde•••@yahoo.com', 'Yesterday')}${SaleItem('kemi•••@gmail.com', '2 Dec')}</ul>
  <div class="flex gap-2">${Button('Edit price', { v: 'outline', cls: 'flex-1' })}${Button('Stop selling', { v: 'ghost', cls: 'flex-1' })}</div>`);

// The fan's buy page: public, no account.
const BuyCard = ({ email = '', compact = true } = {}) => `<section class="glass-card flex flex-col gap-6 rounded-xl ${compact ? 'p-5' : 'p-8'}">
  <div class="flex items-center gap-4">${Cover(compact ? 'h-16 w-16' : 'h-20 w-20', compact ? 'text-[20px]' : 'text-[24px]')}
    <div class="min-w-0 flex-1"><div class="font-display text-[22px] leading-tight">Lagos Nights</div><div class="text-[15px] text-muted-foreground">Dorian</div></div>
    <button aria-label="Play" class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-foreground/10">${ic('play', 'size-4 translate-x-px')}</button>
  </div>
  <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">Your email</label>${Input(email, 'So we can send you the song')}</div>
  <div class="flex flex-col gap-2">${Button('Buy for ₦508', { cls: 'w-full' })}
  <p class="text-center text-[13px] text-muted-foreground">₦500 to Dorian, ₦8 card fee</p></div>
</section>`;
const Powered = () => `<div class="mt-auto flex items-center justify-center gap-2 text-[13px] text-muted-foreground">Sold with ${Logo()}</div>`;

const ThanksCard = () => `<section class="glass-card flex flex-col gap-6 rounded-xl p-5">
  <div class="flex flex-col gap-2"><h3 class="font-display text-[22px] leading-tight">Lagos Nights is yours</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">We also sent the download to ada@gmail.com, so you can get it again later.</p></div>
  ${Button('Download MP3', { icon: 'download', cls: 'w-full' })}
</section>`;
const FailCard = () => `<section class="glass-card flex flex-col gap-6 rounded-xl p-5">
  <div class="flex flex-col gap-2"><h3 class="font-display text-[22px] leading-tight">The payment didn't go through</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">You were not charged. Try again or use another card.</p></div>
  ${Button('Try again', { cls: 'w-full' })}
</section>`;
const OffCard = () => `<section class="glass-card flex flex-col gap-2 rounded-xl p-5">
  <h3 class="font-display text-[22px] leading-tight">Not on sale right now</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">Dorian stopped selling Lagos Nights here.</p>
</section>`;
const Bone = (cls) => `<div class="rounded-md bg-foreground/10 ${cls}"></div>`;
const SkeletonCard = () => `<section class="glass-card flex flex-col gap-6 rounded-xl p-5">
  <div class="flex items-center gap-4">${Bone('h-16 w-16 rounded-lg')}<div class="flex flex-1 flex-col gap-2">${Bone('h-5 w-32')}${Bone('h-4 w-20')}</div></div>
  <div class="flex flex-col gap-2">${Bone('h-4 w-24')}${Bone('h-11 w-full rounded-lg')}</div>${Bone('h-11 w-full rounded-full')}
</section>`;
const FanTop = () => `<div class="pt-4"></div>`;

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-3 overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;


const a1 = Phone(`${ProjectTop()}${SongRow(Button('Sell', { v: 'outline', s: 'sm' }))}${Ghost(160)}${PriceSheet()}`);
const a2 = Phone(`${ProjectTop()}${SongRow(Button('Sell', { v: 'outline', s: 'sm' }))}${Ghost(160)}${BankSheet()}`);
const a3 = Phone(`${ProjectTop()}${OnSaleRow()}${Ghost(160)}${Ghost(160)}`);
const a4 = Phone(`${ProjectTop()}${OnSaleRow()}${Ghost(160)}${SalesSheet()}`);
const f1 = Phone(`${FanTop()}${BuyCard({ email: '' })}${Powered()}`);
const f2 = Phone(`${FanTop()}${ThanksCard()}${Powered()}`);
const f3 = Phone(`${FanTop()}${FailCard()}${Powered()}`);
const f4 = Phone(`${FanTop()}${OffCard()}${Powered()}`);
const f5 = Phone(`${FanTop()}${SkeletonCard()}`);
const d1 = Desktop(`<div class="mx-auto flex max-w-[480px] flex-col gap-6 px-6 py-16">${BuyCard({ email: 'ada@gmail.com', compact: false })}</div>`)
  .replace('studio.urganize.app', 'studio.urganize.app/buy/lagos-nights');

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ["One question to start selling", "On a song, tap Sell, type a price, done. The bank is asked once, the first time only."],
  ["A buy page that asks one thing", "Fans hear it, type an email, pay. No account, no sign-up. Paystack opens for the card."],
  ["The song arrives two ways", "A Download button straight after paying, and the same link in their email for later."],
  ["Sales in a sentence", "The song shows what sold. Tap it for who bought and when. Urganize takes 0%, and says so."],
];
const asks = [
  ["Yes or no on this mock.", "If yes, I build it: the Sell sheet, the bank step, the buy page, the download email and the sales sheet."],
  ["Show the fan a 30-second preview, or the full song?", "Recommended: 30 seconds. A full play makes the purchase easy to skip."],
  ["Show fans' emails to the artist in Sales?", "Recommended: yes, partly hidden (ada•••@gmail.com), with a plain line on the buy page saying the artist sees it."],
  ["Download limit:", "recommended, the link works 5 times over 30 days, then the fan asks for a fresh one by email. Stops one link being posted for everyone."],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Direct to fan mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 255 255 255;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 26 22 17;
  --warn: 138 90 0; --danger: 150 26 26;
  --glass: rgb(255 255 255 / 0.6); --rim: rgba(255,255,255,0.85); --bowl-top: rgba(26,22,17,0.07); --bowl-lip: rgba(255,255,255,0.95); --drop: rgba(26,22,17,0.08);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 242 242 240;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(255, 255, 255, 0.08); --rim: rgba(255,255,255,0.16); --bowl-top: rgba(0,0,0,0.35); --bowl-lip: rgba(255,255,255,0.12); --drop: rgba(0,0,0,0.3);
}
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid var(--rim); box-shadow: inset 0 3px 8px -2px var(--bowl-top), inset 0 -1px 0 var(--bowl-lip), 0 6px 16px var(--drop); }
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
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 5 Dec 2026 · issue #1544</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Fans buy a song straight from the artist</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">The artist sets a price. Each song gets its own buy page and link. The fan pays once and keeps the MP3. The money goes to the artist's bank, and Urganize takes nothing. Song, artist and numbers are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1640px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The artist, on a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Set a price', 'Tap Sell on a song in the project. One price, one button.', a1, true)}
      ${Screen('2. First time only: the bank', 'Asked once, before the first sale. Same Paystack payout curators use.', a2, true)}
      ${Screen('3. On sale', 'It shrinks to one line on the song, with the link to share.', a3, true)}
      ${Screen('4. Sales', 'Tap the song. Who bought and when, plus edit or stop.', a4, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[2040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The fan, on a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('5. The buy page', 'Play, type an email, pay. The card fee is shown before they tap.', f1, true)}
      ${Screen('6. After paying', 'One button. The same link is in their email.', f2, true)}
      ${Screen('7. Payment failed', 'Says they were not charged, one way forward.', f3, true)}
      ${Screen('8. Not on sale', 'If the artist stops selling, the link says so plainly.', f4, true)}
      ${Screen('9. Loading', 'Grey shapes of the real card, never a spinner.', f5, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('10. The buy page, email typed', 'The same card, kept to a readable width in the middle.', d1)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> songs and their MP3s already live on project pages, and the Paystack split to a bank already runs for curator pitches and creative jobs, so both are reused.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> the ₦8 card fee on a ₦500 song uses Paystack's 1.5% local rate. Cards from outside Nigeria cost more, so the real fee is worked out at checkout.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> <a class="underline" href="https://bandcamp.com/artists">Bandcamp</a> (artist sets the price, buy then download), <a class="underline" href="https://thenativemag.com/selar/">Selar</a> (naira sales, 4% + ₦50, so 0% is a real edge), <a class="underline" href="https://www.pulse.ng/story/should-more-nigerian-artists-join-mi-abaga-in-directly-selling-their-songs-to-fans-2025080414380873456">MI Abaga on EVEN</a>, and <a class="underline" href="https://www.shopify.com/enterprise/blog/guest-checkout">Shopify on guest checkout</a> (ask only what the sale needs).</li>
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
