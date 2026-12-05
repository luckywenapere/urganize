// Builds docs/mocks/onboarding-cleanup/mock.html (onboarding clean-up, issue 1551, fix 5 of the Dec 2026 screen audit)
// from shadcn/ui (new-york) class strings, the app's tokens, lucide icons and Tailwind compiled inline.
// Started from the /mock skill kit (docs/mocks/release-review/build.js).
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


// ---------- the onboarding pieces, as the real components draw them ----------
// apps/web/components/onboarding/ProjectSteps.tsx (StepTop, StepHeading, PickCard),
// CareerQuestions.tsx (CheckCard, roster), OnboardingPageClient.tsx (the save screen).
// Changes from today: no drawings, no chevron on a choice that waits for Continue,
// DM Sans tabular numbers on the counter, one progress bar, no split screen.

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
const TopBar = () => `<div class="flex h-14 shrink-0 items-center px-4">${Logo()}</div>`;

const StepTop = (n, back = true) => `<div class="flex items-center gap-3 pb-6">
  ${back ? `<span class="motion-press grid h-11 w-11 shrink-0 place-items-center rounded-full glass-card">${ic('chevron-left')}</span>` : '<span class="h-11 w-0"></span>'}
  <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15"><div class="h-full rounded-full bg-primary" style="width:${Math.round((n / 9) * 100)}%"></div></div>
  <span class="shrink-0 text-[13px] font-medium tabular-nums text-muted-foreground">${n}/9</span>
</div>`;

const Heading = (title, line, desk) => `<h1 class="font-display text-balance ${desk ? 'text-[34px]' : 'text-[30px]'} leading-[1.1]">${title}</h1>${line ? `<p class="mt-2 text-[15px] text-muted-foreground">${line}</p>` : ''}`;

const Tile = (icon, on) => `<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-accent text-foreground'}">${ic(icon)}</span>`;

// Step 1: tapping a choice moves on, so the chevron stays (it tells the truth here).
const Pick = (icon, label) => `<div class="press flex min-h-[60px] items-center gap-3 rounded-xl glass-card px-4 py-3">${Tile(icon, false)}<span class="flex-1 text-[16px] font-semibold">${label}</span>${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`;

// Step 4: picking shows the answer back and waits for Continue, so a round radio, no chevron.
const Radio = (icon, label, on) => `<div class="press flex min-h-[56px] items-center gap-3 rounded-xl px-4 py-3 ${on ? 'border border-primary bg-primary/10' : 'glass-card'}">${Tile(icon, on)}<span class="flex-1 text-[16px] font-semibold">${label}</span><span class="grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${on ? 'border-primary' : 'border-muted-foreground/60'}">${on ? '<span class="h-2.5 w-2.5 rounded-full bg-primary"></span>' : ''}</span></div>`;

// Step 3: tick boxes (many can be true). Unchanged apart from losing the drawing.
const Check = (icon, label, on) => `<div class="press flex min-h-[56px] items-center gap-3 rounded-xl px-4 py-3 ${on ? 'border border-primary bg-primary/10' : 'glass-card'}">${Tile(icon, on)}<span class="flex-1 text-[16px] font-semibold">${label}</span><span class="grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60'}">${on ? ic('check', 'size-3') : ''}</span></div>`;

const Continue = (label = 'Continue', off = false) => `<div><button class="press inline-flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold ${off ? 'bg-accent text-muted-foreground' : 'bg-primary text-primary-foreground shadow'}">${label}</button><p class="mt-2 min-h-5 text-center text-[13px] text-muted-foreground">${off ? 'Pick at least one.' : ''}</p></div>`;

// ---------- the seven screens ----------
const who = (desk) => `${StepTop(1, false)}${Heading('A music career shouldn’t run on a group chat.', 'Who are you in music?', desk)}
  <div class="mt-6 grid gap-2">${Pick('mic', 'An artist')}${Pick('users', 'A manager')}${Pick('building-2', 'A label')}</div>
  <div class="flex-1 min-h-6"></div>
  <p class="text-center text-[15px] text-muted-foreground">Already have an account? <span class="text-foreground underline underline-offset-4">Log in</span></p>`;

const going = (desk, picked = true) => `${StepTop(3)}${Heading('What’s going on for you right now?', 'Pick everything that’s true.', desk)}
  <div class="mt-6 grid gap-2">${Check('mic', 'Making new music', picked)}${Check('disc-3', 'Putting music out', picked)}${Check('megaphone', 'Getting heard', false)}${Check('users', 'Building the team', false)}</div>
  <div class="flex-1 min-h-6"></div>${Continue('Continue', !picked)}`;

