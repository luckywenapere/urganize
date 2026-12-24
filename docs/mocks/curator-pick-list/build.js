// Builds docs/mocks/curator-pick-list/mock.html: the Pitch tab's pick list with
// each curator once and their playlists under them (issue 1736).
// Started from docs/mocks/rollout-header/build.js.
//
// Setup once: in a folder OUTSIDE the pnpm workspace,
// `npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0`, and save Google's DM Sans
// (latin, 400 to 700) there as dmsans.woff2 so the mock has the right font offline. Then
// MOCK_DEPS=<that folder> node build.js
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


const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// ---------- the list as it is live on 24 Dec 2026: 18 playlists, 5 people ----------
const CURATORS = [
  ['OP', 'Olumayowa Pakman Adeyemi', ['Club Mix | Dj PartyMix | Party Songs', 'Dance Trip - Home Office', 'Mix & Mingle - Complex', 'Home Office - Complex', 'New Trending Afrobeats 2026 | New Music Friday | Latest Songs Naija', 'New Music Friday Naija | Trending Nigerian Afrobeats Hits', '#VxN : SPOTLIGHT', 'Afro-Fusion Top 100 - The best new sounds around, 2026.', 'Afrobeats Essential 2026 - Viral Songs 2026', 'ALTE Vibes Nigeria - Discover the latest Alternative music 2026']],
  ['BR', 'BLVK RADIODAILY', ['BLVK RADIODAILY', 'New music Friday: Blvkboy Afrobeats']],
  ['SS', 'Soundwave Spotlight', ['SOUNDWAVE SPOTLIGHT PLAYLIST']],
  ['SU', 'SoundRise Uncovered', ['Uncovered RnB', 'Uncovered Rap', 'Uncovered afrobeats', 'New Music Friday']],
  ['LC', 'Loud Culture', ['Midnight Motion']],
];
const Box = () => `<span class="box grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] border-input">${ic('check', 'size-3.5')}</span>`;
const Face = (i) => `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-[13px] font-semibold">${i}</span>`;
const tick = (on) => `type="button" role="checkbox" aria-checked="${on}" data-tick`;

// One curator. One playlist: the row itself is the tick. More: the row opens.
// There is no "tick all": a drop can have 10 pitches waiting, and one curator has 10 playlists.
function Curator([initials, name, lists], { open = false, on = [] } = {}, px = 'px-4') {
  const text = (sub, attr = '') => `<span class="min-w-0 flex-1"><span class="block text-[15px] font-medium leading-snug">${name}</span><span ${attr} class="block text-[13px] leading-snug text-muted-foreground">${sub}</span></span>`;
  if (lists.length === 1) {
    return `<li data-curator><button ${tick(on.includes(0))} class="press flex min-h-16 w-full items-center gap-3 ${px} py-3 text-left">${Face(initials)}${text(`${lists[0]} · Free`)}${Box()}</button></li>`;
  }
  const label = on.length ? `${on.length} of ${lists.length} picked` : `${lists.length} playlists · Free`;
  return `<li data-curator data-total="${lists.length}"><button type="button" data-open aria-expanded="${open}" class="press flex min-h-16 w-full items-center gap-3 ${px} py-3 text-left">${Face(initials)}${text(label, `data-count`)}<span class="grid h-5 w-5 place-items-center">${ic('chevron-right', 'chev size-4')}</span></button>
    <ul class="pb-2 ${open ? '' : 'hidden'}">${lists.map((p, i) => `<li><button ${tick(on.includes(i))} class="press flex min-h-11 w-full items-center gap-3 ${px} py-2 text-left"><span class="w-10 shrink-0"></span><span class="min-w-0 flex-1 text-[15px] leading-snug">${p}</span>${Box()}</button></li>`).join('')}</ul></li>`;
}
const List = (states = {}, px) => `<ul class="divide-y divide-border">${CURATORS.map((c, i) => Curator(c, states[i], px)).join('')}</ul>`;

