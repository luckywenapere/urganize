// Builds docs/mocks/marketplace/mock.html (Crew, issue 1546)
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

// ---------- Crew (v4): people, not products, cut to what we really have ----------
// One job: find who can do the next thing on your rollout, see proof, ask them.
// Built from the facts of 18 Dec 2026: 0 outside people listed, 5 curators with 19 playlists,
// 1 distribution partner, 0 delivered-work records. Names and faces are stand-ins.

const FACE = (f) => `__FACE_${f}__`;

// Who is on the list today, in the shapes we really have: curators, a few people, our partner.
const PEOPLE = [
  { kind: 'curator', face: 'women-16', name: 'Ada Bello', role: 'Playlist curator', sub: '3 playlists' },
  { kind: 'curator', face: 'men-53', name: 'Tunde Ade', role: 'Playlist curator', sub: '2 playlists' },
  { kind: 'person', face: 'women-36', name: 'Ifeoma Kalu', role: 'Cover art', sub: 'Lagos' },
  { kind: 'person', face: 'men-49', name: 'Seun Adeyemi', role: 'PR', sub: 'Lagos' },
];

const Card = (p) => `<div class="glass-card flex flex-col overflow-hidden rounded-xl">
  <div class="aspect-square w-full overflow-hidden bg-muted"><img src="${FACE(p.face)}" alt="" class="h-full w-full object-cover"></div>
  <div class="flex flex-col gap-1 p-3">
    <div class="truncate text-[15px] font-semibold">${p.name}</div>
    <div class="truncate text-[13px] text-muted-foreground">${p.role}</div>
  </div>
</div>`;
// The partner is a company: a logo tile in the same card shape, so the grid stays even.
const PartnerCard = () => `<div class="glass-card flex flex-col overflow-hidden rounded-xl">
  <div class="grid aspect-square w-full place-items-center bg-foreground text-[28px] font-bold text-background">TR</div>
  <div class="flex flex-col gap-1 p-3"><div class="truncate text-[15px] font-semibold">Therealmusic Distro</div><div class="truncate text-[13px] text-muted-foreground">Distribution</div></div>
</div>`;

const Title = (compact) => `<div class="flex flex-col gap-1 ${compact ? 'pt-2' : ''}">
    <h1 class="font-display text-[28px] leading-tight">Crew</h1>
    <p class="text-[15px] text-muted-foreground">The people who make rollouts happen.</p>
  </div>`;

// Only roles that have someone in them.
const ROLES = ['All', 'Playlists', 'Cover art', 'PR', 'Distribution'];
const Chips = (active = 'All') => `<div class="-mx-4 flex gap-2 overflow-hidden px-4">${ROLES.map((c) => `<span class="inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold ${c === active ? 'bg-foreground text-background' : 'border border-foreground/15 text-muted-foreground'}">${c}</span>`).join('')}</div>`;

const Needs = () => `<div class="glass-card flex items-center gap-3 rounded-xl px-4 py-3">
    <div class="flex -space-x-2">${['women-16', 'men-53'].map((f) => `<img src="${FACE(f)}" alt="" class="h-9 w-9 rounded-full border-2 border-background object-cover">`).join('')}</div>
    <div class="min-w-0 flex-1"><div class="text-[15px] font-semibold leading-snug">Midnight EP needs playlist pitches</div><div class="text-[13px] text-muted-foreground">Due Dec 21. 2 curators fit.</div></div>
  </div>`;
// When nobody on the list fits, the card asks for help instead of showing nothing.
const NeedsNobody = () => `<div class="glass-card flex flex-col gap-3 rounded-xl px-4 py-3">
    <div><div class="text-[15px] font-semibold leading-snug">Midnight EP needs a master engineer</div><div class="text-[13px] text-muted-foreground">Due Dec 21. Nobody here does this yet.</div></div>
    <div>${Button('Invite one you trust', { v: 'outline', s: 'sm' })}</div>
  </div>`;

// The way the list grows: two plain lines at the foot.
const Join = () => `<div class="flex flex-col gap-1 py-2 text-center text-[13px] text-muted-foreground">
    <div>Do this work? <span class="font-semibold text-primary underline underline-offset-4">Add yourself</span></div>
    <div>Know someone good? <span class="font-semibold text-primary underline underline-offset-4">Invite them</span></div>
  </div>`;

const Grid = () => `<div class="grid grid-cols-2 gap-3">${PEOPLE.map(Card).join('')}${PartnerCard()}</div>`;
const Home = () => `${Title(true)}${Chips()}${Needs()}${Grid()}${Join()}`;

