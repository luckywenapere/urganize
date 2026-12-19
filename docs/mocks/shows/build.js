// Builds docs/mocks/shows/mock.html (Shows rebuild, issue 1623)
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

// ---------- Shows rebuild (issue 1623) ----------
// Home card: four things. A title, this week's step, Chappi's tip, one Done button.
function ShowCard({ compact = false, done = false } = {}) {
  const pad = compact ? 'p-5' : 'p-6';
  if (done) {
    return `<section class="glass-card flex flex-col gap-4 rounded-xl ${pad}">
    <div class="flex flex-col gap-1">
      <div class="text-[13px] text-muted-foreground">Next show · Sat 20 Dec</div>
      <h3 class="font-display text-[22px] leading-tight">Hard Rock, Lagos</h3>
    </div>
    <p class="text-[15px] leading-relaxed">Set list sent. Next: soundcheck on Friday at 4pm.</p>
  </section>`;
  }
  return `<section class="glass-card flex flex-col gap-4 rounded-xl ${pad}">
    <div class="flex flex-col gap-1">
      <div class="text-[13px] text-muted-foreground">Next show · Sat 20 Dec</div>
      <h3 class="font-display text-[22px] leading-tight">Hard Rock, Lagos</h3>
    </div>
    <p class="text-[15px] leading-relaxed">This week: send your set list to the DJ by Thursday.</p>
    <p class="text-[15px] leading-relaxed text-muted-foreground">Chappi: this crowd doesn't know you yet. Open with your biggest song, not your newest.</p>
    <div>${Button('Done', { cls: compact ? 'w-full' : '' })}</div>
  </section>`;
}

const SkeletonCard = () => `<section class="glass-card flex flex-col gap-4 rounded-xl p-5">
  <div class="flex flex-col gap-2"><div class="h-3 w-32 rounded bg-foreground/10"></div><div class="h-6 w-44 rounded bg-foreground/15"></div></div>
  <div class="h-4 w-full rounded bg-foreground/10"></div><div class="h-4 w-4/5 rounded bg-foreground/10"></div>
  <div class="h-11 w-full rounded-full bg-foreground/10"></div>
</section>`;

const HomeTop = () => `<div class="pt-3"><div class="text-[13px] text-muted-foreground">Good evening, Dorian</div><div class="font-display text-[24px] leading-tight">Home</div></div>`;
const Ghost = (h) => `<div class="glass-card rounded-xl" style="height:${h}px"></div>`;

// Show project page. Stage bars, this week, the plan (three steps, the rest one tap away), Ask Chappi.
const stages = ['Booked', 'Prep', 'Show day', 'Debrief'];
const StageBars = (at) => `<div class="flex flex-col gap-2">
  <div class="grid grid-cols-4 gap-1.5">${stages.map((_, i) => `<div class="h-1.5 rounded-full ${i <= at ? 'bg-primary' : 'bg-foreground/15'}"></div>`).join('')}</div>
  <div class="grid grid-cols-4 gap-1.5 text-[12px]">${stages.map((s, i) => `<div class="${i === at ? 'font-semibold' : 'text-muted-foreground'}">${s}</div>`).join('')}</div>
</div>`;

const PlanRow = (date, text, state) => `<div class="flex items-center gap-3 py-2">
  <span class="w-14 shrink-0 text-[13px] tabular-nums text-muted-foreground">${date}</span>
  <span class="flex-1 text-[15px] ${state === 'done' ? 'text-muted-foreground line-through' : ''}">${text}</span>
  ${state === 'now' ? '<span class="rounded-full bg-primary/15 px-2 py-0.5 text-[12px] font-semibold text-primary">This week</span>' : ''}
</div>`;