const SUB = 'Pick curators and send your song. Their answers land in Sent.';
const Segments = (active) => `<div class="grid h-10 shrink-0 grid-cols-4 gap-0.5 rounded-lg bg-card p-0.5 text-[13px]">${['Spotify', 'Apple Music', 'Audiomack', 'YouTube'].map((p) => `<span class="grid place-items-center rounded-md ${p === active ? 'bg-foreground/15 font-semibold' : 'text-muted-foreground'}">${p}</span>`).join('')}</div>`;
const SendBar = (hidden) => `<div data-bar class="glass-strong absolute inset-x-0 bottom-0 flex flex-col gap-2 border-t border-border px-4 pb-[88px] pt-3 ${hidden ? 'hidden' : ''}">
  <button class="press h-12 w-full rounded-full bg-primary text-[15px] font-semibold text-primary-foreground" data-send></button>
  <p class="text-center text-[13px] text-muted-foreground" data-to></p></div>`;

function Phone(content, bar = '') {
  return `<div data-frame class="relative flex h-[800px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="flex h-12 shrink-0 items-center gap-3 bg-background px-4">${ic('chevron-left', 'size-5')}<span class="min-w-0 flex-1 truncate text-[20px] font-bold tracking-[-0.02em]">Danfo at Midnight</span>${ic('message-square-text', 'size-5')}${ic('menu', 'size-5')}</div>
    <div class="scroll flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-[192px] pt-6">${content}</div>${bar}
    <div class="absolute inset-x-4 bottom-4 flex h-14 items-center gap-3 rounded-full border border-border bg-card px-5 text-[15px] text-muted-foreground shadow-sm"><span class="flex-1">Ask Chappi</span>${ic('mic', 'size-4')}${ic('arrow-up', 'size-4')}</div>
  </div>`;
}
const Title = `<div><h3 class="text-[20px] font-bold leading-tight tracking-[-0.02em]">Send to curators</h3><p class="mt-1 text-[13px] text-muted-foreground">${SUB}</p></div>`;
const PhoneList = (states, hidden) => Phone(`${Title}${Segments('Spotify')}<section class="glass-card shrink-0 overflow-hidden rounded-xl">${List(states)}</section>`, SendBar(hidden));
const p1 = PhoneList({}, true);
const p2 = PhoneList({ 0: { open: true, on: [0, 5] } }, false);
const p3 = PhoneList({ 0: { on: [0, 5] }, 2: { on: [0] } }, false);
const sk = (c) => `<span class="block rounded bg-foreground/10 ${c}"></span>`;
const skRow = (a, b) => `<div class="flex min-h-16 items-center gap-3 px-4 py-3">${sk('h-10 w-10 !rounded-full')}<span class="flex flex-1 flex-col gap-2">${sk('h-3.5 ' + a)}${sk('h-3 ' + b)}</span>${sk('h-5 w-5')}</div>`;
const p4 = Phone(`${Title}${Segments('Spotify')}<section class="glass-card shrink-0 divide-y divide-border overflow-hidden rounded-xl">${skRow('w-44', 'w-20')}${skRow('w-36', 'w-16')}${skRow('w-40', 'w-44')}${skRow('w-40', 'w-20')}${skRow('w-24', 'w-28')}</section>`);