const hardest = (desk) => `${StepTop(4)}${Heading('What’s the hardest part right now?', '', desk)}
  <div class="mt-6 grid gap-2">${Radio('user', 'I’m doing everything myself', true)}${Radio('list-checks', 'There’s no structure', false)}${Radio('calendar-days', 'No money for promo', false)}${Radio('file-text', 'Metadata and paperwork get mixed up', false)}</div>
  <p class="mt-4 text-[15px] leading-relaxed">One list for all of it, from the next record to the next drop. You see what’s next, and who’s doing it.</p>
  <div class="flex-1 min-h-6"></div>${Continue()}`;

const rosterRow = (t, w) => `<li class="flex items-center gap-3 py-2"><span class="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-muted-foreground/60"></span><span class="flex-1 text-[15px]">${t}</span><span class="text-[13px] tabular-nums text-muted-foreground">${w}</span></li>`;
const roster = (desk) => `${StepTop(6)}${Heading('Here’s your music, in one place.', '', desk)}
  <div class="mt-6 rounded-xl glass-card p-4">
    <div class="text-[13px] font-semibold text-muted-foreground">Music out · 30 Jan</div>
    <ul class="mt-2 divide-y divide-border">${rosterRow('Lock the master file', '12 Dec')}${rosterRow('Write the release bio', '19 Dec')}${rosterRow('Send to the distributor', '2 Jan')}</ul>
  </div>
  <p class="mt-4 text-[15px] text-muted-foreground">It keeps going after this: the next record, the next drop.</p>
  <div class="flex-1 min-h-6"></div>${Continue('Save it')}`;

const Field = (label, value, hint, side = '') => `<label class="mt-4 block"><span class="mb-2 flex justify-between text-[13px] font-semibold">${label}<span class="font-normal text-muted-foreground">${side}</span></span><div class="flex h-12 items-center rounded-xl border border-input/60 bg-card/60 px-4 text-[16px] ${value ? '' : 'text-muted-foreground'}">${value}</div>${hint ? `<span class="mt-2 block text-[13px] text-muted-foreground">${hint}</span>` : ''}</label>`;
const google = `<svg viewBox="0 0 24 24" class="size-4" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.1a11 11 0 0 0 0 9.9l3.7-2.7z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z"/></svg>`;
const save = (desk) => `${StepTop(7)}${Heading('Save your music', 'So Dorian’s plan is here tomorrow, and your team can join you.', desk)}
  <button class="press mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-input/70 bg-card/50 text-[15px] font-semibold">${google}Continue with Google</button>
  <div class="mt-4 flex items-center gap-3 text-[13px] text-muted-foreground"><span class="h-px flex-1 bg-border"></span>or with email<span class="h-px flex-1 bg-border"></span></div>
  ${Field('Your name', 'Dorian Eze')}${Field('Email', '')}${desk ? Field('Password', '', '', 'At least 8 characters') : Field('Password', '', 'At least 8 characters.')}
  <div class="flex-1 min-h-6"></div>${Continue('Save it')}`;