const Back = (label) => `<div class="flex items-center gap-3 pt-2"><span class="grid h-9 w-9 place-items-center rounded-full bg-card/60">${ic('arrow-left', 'size-4')}</span><span class="text-[13px] text-muted-foreground">${label}</span></div>`;
const Head = (p, line) => `<div class="flex items-center gap-4">
    <img src="${FACE(p.face)}" alt="" class="h-20 w-20 rounded-full object-cover">
    <div class="min-w-0"><h2 class="font-display truncate text-[22px] leading-tight">${p.name}</h2><div class="text-[15px] text-muted-foreground">${line}</div></div>
  </div>`;
const Link = (icon, label) => `<span class="inline-flex h-9 items-center gap-2 rounded-full border border-foreground/15 px-3 text-[13px] font-semibold">${ic(icon, 'size-4')}${label}</span>`;

// A person: who they are, About and their links as proof, then one ask for this rollout.
const Person = (p, { sent = false } = {}) => `${Back('Crew')}
  ${Head(p, `${p.role} · ${p.sub}`)}
  <section class="glass-card flex flex-col gap-3 rounded-xl p-4">
    <div class="text-[15px] font-semibold">About</div>
    <p class="text-[15px] leading-relaxed text-muted-foreground">I design cover art and visuals for afrobeats and alté artists. Did the art for Lagos Nights and Sunday Mood.</p>
    <div class="flex flex-wrap gap-2">${Link('instagram', 'Instagram')}${Link('link', 'Past work')}</div>
  </section>
  ${sent
    ? `<div class="glass-card flex items-center gap-3 rounded-xl px-4 py-3">${ic('check', 'size-5 text-primary')}<div><div class="text-[15px] font-semibold">Request sent</div><div class="text-[13px] text-muted-foreground">Ifeoma replies here. It shows on Midnight EP too.</div></div></div>`
    : `<div class="flex flex-col gap-2"><div class="text-[13px] text-muted-foreground">For Midnight EP</div>${Button('Ask ' + p.name.split(' ')[0], { cls: 'w-full' })}</div>`}`;

// A curator: their playlists are the proof. The button opens Pitch for this rollout.
const PLAYLISTS = [
  ['Afro Fresh Picks', 'Afrobeats', '12,400'],
  ['Alté Sundays', 'Alté, R&B', '4,100'],
  ['Naija Hits Now', 'Afrobeats, Amapiano', '1,900'],
];
const Curator = (p) => `${Back('Crew')}
  ${Head(p, `${p.role} · ${p.sub}`)}
  <section class="glass-card flex flex-col rounded-xl px-4 py-1">
    ${PLAYLISTS.map(([n, g, f], i) => `<div class="flex items-center justify-between gap-3 py-3 ${i ? 'border-t border-foreground/10' : ''}"><div class="min-w-0"><div class="truncate text-[15px] font-semibold">${n}</div><div class="truncate text-[13px] text-muted-foreground">${g}</div></div><div class="shrink-0 text-[13px] tabular-nums text-muted-foreground">${f} followers</div></div>`).join('')}
  </section>
  <div class="flex flex-col gap-2"><div class="text-[13px] text-muted-foreground">For Midnight EP</div>${Button('Pitch to ' + p.name.split(' ')[0], { cls: 'w-full' })}</div>`;

const Partner = () => `${Back('Crew')}
  <div class="flex items-center gap-4"><span class="grid h-20 w-20 place-items-center rounded-2xl bg-foreground text-[20px] font-bold text-background">TR</span>
    <div><h2 class="font-display text-[22px] leading-tight">Therealmusic Distro</h2><div class="text-[15px] text-muted-foreground">Our distribution partner</div></div></div>
  <section class="glass-card flex flex-col gap-3 rounded-xl p-4">
    <p class="text-[15px] leading-relaxed text-muted-foreground">Your songs in the major stores. ₦2,000 a single, ₦7,000 an EP.</p>
  </section>
  <div class="flex flex-col gap-2"><div class="text-[13px] text-muted-foreground">For Midnight EP</div>${Button('Go to distribution', { cls: 'w-full' })}</div>`;

const Empty = () => `${Title(true)}${Chips()}${NeedsNobody()}${Grid()}`;