// ---------- computer ----------
const Pills = `<div class="flex gap-2 px-6 pb-3 pt-4">${['Spotify', 'Apple Music', 'Audiomack', 'YouTube'].map((p, i) => `<span class="inline-flex h-8 items-center rounded-full px-3 text-[13px] ${i ? 'border border-input text-muted-foreground' : 'bg-primary font-semibold text-primary-foreground'}">${p}</span>`).join('')}</div>`;
const Tab = (icon, t, on) => `<span class="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[15px] ${on ? 'bg-muted' : ''}">${ic(icon)}${t}</span>`;
const Desk = `<div data-frame class="wp overflow-hidden rounded-2xl text-foreground shadow-2xl ring-1 ring-black/10">
  <div class="glass-bar flex h-14 items-center gap-6 px-8 text-[15px]">${Logo()}<span class="mx-auto flex items-center gap-6"><b class="font-semibold">Home</b><span>Ask Chappi</span><span>Crew</span></span><span class="grid h-9 w-9 place-items-center rounded-full bg-primary text-[13px] font-semibold text-primary-foreground">OY</span></div>
  <div class="flex flex-col gap-6 px-8 pb-12 pt-6">
    <div class="flex items-center gap-3 text-[15px]"><span>Home</span>${ic('chevron-right')}<b class="font-semibold">Danfo at Midnight</b><span class="text-muted-foreground">Kanmi Gold</span><span class="ml-auto text-muted-foreground">10 of 69 done</span></div>
    <div class="-mt-2 flex gap-1">${Tab('list-checks', 'Plan')}${Tab('globe', 'Distribute')}${Tab('radio', 'Pitch', true)}</div>
    <div class="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
      <div class="flex flex-col gap-4"><div><h3 class="text-[32px] font-bold leading-tight tracking-[-0.02em]">Send it to curators</h3><p class="mt-1 text-[15px] text-muted-foreground">${SUB}</p></div>
        <section class="glass-card overflow-hidden rounded-xl">${Pills}<div class="border-t border-border">${List({ 1: { open: true, on: [0, 1] }, 2: { on: [0] } }, 'px-6')}</div></section></div>
      <aside class="rounded-xl bg-[#1d2a21] p-6 text-[#f5f0e6]"><p class="text-[13px] opacity-75">Your pitch</p><p class="mt-1 text-[20px] font-bold tracking-[-0.02em]" data-head></p>
        <div class="mt-4 flex flex-col gap-2 text-[15px]" data-lines></div>
        <div class="mt-4 flex justify-between border-t border-white/15 pt-4 text-[15px]"><span class="opacity-75">You have</span><b class="font-semibold">4,736 credits</b></div>
        <button class="press mt-4 h-11 w-full rounded-full bg-[#f5f0e6] text-[15px] font-semibold text-[#1d2a21] disabled:opacity-45" data-send></button></aside>
    </div>
  </div>
</div>`;

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[64px] max-w-[375px]' : ''}"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;
const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['18 rows become 5', 'One row for each curator. The first person no longer fills the whole screen with their 10 playlists.'],
  ['Tap a curator to see their playlists', 'Tick the ones you want. A curator with one playlist is ticked right away, no extra tap.'],
  ['You always see what you picked', 'Close a curator and the row says "2 of 10 picked".'],
  ['The count is honest', 'Three playlists from one person say "3 pitches to 1 curator". Today the card calls that "3 curators picked".'],
];
const P = 'text-zinc-600 dark:text-zinc-400', H = 'text-zinc-900 dark:text-zinc-50';
const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Curator pick list mock</title>
<style>
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 245 240 230;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 26 22 17;
  --warn: 138 90 0; --danger: 150 26 26;
  --glass: rgb(255 255 255 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 242 242 240;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
.sk { background: rgb(var(--card) / 0.55); }
.chev { transition: transform 150ms ease-out; } [aria-expanded="true"] .chev { transform: rotate(90deg); }
[aria-checked="true"] .box { background: rgb(var(--primary)); border-color: rgb(var(--primary)); color: rgb(var(--primary-foreground)); } [aria-checked="false"] .box svg { opacity: 0; }
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.97); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; font-variant-numeric: tabular-nums; }