function ShowPage({ compact = true } = {}) {
  return `<div class="flex items-center gap-3 ${compact ? 'pt-3' : ''}">
    <span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span>
    <div class="min-w-0"><div class="text-[13px] text-muted-foreground">Dorian · Show</div><div class="font-display text-[20px] leading-tight">Hard Rock, Lagos</div></div>
  </div>
  <section class="glass-card flex flex-col gap-4 rounded-xl p-5">
    <div class="text-[15px]">Sat 20 Dec · 9pm · 30 min support slot</div>
    ${StageBars(1)}
  </section>
  <section class="glass-card flex flex-col gap-1 rounded-xl p-5">
    <h3 class="font-display mb-1 text-[17px]">Your prep</h3>
    ${PlanRow('8 Dec', 'Pick your seven songs, mark two to cut', 'done')}
    ${PlanRow('18 Dec', 'Send your set list to the DJ', 'now')}
    ${PlanRow('19 Dec', 'Soundcheck at 4pm', '')}
    <div class="pt-2">${Button('See all 6 steps', { v: 'link', s: 'link' })}</div>
  </section>
  ${compact ? `<div>${Button("Ask Chappi about this show", { v: "outline", cls: "w-full" })}</div>` : ""}`;
}

// Chat: the one-tap check, then the first show question.
const UserMsg = (t) => `<div class="ml-auto max-w-[80%] rounded-2xl bg-primary px-4 py-2.5 text-[15px] text-primary-foreground">${t}</div>`;
const BotMsg = (t) => `<div class="max-w-[90%] text-[15px] leading-relaxed">${t}</div>`;
const Pills = (items) => `<div class="flex flex-wrap justify-end gap-2">${items.map((t, i) => `<button class="inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${i === 0 ? 'border-primary bg-primary/10' : 'border-foreground/15'}">${t}</button>`).join('')}</div>`;
const ChatTop = () => `<div class="flex items-center gap-3 pt-3"><span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span><div class="font-display text-[20px]">Chappi</div></div>`;
const Composer = () => `<div class="mt-auto">${Input('', 'Message Chappi')}</div>`;

const chatCheck = `${ChatTop()}<div class="flex flex-col gap-4 pt-2">
  ${UserMsg('We are playing Hard Rock on the 20th, 30 minutes before the headliner')}
  ${BotMsg('Add Hard Rock, Sat 20 Dec, to your shows?')}
  ${Pills(['Yes', 'Not yet'])}
</div>${Composer()}`;

const chatQuestion = `${ChatTop()}<div class="flex flex-col gap-4 pt-2">
  ${BotMsg('Added. Four quick questions so I can plan your prep. Who will the crowd be?')}
  ${Pills(['Your fans', 'Mixed', 'New to you'])}
</div>${Composer()}`;

// Debrief, the morning after. Three questions, the last two optional, one Done.
const Debrief = `<section class="glass-card flex flex-col gap-5 rounded-xl p-5">
  <div class="flex flex-col gap-1"><div class="text-[13px] text-muted-foreground">Last night</div><h3 class="font-display text-[22px] leading-tight">How did Hard Rock go?</h3></div>
  <div class="grid grid-cols-3 gap-2">${['Great', 'Okay', 'Flat'].map((t, i) => `<button class="h-11 rounded-full border text-sm font-semibold ${i === 0 ? 'border-primary bg-primary/10' : 'border-foreground/15'}">${t}</button>`).join('')}</div>
  <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">What worked best?</label>${Input('The call-and-response', 'Optional')}</div>
  <div class="flex flex-col gap-2"><label class="text-[15px] font-medium">What would you change next time?</label>${Input('', 'Optional')}</div>
  <div>${Button('Done', { cls: 'w-full' })}</div>
</section>`;

const EmptyShows = `<section class="glass-card flex flex-col gap-4 rounded-xl p-5">
  <h3 class="font-display text-[20px] leading-tight">No shows yet</h3>
  <p class="text-[15px] leading-relaxed text-muted-foreground">Add a show and Chappi plans your prep for it, week by week.</p>
  <div>${Button('Add a show', { cls: 'w-full' })}</div>
</section>`;
const ArtistTop = () => `<div class="flex items-center gap-3 pt-3"><span class="grid h-9 w-9 place-items-center rounded-full bg-card/50">${ic('arrow-left', 'size-4')}</span><div class="font-display text-[20px]">Dorian · Shows</div></div>`;

function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex flex-1 flex-col gap-4 overflow-hidden px-4 pb-4">${content}</div>
  </div>`;
}
function Desktop(inner) {
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.co</span></div>
    <div class="glass-bar flex items-center border-b border-border px-6 py-3">${Logo()}</div>
    ${inner}
  </div>`;
}