const Bar = (w, h = 12) => `<div class="rounded-full bg-foreground/10" style="width:${w};height:${h}px"></div>`;
const SkelCard = () => `<div class="glass-card flex flex-col overflow-hidden rounded-xl"><div class="aspect-square w-full bg-foreground/10"></div><div class="flex flex-col gap-2 p-3">${Bar('70%')}${Bar('45%', 10)}</div></div>`;
const Loading = () => `<div class="flex flex-col gap-2 pt-2">${Bar('35%', 24)}${Bar('80%')}</div><div class="flex gap-2">${Bar('48px', 36)}${Bar('90px', 36)}${Bar('84px', 36)}</div><div class="h-[64px] rounded-xl bg-foreground/10"></div><div class="grid grid-cols-2 gap-3">${SkelCard()}${SkelCard()}</div>`;

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-3 overflow-hidden px-4 pb-4 *:shrink-0">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.co/dashboard/crew</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

const s1 = Phone(Home());
const s2 = Phone(Curator(PEOPLE[0]));
const s3 = Phone(Person(PEOPLE[2]));
const s4 = Phone(Person(PEOPLE[2], { sent: true }));
const s5 = Phone(Partner());
const s6 = Phone(Empty());
const s7 = Phone(Loading());
const s8 = Desktop(`<div class="mx-auto flex max-w-[960px] flex-col gap-4 px-6 py-8">${Title(false)}${Chips()}<div class="max-w-[560px]">${Needs()}</div><div class="grid grid-cols-5 gap-4">${PEOPLE.map(Card).join('')}${PartnerCard()}</div>${Join()}</div>`);

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const META = { tag: 'Mock v4 · 18 Dec 2026 · issue #1546', title: 'Crew, cut to what we really have', lead: 'v3 was drawn for people we do not have yet. Today the list is 5 playlist curators, our distribution partner and a few people. This version shows them well and asks for more. Faces, names and playlists are stand-ins.' };
const NAMES = [];
const changes = [
  ['Cut: search', 'With about 8 entries it is an empty box. It comes back at 30 people.'],
  ['Cut: Open to work', 'Only people open to work are listed, so the badge said nothing.'],
  ['Role chips only where someone is', 'Today: Playlists, Cover art, PR, Distribution. A role with nobody in it does not show.'],
  ['New: a curator page', 'Curators are most of what we have. Their playlists are the proof, and the button opens Pitch for that rollout.'],
  ['New: About and links', 'A person&#39;s bio and links are the proof today. Worked on rollouts shows only once it is true.'],
  ['New: a way to join', 'Two lines at the foot: Add yourself, and Invite them. When nobody fits what your rollout needs, the top card asks you to invite one.'],
];
const asks = [
  ['Yes or no on v4.', 'If yes, I change the built page to match, then push and merge after the laptop restart.'],
  ['The test before launch:', 'you or Chidera ask 10 people we know to add themselves with a photo. If 6 or more do in a week, launch Crew. If fewer, launch it as curators and distribution only.'],
];
const measured = [
  ['Measured, 18 Dec 2026', 'Listed people: 2, both our team. Outside people: 0. Curators: 5, with 19 playlists. Delivered-work records: 0. Work requests ever sent: 2. Profiles hold name, roles, city, bio, links and photo.'],
  ['Assumed', 'That people will add themselves when asked. The 10-person test checks it.'],
  ['Research', 'SoundBetter and AirGigs lead with the person and their proof (<a class="underline" href="https://soundbetter.com/about">SoundBetter</a>, <a class="underline" href="https://airgigs.com/about">AirGigs</a>).'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Crew mock</title>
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
      ${Screen('1. Crew', 'What your rollout needs, the people and curators who fit, and two lines to join.', s1, true)}
      ${Screen('2. A curator', 'Their playlists are the proof. Pitch opens your rollout&#39;s Pitch tab with only their playlists.', s2, true)}
      ${Screen('3. A person', 'About and links as proof, then one ask for this rollout.', s3, true)}
      ${Screen('4. After asking', 'One line: she replies here, and it shows on the rollout.', s4, true)}
      ${Screen('5. Distribution partner', 'Go to distribution opens your Distribute page.', s5, true)}
      ${Screen('6. Nobody fits yet', 'The top card asks you to invite one instead of going empty.', s6, true)}
      ${Screen('7. Loading', 'Grey shapes of the real cards.', s7, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('8. Crew', 'Everyone on one row.', s8)}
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
let page = html;
for (const f of fs.readdirSync(path.join(IMG, 'faces')).filter((f) => f.endsWith('.jpg'))) page = page.split('__FACE_' + f.replace('.jpg', '') + '__').join(uri('faces/' + f, 'image/jpeg'));
fs.writeFileSync(OUT, page.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