.glass-strong { background: rgb(var(--background) / 0.9); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
.scroll { scrollbar-width: none; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-[13px] font-semibold ${P}">Mock v1 · 24 Dec 2026 · issue #1736</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800"><button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button><button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button></div>
    </div>
    <h2 class="mt-4 text-[32px] font-bold leading-tight tracking-[-0.02em] ${H}">Each curator once, with their playlists under them</h2>
    <p class="mt-4 max-w-[65ch] text-[15px] leading-relaxed ${P}">The names are the real list on Danfo at Midnight today. You can click every row and tick box here.</p>
    <div class="mt-8 grid gap-4 sm:grid-cols-2">${changes.map(([t, d]) => `<div class="${box}"><div class="text-[15px] font-semibold ${H}">${t}</div><div class="mt-1 text-[13px] leading-relaxed ${P}">${d}</div></div>`).join('')}</div>
  </header>
  <section class="mx-auto mt-16 max-w-[1660px]"><h2 class="mb-6 text-center text-[20px] font-semibold ${H}">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Nothing picked', 'All five curators fit on one screen.', p1, true)}
      ${Screen('2. A curator opened', 'Full playlist names, one tick each. The send button shows once something is picked.', p2, true)}
      ${Screen('3. Closed again', 'The row keeps the count.', p3, true)}
      ${Screen('4. Loading', 'Grey shapes of the same five rows.', p4, true)}
    </div></section>
  <section class="mx-auto mt-20 max-w-[1040px]">${Screen('5. On a computer', 'Same list. The dark card has one line for each curator.', Desk)}</section>
  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[20px] font-semibold ${H}">What I need from you</h2>
    <div class="mt-4 ${box} text-[15px] ${P}"><b class="${H}">Yes or no on this mock.</b> If yes, I build the list, the count wording and the loading screen together, for phone and computer.</div>
    <h2 class="mt-12 text-[20px] font-semibold ${H}">Left out on purpose</h2>
    <p class="mt-4 text-[15px] leading-relaxed ${P}">There is no "tick all" for a curator. A drop can have 10 pitches waiting at a time, so one tap on a curator with 10 playlists would use all of them on one person.</p>
    <h2 class="mt-12 text-[20px] font-semibold ${H}">Measured vs assumed</h2>
    <ul class="mt-4 flex flex-col gap-2 text-[15px] ${P}">
      <li><b class="${H}">Measured:</b> the live Spotify list on 24 Dec 2026: 18 rows, 5 curators, 10 rows for the first one, about 1,200 pixels tall on a phone.</li>
      <li><b class="${H}">Assumed:</b> that people choose the person first, then the playlist. We have no numbers on that.</li>
      <li><b class="${H}">Not changed:</b> what gets sent, prices, the song and note boxes, and the empty message for a platform with nobody. If a curator's playlists have different prices, each playlist shows its own.</li>
      <li><b class="${H}">Research:</b> <a class="underline" href="https://www.nngroup.com/articles/checkboxes-design-guidelines/">Nielsen Norman Group</a> on tick boxes nested under a parent, and <a class="underline" href="https://design.visa.com/components/checkbox/usage/">Visa's design system</a> on the arrow for closed rows, kept away from tick boxes.</li>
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
(function(){
  var n=function(c,w){return c+' '+w+(c===1?'':'s')};
  function paint(f){
    var picks=[];
    f.querySelectorAll('[data-curator]').forEach(function(c){
      var on=c.querySelectorAll('[aria-checked="true"]').length,t=+c.getAttribute('data-total')||0,l=c.querySelector('[data-count]');
      if(l){l.textContent=on?on+' of '+t+' picked':t+' playlists · Free';l.style.fontWeight=on?600:400}
      if(on)picks.push([c.querySelector('.font-medium').textContent,on]);
    });
    var total=picks.reduce(function(a,p){return a+p[1]},0),to=n(total,'pitch').replace('pitchs','pitches')+' to '+n(picks.length,'curator');
    f.querySelectorAll('[data-send]').forEach(function(b){b.textContent=total?'Send '+n(total,'pitch').replace('pitchs','pitches'):'Send to curators';b.disabled=!total});
    var bar=f.querySelector('[data-bar]');if(bar)bar.classList.toggle('hidden',!total);
    var x=f.querySelector('[data-to]');if(x)x.textContent='To '+n(picks.length,'curator')+' · Free';
    var h=f.querySelector('[data-head]');if(h)h.textContent=total?to:'No curators picked';
    var d=f.querySelector('[data-lines]');if(d){d.textContent='';picks.forEach(function(p){var r=document.createElement('div');r.className='flex justify-between gap-3';var a=document.createElement('span');a.className='truncate';a.textContent=p[0]+(p[1]>1?' · '+p[1]:'');var b=document.createElement('b');b.className='font-semibold';b.textContent='Free';r.append(a,b);d.append(r)})}
  }
  document.querySelectorAll('[data-frame]').forEach(function(f){
    f.addEventListener('click',function(e){
      var o=e.target.closest('[data-open]'),t=e.target.closest('[data-tick]');
      if(o){var x=o.getAttribute('aria-expanded')!=='true';o.setAttribute('aria-expanded',x);o.nextElementSibling.classList.toggle('hidden',!x)}
      if(t){t.setAttribute('aria-checked',t.getAttribute('aria-checked')!=='true');paint(f)}
    });paint(f);
  });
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
const wp = `<style>@font-face{font-family:'DM Sans';font-weight:400 700;src:url('data:font/woff2;base64,${fs.readFileSync(path.join(DEPS, 'dmsans.woff2')).toString('base64')}') format('woff2')}.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');