// Phone: the card IS the page, so the button sits at the bottom of the screen on every step.
function Phone(content) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    ${TopBar()}
    <div class="flex flex-1 flex-col px-4 pb-6 pt-4">${content}</div>
  </div>`;
}
// Computer at 1280x800 (shown at 0.75 scale): the same 520px card in the middle on every step, 7 included.
function Desktop(content) {
  return `<div class="desk-scale"><div class="wp flex h-[836px] w-[1280px] flex-col overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 shrink-0 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-2 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.app/onboarding</span></div>
    <div class="flex h-[72px] shrink-0 items-center px-8">${Logo()}</div>
    <div class="relative flex-1"><div class="absolute inset-x-0 top-8 mx-auto flex w-[520px] flex-col rounded-2xl glass-card p-8">${content}</div><div class="absolute inset-x-0 mx-auto w-[520px] border-t-2 border-dashed border-rose-500/70" style="top:${800 - 72}px"><span class="absolute -top-6 right-0 text-[13px] font-semibold text-rose-600">bottom of a 1280x800 screen</span></div></div>
  </div></div>`;
}

const Skeleton = () => `${StepTop(1, false)}${Heading('A music career shouldn’t run on a group chat.', 'Who are you in music?')}
  <div class="mt-6 grid gap-2">${'<div class="h-[60px] rounded-xl glass-card"></div>'.repeat(3)}</div><div class="flex-1"></div>`;

const Screen = (label, note, body, phone = false) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="${phone ? 'min-h-[88px] max-w-[375px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const changes = [
  ['No more drawings', 'The circle on step 1 and the arc, waves and heartbeat lines on steps 2 to 5 are gone. They meant nothing and pushed Continue down.'],
  ['Continue always on screen', 'On a phone it sits at the bottom of the screen. On a computer the card fits 1280x800 with room to spare; if it ever runs long, the button stays pinned to the card bottom.'],
  ['A chevron only where a tap moves on', 'Step 1 moves on when you tap, so it keeps the arrow. Step 4 shows its answer back first, so it gets a round radio and Continue.'],
  ['Said once', 'Step 6 drops “Your music, in one place.” under the heading that already says it. Managers keep their line, “3 artists, 2 things coming up”, because it adds something.'],
  ['Same card to the end', 'Step 7 stays in the centred card, no studio photo, and only the 7/9 bar. The “1 Account, 2 Plan, 3 First artist” row is gone.'],
  ['One font', 'The 7/9 counter and the dates use DM Sans with even-width numbers, not DM Mono. Save it is green on a computer too, not black.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I change onboarding and its loading screen, then show you before it goes live.'],
  ['Step 4:', 'keep Continue and the answer-back line (recommended, the line is the point of the step), or move on as soon as they tap?'],
  ['Step 7:', 'drop the row of artist initials (recommended, a box inside the card; the artist name is now in the sentence), or keep it?'],
];

const P = (f) => Phone(f(false));
const D = (f) => Desktop(f(true));

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Onboarding clean-up mock</title>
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
.press { transition: transform 150ms ease-out; } .press:active { transform: scale(0.98); }
.desk-scale { width: 960px; height: 627px; } .desk-scale > div { transform: scale(0.75); transform-origin: top left; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 5 Dec 2026 · issue #1551</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Onboarding, with nothing in the way</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">Same nine steps, same one question per step. Only the things that did nothing are gone, and Continue is always on screen. Dorian is a made-up artist.</p>
    <div class="mt-8 grid gap-4 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="${box}"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('Step 1 · Who are you', 'No circle under the choices. A tap moves on, so the arrow stays.', P(who), true)}
      ${Screen('Step 3 · What is going on', 'No wave drawing. Continue sits at the bottom of the screen.', P(going), true)}
      ${Screen('Step 3 · Nothing picked yet', 'Continue looks switched off and says why.', P((d) => going(d, false)), true)}
      ${Screen('Step 4 · Hardest part', 'Round radios, no arrows. The answer back shows, then Continue.', P(hardest), true)}
      ${Screen('Step 6 · Your music', 'The heading says it once. No second line repeating it.', P(roster), true)}
      ${Screen('Step 7 · Save your music', 'Same card, same 7/9 bar. No row of initials; the name is in the sentence.', P(save), true)}
      ${Screen('Loading', 'Grey shapes of step 1 while the page gets ready. No spinner.', Phone(Skeleton()), true)}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1000px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer, 1280x800</h2>
    <div class="flex flex-col gap-12">
      ${Screen('Step 3 · What is going on', 'Today Continue starts at 798px, below the screen. Without the drawing it sits well above the red line.', D(going))}
      ${Screen('Step 4 · Hardest part', 'The longest question step, with the answer back showing. Still fits.', D(hardest))}
      ${Screen('Step 7 · Save your music', 'The centred card stays. No split screen, no studio photo, no second progress row.', D(save))}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2">${asks.map(([b, t], i) => `<li class="flex gap-3 ${box} text-[15px] text-zinc-600 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-4 flex flex-col gap-2 text-[15px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> the screen audit (5 Dec), on a local copy signed out: Continue at 798px on step 3 at 1280x800, DM Mono on the counter, the repeat on step 6, the split screen and second progress row on step 7.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that fewer things on each step means more people finish. Urganize does not yet track where people drop off in onboarding.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Research:</b> the next action should always be in view during onboarding (<a class="underline" href="https://yukaichou.com/product-gamification/why-users-quit-onboarding-always-visible-action-rule/">Yu-kai Chou</a>); a tap that moves on suits single choices, and a Continue is still needed where something shows first or many can be picked (<a class="underline" href="https://www.fillout.com/help/auto-jump">Fillout</a>, <a class="underline" href="https://www.lazyweb.com/research/single-select-vs-multi-select-quiz-questions.md">Lazyweb, 80 apps</a>).</li>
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