const s1 = Phone(`${HomeTop()}${ShowCard({ compact: true })}${Ghost(150)}${Ghost(150)}`);
const s2 = Phone(`${HomeTop()}${ShowCard({ compact: true, done: true })}${Ghost(150)}${Ghost(150)}`);
const s3 = Phone(`${HomeTop()}${SkeletonCard()}${Ghost(150)}`);
const s4 = Phone(chatCheck);
const s5 = Phone(chatQuestion);
const s6 = Phone(ShowPage());
const s7 = Phone(`<div class="pt-3"></div>${Debrief}`);
const s8 = Phone(`${ArtistTop()}${EmptyShows}`);

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[52px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;
const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ["One card on Home", "The next show, this week's step, one tip from Chappi and Done. Nothing else."],
  ["Chappi checks first", "Say a show in chat and Chappi asks once: Add it? One tap, then four quick questions."],
  ["A show is a project", "Its own page with four stages, the prep plan dated back from the show, and its own Chappi chat."],
  ["A debrief the morning after", "Three questions. What they would change comes back before the next show."],
];
const asks = [
  ["Yes or no on this mock.", "If yes, I build it in this order: show as a project type, the Home card, the chat check, then the weekly push and WhatsApp."],
  ["Read the performance playbook first.", "Chappi's tips come only from it. The owambe, church and Flytime parts came from Gemini alone."],
  ["The WhatsApp message:", "\"Hi Dorian, this week for Hard Rock (Sat 20 Dec): send your set list to the DJ by Thursday.\" OK to submit this to Meta as the template (recommended), or change the words?"],
];

const s9b = Desktop(`<div class="mx-auto grid max-w-[1000px] gap-6 px-6 py-8 lg:grid-cols-[1fr_360px]"><div class="flex flex-col gap-4">${ShowPage({ compact: false })}</div><section class="glass-card flex flex-col gap-4 rounded-xl p-5"><div class="font-display text-[17px]">Chappi · Hard Rock</div>${BotMsg('Thursday is your set list. For a 30 minute support slot that is seven songs. Mark two you can cut if the headliner runs late.')}${UserMsg('Should I end on Lagos Nights?')}${BotMsg('Yes. End on the song they already know, so they leave singing it.')}<div class="mt-auto">${Input('', 'Message Chappi')}</div></section></div>`);

const BODY = `
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 18 Dec 2026 · issue #1623</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Shows, with Chappi as your performance coach</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Every artist gets a prep plan for their next show, tailored to who they are and the room they are playing. The artist, venue and songs are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Home, on a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Next show on Home', "The week's step, one tip, Done. The same step arrives by push and WhatsApp.", s1, true)}
      ${Screen('2. After Done', 'It shrinks to the next step. No new task is pushed at them.', s2, true)}
      ${Screen('3. Loading', 'Grey shapes of the real card.', s3, true)}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Adding a show, on a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('4. Said in chat', 'Chappi checks once. Not yet adds nothing.', s4, true)}
      ${Screen('5. The four questions', 'One at a time, tap to answer. The artist questions are asked once, on their first show.', s5, true)}
      ${Screen('6. No shows yet', "On the artist's page. One sentence, one button.", s8, true)}
    </div>
  </section>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">The show, on a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('7. The show page', 'Four stages, the next three steps, the rest one tap away.', s6, true)}
      ${Screen('8. The morning after', 'The debrief. Only the first answer is needed.', s7, true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen("9. The show page with its own Chappi chat", 'Chappi answers from the performance playbook, for this artist and this room.', s9b)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[14.5px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> Shows were removed on 17 Oct. 7 old shows from 4 accounts are still in the database, all in the past. Projects, the chat offer card and WhatsApp sending already exist in the code.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that artists play shows between releases (one person told us so), and that a weekly message brings them back. Neither is measured yet.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> the performance playbook (web sources plus Gemini), in Urganize Business/Product. The seven-song support slot and the closing-song tip come from it.</li>
    </ul>
  </section>
`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shows mock</title>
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
${BODY}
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
